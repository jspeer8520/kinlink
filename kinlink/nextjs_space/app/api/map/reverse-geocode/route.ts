import { NextResponse } from 'next/server'
import { getGeocoder } from '@/lib/map/providers'
import { getUserId, geoRateGuard, badRequest, serverError, unauthorized } from '@/lib/map/server'

export const dynamic = 'force-dynamic'

// Reverse geocoding: coordinates -> nearest address / place.
export async function GET(request: Request) {
  const userId = await getUserId()
  if (!userId) return unauthorized()
  const limited = geoRateGuard(userId, 'reverse', 60)
  if (limited) return limited

  const { searchParams } = new URL(request.url)
  const lat = Number(searchParams.get('lat'))
  const lng = Number(searchParams.get('lng'))
  if (!isFinite(lat) || !isFinite(lng)) return badRequest('Valid lat & lng are required.')

  try {
    const result = await getGeocoder().reverse(lat, lng)
    return NextResponse.json({ result, provider: getGeocoder().name })
  } catch (e) {
    console.error('[map/reverse-geocode]', e)
    return serverError()
  }
}
