// Google Maps Platform adapters (Geocoding, Places, Directions).
// Only used when GEOCODING_PROVIDER / ROUTING_PROVIDER / AUTOCOMPLETE_PROVIDER
// are set to 'google' AND GOOGLE_MAPS_API_KEY is present. Kept behind the same
// interfaces so switching is a pure env change.
import { mapConfig } from '@/lib/map/config'
import type {
  AutocompleteProvider,
  GeoPlace,
  GeocodingProvider,
  PlacesProvider,
  Route,
  RoutingProvider,
  TravelMode,
} from '@/lib/map/types'

const KEY = () => mapConfig.googleApiKey
function assertKey() {
  if (!KEY()) throw new Error('GOOGLE_MAPS_API_KEY is not configured')
}

function toPlace(r: any): GeoPlace {
  const loc = r.geometry?.location || {}
  return {
    id: r.place_id || `${loc.lat},${loc.lng}`,
    name: r.name || (r.formatted_address ? r.formatted_address.split(',')[0] : 'Unknown'),
    address: r.formatted_address || r.vicinity || '',
    lat: Number(loc.lat),
    lng: Number(loc.lng),
    category: Array.isArray(r.types) ? r.types[0] : undefined,
    rating: r.rating,
    phone: r.formatted_phone_number,
    website: r.website,
  }
}

export const googleGeocoder: GeocodingProvider = {
  name: 'google',
  async geocode(query) {
    assertKey()
    const url = new URL('https://maps.googleapis.com/maps/api/geocode/json')
    url.searchParams.set('address', query)
    url.searchParams.set('key', KEY())
    const res = await fetch(url.toString())
    const data = await res.json()
    return (data.results || []).map(toPlace)
  },
  async reverse(lat, lng) {
    assertKey()
    const url = new URL('https://maps.googleapis.com/maps/api/geocode/json')
    url.searchParams.set('latlng', `${lat},${lng}`)
    url.searchParams.set('key', KEY())
    const res = await fetch(url.toString())
    const data = await res.json()
    return data.results?.[0] ? toPlace(data.results[0]) : null
  },
}

export const googleAutocomplete: AutocompleteProvider = {
  name: 'google',
  async suggest(query) {
    assertKey()
    const url = new URL('https://maps.googleapis.com/maps/api/place/autocomplete/json')
    url.searchParams.set('input', query)
    url.searchParams.set('key', KEY())
    const res = await fetch(url.toString())
    const data = await res.json()
    // Note: Google predictions need a second details call for coords; MVP maps
    // the description only. Production should batch a details lookup.
    return (data.predictions || []).map((p: any) => ({
      id: p.place_id,
      label: p.structured_formatting?.main_text || p.description,
      secondary: p.structured_formatting?.secondary_text,
      lat: 0,
      lng: 0,
      category: p.types?.[0],
    }))
  },
}

export const googlePlaces: PlacesProvider = {
  name: 'google',
  async nearby(lat, lng, opts) {
    assertKey()
    const url = new URL('https://maps.googleapis.com/maps/api/place/nearbysearch/json')
    url.searchParams.set('location', `${lat},${lng}`)
    url.searchParams.set('radius', String(opts?.radius ?? 1500))
    if (opts?.category) url.searchParams.set('type', opts.category)
    url.searchParams.set('key', KEY())
    const res = await fetch(url.toString())
    const data = await res.json()
    return (data.results || []).map(toPlace)
  },
  async details(id) {
    assertKey()
    const url = new URL('https://maps.googleapis.com/maps/api/place/details/json')
    url.searchParams.set('place_id', id)
    url.searchParams.set('key', KEY())
    const res = await fetch(url.toString())
    const data = await res.json()
    return data.result ? toPlace(data.result) : null
  },
}

export const googleRouting: RoutingProvider = {
  name: 'google',
  async route(points, mode: TravelMode): Promise<Route | null> {
    assertKey()
    const [origin, ...rest] = points
    const destination = rest.pop()!
    const url = new URL('https://maps.googleapis.com/maps/api/directions/json')
    url.searchParams.set('origin', `${origin.lat},${origin.lng}`)
    url.searchParams.set('destination', `${destination.lat},${destination.lng}`)
    if (rest.length) url.searchParams.set('waypoints', rest.map((p) => `${p.lat},${p.lng}`).join('|'))
    url.searchParams.set('mode', mode === 'cycling' ? 'bicycling' : mode)
    url.searchParams.set('key', KEY())
    const res = await fetch(url.toString())
    const data = await res.json()
    const r = data.routes?.[0]
    if (!r) return null
    const leg = r.legs?.[0]
    return {
      distance: (r.legs || []).reduce((s: number, l: any) => s + (l.distance?.value || 0), 0),
      duration: (r.legs || []).reduce((s: number, l: any) => s + (l.duration?.value || 0), 0),
      geometry: [],
      steps:
        leg?.steps?.map((s: any) => ({
          instruction: String(s.html_instructions || '').replace(/<[^>]+>/g, ''),
          distance: s.distance?.value || 0,
          duration: s.duration?.value || 0,
        })) || [],
    }
  },
}
