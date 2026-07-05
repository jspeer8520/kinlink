import { NextResponse } from 'next/server'
import { getPlaces } from '@/lib/map/providers'
import { getUserId, geoRateGuard, badRequest, serverError, unauthorized } from '@/lib/map/server'

export const dynamic = 'force-dynamic'

// Nearby POI search around a point with an optional category + radius.
export async function GET(request: Request) {
  const userId = await getUserId()
  if (!userId) return unauthorized()
  const limited = geoRateGuard(userId, 'nearby', 40)
  if (limited) return limited

  const { searchParams } = new URL(request.url)
  const lat = Number(searchParams.get('lat'))
  const lng = Number(searchParams.get('lng'))
  if (!isFinite(lat) || !isFinite(lng)) return badRequest('Valid lat & lng are required.')
  const radius = Math.min(Number(searchParams.get('radius')) || 1500, 20000)
  const category = searchParams.get('category') || undefined
  const limit = Math.min(Number(searchParams.get('limit')) || 12, 30)

  try {
    const results = await getPlaces().nearby(lat, lng, { radius, category, limit })
    return NextResponse.json({ results, provider: getPlaces().name })
  } catch (e) {
    console.error('[map/places/nearby]', e)
    return serverError()
  }
}
