import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { getUserId, unauthorized } from '@/lib/map/server'

export const dynamic = 'force-dynamic'

async function owned(id: string, userId: string) {
  const gf = await prisma.geofence.findUnique({ where: { id } })
  return gf && gf.userId === userId ? gf : null
}

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const userId = await getUserId()
  if (!userId) return unauthorized()
  if (!(await owned(params.id, userId)))
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const body = await request.json().catch(() => ({}))
  const data: any = {}
  if (body?.name != null) data.name = String(body.name).slice(0, 120)
  if (body?.active != null) data.active = Boolean(body.active)
  if (body?.radius != null) data.radius = Math.max(10, Math.min(Number(body.radius), 100000))
  if (body?.webhookUrl !== undefined) data.webhookUrl = body.webhookUrl || null
  const geofence = await prisma.geofence.update({ where: { id: params.id }, data })
  return NextResponse.json({ geofence })
}

export async function DELETE(_r: Request, { params }: { params: { id: string } }) {
  const userId = await getUserId()
  if (!userId) return unauthorized()
  if (!(await owned(params.id, userId)))
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  await prisma.geofence.delete({ where: { id: params.id } })
  return NextResponse.json({ ok: true })
}
