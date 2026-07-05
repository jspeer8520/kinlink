import { NextResponse } from 'next/server'
import { getGeocoder } from '@/lib/map/providers'
import { getUserId, geoRateGuard, badRequest, serverError, unauthorized } from '@/lib/map/server'

export const dynamic = 'force-dynamic'

// Forward geocoding: address / query -> ranked places.
export async function GET(request: Request) {
  const userId = await getUserId()
  if (!userId) return unauthorized()
  const limited = geoRateGuard(userId, 'geocode', 40)
  if (limited) return limited

  const { searchParams } = new URL(request.url)
  const q = searchParams.get('q')?.trim()
  if (!q) return badRequest('Query "q" is required.')
  const limit = Math.min(Number(searchParams.get('limit')) || 8, 20)
  const near =
    searchParams.get('lat') && searchParams.get('lng')
      ? { lat: Number(searchParams.get('lat')), lng: Number(searchParams.get('lng')) }
      : undefined

  try {
    const results = await getGeocoder().geocode(q, { limit, near })
    return NextResponse.json({ results, provider: getGeocoder().name })
  } catch (e) {
    console.error('[map/geocode]', e)
    return serverError()
  }
}
