import { NextResponse } from 'next/server'
import { getRouting } from '@/lib/map/providers'
import { getUserId, geoRateGuard, badRequest, serverError, unauthorized } from '@/lib/map/server'
import type { LatLng, TravelMode } from '@/lib/map/types'

export const dynamic = 'force-dynamic'

// Routing / directions between 2+ points (waypoints supported).
// POST body: { points: [{lat,lng}, ...], mode: 'driving'|'walking'|'cycling' }
export async function POST(request: Request) {
  const userId = await getUserId()
  if (!userId) return unauthorized()
  const limited = geoRateGuard(userId, 'directions', 30)
  if (limited) return limited

  const body = await request.json().catch(() => ({}))
  const points: LatLng[] = Array.isArray(body?.points) ? body.points : []
  const mode: TravelMode = ['driving', 'walking', 'cycling'].includes(body?.mode)
    ? body.mode
    : 'driving'
  if (points.length < 2 || points.some((p) => !isFinite(p?.lat) || !isFinite(p?.lng))) {
    return badRequest('At least two valid points are required.')
  }

  try {
    const route = await getRouting().route(points, mode)
    if (!route) return NextResponse.json({ error: 'No route found' }, { status: 404 })
    return NextResponse.json({ route, mode, provider: getRouting().name })
  } catch (e) {
    console.error('[map/directions]', e)
    return serverError()
  }
}
