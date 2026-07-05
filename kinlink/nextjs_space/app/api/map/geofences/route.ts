import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { getUserId, badRequest, unauthorized } from '@/lib/map/server'

export const dynamic = 'force-dynamic'

export async function GET() {
  const userId = await getUserId()
  if (!userId) return unauthorized()
  const geofences = await prisma.geofence.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    include: { events: { orderBy: { createdAt: 'desc' }, take: 5 } },
  })
  return NextResponse.json({ geofences })
}

// Create a circular or polygon geofence with an optional outbound webhook.
export async function POST(request: Request) {
  const userId = await getUserId()
  if (!userId) return unauthorized()
  const body = await request.json().catch(() => ({}))
  const shape = body?.shape === 'polygon' ? 'polygon' : 'circle'
  const name = String(body?.name || 'Geofence').slice(0, 120)

  if (shape === 'circle') {
    const lat = Number(body?.lat)
    const lng = Number(body?.lng)
    const radius = Math.max(10, Math.min(Number(body?.radius) || 150, 100000))
    if (!isFinite(lat) || !isFinite(lng)) return badRequest('Circle geofence needs lat, lng, radius.')
    const geofence = await prisma.geofence.create({
      data: { userId, name, shape, lat, lng, radius, webhookUrl: body?.webhookUrl || null },
    })
    return NextResponse.json({ geofence }, { status: 201 })
  }

  const polygon = body?.polygon
  if (!Array.isArray(polygon) || polygon.length < 3) {
    return badRequest('Polygon geofence needs at least 3 [lng,lat] points.')
  }
  const geofence = await prisma.geofence.create({
    data: { userId, name, shape, polygon, webhookUrl: body?.webhookUrl || null },
  })
  return NextResponse.json({ geofence }, { status: 201 })
}
