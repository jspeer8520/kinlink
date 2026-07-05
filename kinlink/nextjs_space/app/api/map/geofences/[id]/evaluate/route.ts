import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { getUserId, badRequest, unauthorized } from '@/lib/map/server'
import { haversineMeters, pointInPolygon } from '@/lib/map/geo-format'

export const dynamic = 'force-dynamic'

// Evaluate a coordinate against a geofence. Detects enter/exit transitions
// (vs. the last recorded event), persists a GeofenceHit, and fires the
// configured webhook. This mirrors the on-device logic a native client runs.
export async function POST(request: Request, { params }: { params: { id: string } }) {
  const userId = await getUserId()
  if (!userId) return unauthorized()
  const gf = await prisma.geofence.findUnique({ where: { id: params.id } })
  if (!gf || gf.userId !== userId)
    return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const body = await request.json().catch(() => ({}))
  const lat = Number(body?.lat)
  const lng = Number(body?.lng)
  if (!isFinite(lat) || !isFinite(lng)) return badRequest('Valid lat & lng required.')

  let inside = false
  if (gf.shape === 'circle' && gf.lat != null && gf.lng != null && gf.radius != null) {
    inside = haversineMeters(lat, lng, gf.lat, gf.lng) <= gf.radius
  } else if (gf.shape === 'polygon' && Array.isArray(gf.polygon)) {
    inside = pointInPolygon(lat, lng, gf.polygon as [number, number][])
  }

  const last = await prisma.geofenceHit.findFirst({
    where: { geofenceId: gf.id },
    orderBy: { createdAt: 'desc' },
  })
  const wasInside = last?.type === 'enter'
  let transition: 'enter' | 'exit' | null = null
  if (inside && !wasInside) transition = 'enter'
  else if (!inside && wasInside) transition = 'exit'

  if (transition && gf.active) {
    await prisma.geofenceHit.create({ data: { geofenceId: gf.id, type: transition, lat, lng } })
    // Fire-and-forget webhook (never blocks the response).
    if (gf.webhookUrl) {
      fetch(gf.webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event: transition,
          geofenceId: gf.id,
          name: gf.name,
          lat,
          lng,
          at: new Date().toISOString(),
        }),
      }).catch((e) => console.error('[geofence webhook]', e))
    }
  }

  return NextResponse.json({ inside, transition })
}
