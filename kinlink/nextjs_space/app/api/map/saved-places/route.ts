import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { getUserId, badRequest, unauthorized } from '@/lib/map/server'

export const dynamic = 'force-dynamic'

export async function GET() {
  const userId = await getUserId()
  if (!userId) return unauthorized()
  const places = await prisma.savedPlace.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
  })
  return NextResponse.json({ places })
}

export async function POST(request: Request) {
  const userId = await getUserId()
  if (!userId) return unauthorized()
  const body = await request.json().catch(() => ({}))
  const lat = Number(body?.lat)
  const lng = Number(body?.lng)
  if (!isFinite(lat) || !isFinite(lng)) return badRequest('Valid lat & lng required.')
  const place = await prisma.savedPlace.create({
    data: {
      userId,
      lat,
      lng,
      label: String(body?.label || 'Saved place').slice(0, 120),
      address: body?.address ? String(body.address).slice(0, 300) : null,
      category: body?.category ? String(body.category).slice(0, 60) : null,
      providerId: body?.providerId ? String(body.providerId).slice(0, 120) : null,
    },
  })
  return NextResponse.json({ place }, { status: 201 })
}
