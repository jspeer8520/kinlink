import { NextResponse } from 'next/server'
import { getAutocomplete } from '@/lib/map/providers'
import { getUserId, geoRateGuard, serverError, unauthorized } from '@/lib/map/server'

export const dynamic = 'force-dynamic'

// Type-ahead autocomplete suggestions (debounced on the client).
export async function GET(request: Request) {
  const userId = await getUserId()
  if (!userId) return unauthorized()
  const limited = geoRateGuard(userId, 'autocomplete', 120)
  if (limited) return limited

  const { searchParams } = new URL(request.url)
  const q = searchParams.get('q')?.trim()
  if (!q || q.length < 2) return NextResponse.json({ suggestions: [] })
  const near =
    searchParams.get('lat') && searchParams.get('lng')
      ? { lat: Number(searchParams.get('lat')), lng: Number(searchParams.get('lng')) }
      : undefined

  try {
    const suggestions = await getAutocomplete().suggest(q, { limit: 6, near })
    return NextResponse.json({ suggestions, provider: getAutocomplete().name })
  } catch (e) {
    console.error('[map/autocomplete]', e)
    return serverError()
  }
}
