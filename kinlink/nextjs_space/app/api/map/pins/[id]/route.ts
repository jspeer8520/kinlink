import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { getUserId, badRequest, unauthorized } from '@/lib/map/server'

export const dynamic = 'force-dynamic'

async function owned(id: string, userId: string) {
  const pin = await prisma.pin.findUnique({ where: { id } })
  return pin && pin.userId === userId ? pin : null
}

export async function GET(_r: Request, { params }: { params: { id: string } }) {
  const userId = await getUserId()
  if (!userId) return unauthorized()
  const pin = await owned(params.id, userId)
  if (!pin) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json({ pin })
}

// Update a pin — used for drag-to-move + rename + recolor.
export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const userId = await getUserId()
  if (!userId) return unauthorized()
  const existing = await owned(params.id, userId)
  if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const body = await request.json().catch(() => ({}))
  const data: any = {}
  if (body?.lat != null && body?.lng != null) {
    const lat = Number(body.lat)
    const lng = Number(body.lng)
    if (!isFinite(lat) || !isFinite(lng)) return badRequest('Invalid coordinates.')
    data.lat = lat
    data.lng = lng
  }
  if (body?.label != null) data.label = String(body.label).slice(0, 120)
  if (body?.address != null) data.address = String(body.address).slice(0, 300)
  if (body?.color != null) data.color = String(body.color).slice(0, 16)
  if (body?.icon != null) data.icon = String(body.icon).slice(0, 32)
  const pin = await prisma.pin.update({ where: { id: params.id }, data })
  return NextResponse.json({ pin })
}

export async function DELETE(_r: Request, { params }: { params: { id: string } }) {
  const userId = await getUserId()
  if (!userId) return unauthorized()
  const existing = await owned(params.id, userId)
  if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  await prisma.pin.delete({ where: { id: params.id } })
  return NextResponse.json({ ok: true })
}
