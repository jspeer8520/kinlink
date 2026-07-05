import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { getUserId, badRequest, unauthorized } from '@/lib/map/server'

export const dynamic = 'force-dynamic'

// List the current user's pins.
export async function GET() {
  const userId = await getUserId()
  if (!userId) return unauthorized()
  const pins = await prisma.pin.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } })
  return NextResponse.json({ pins })
}

// Create a pin (dropped by tap/click or forward geocode).
export async function POST(request: Request) {
  const userId = await getUserId()
  if (!userId) return unauthorized()
  const body = await request.json().catch(() => ({}))
  const lat = Number(body?.lat)
  const lng = Number(body?.lng)
  if (!isFinite(lat) || !isFinite(lng)) return badRequest('Valid lat & lng required.')
  const pin = await prisma.pin.create({
    data: {
      userId,
      lat,
      lng,
      label: String(body?.label || 'Dropped pin').slice(0, 120),
      address: body?.address ? String(body.address).slice(0, 300) : null,
      color: body?.color ? String(body.color).slice(0, 16) : undefined,
      icon: body?.icon ? String(body.icon).slice(0, 32) : undefined,
    },
  })
  return NextResponse.json({ pin }, { status: 201 })
}
