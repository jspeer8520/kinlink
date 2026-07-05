// Nominatim (OpenStreetMap) geocoding + places adapter. No API key required.
// https://nominatim.org/release-docs/develop/api/
import { mapConfig } from '@/lib/map/config'
import type { GeoPlace, GeocodingProvider, LatLng, PlacesProvider } from '@/lib/map/types'

function categoryFrom(cls?: string, type?: string): string | undefined {
  if (!cls) return undefined
  if (cls === 'amenity' || cls === 'shop' || cls === 'tourism' || cls === 'leisure') return type || cls
  if (cls === 'highway' || cls === 'place') return 'address'
  return type || cls
}

function toPlace(r: any): GeoPlace {
  return {
    id: String(r.osm_type ? `${r.osm_type[0]}${r.osm_id}` : r.place_id),
    name: r.name || (r.display_name ? String(r.display_name).split(',')[0] : 'Unknown'),
    address: r.display_name || '',
    lat: Number(r.lat),
    lng: Number(r.lon),
    category: categoryFrom(r.class, r.type),
    type: r.type,
    bbox: Array.isArray(r.boundingbox)
      ? {
          minLat: Number(r.boundingbox[0]),
          maxLat: Number(r.boundingbox[1]),
          minLng: Number(r.boundingbox[2]),
          maxLng: Number(r.boundingbox[3]),
        }
      : undefined,
    phone: r.extratags?.phone || r.extratags?.['contact:phone'],
    website: r.extratags?.website || r.extratags?.['contact:website'],
    openingHours: r.extratags?.opening_hours,
  }
}

async function nfetch(path: string, params: Record<string, string>) {
  const url = new URL(`${mapConfig.nominatimUrl}${path}`)
  Object.entries({ format: 'jsonv2', addressdetails: '1', extratags: '1', ...params }).forEach(
    ([k, v]) => url.searchParams.set(k, v)
  )
  const res = await fetch(url.toString(), {
    headers: { 'User-Agent': mapConfig.userAgent, 'Accept-Language': 'en' },
    // Nominatim caches well; give responses a short TTL.
    next: { revalidate: 60 },
  })
  if (!res.ok) throw new Error(`Nominatim ${path} failed: ${res.status}`)
  return res.json()
}

export const nominatimGeocoder: GeocodingProvider = {
  name: 'nominatim',
  async geocode(query, opts) {
    if (!query?.trim()) return []
    const data = await nfetch('/search', { q: query, limit: String(opts?.limit ?? 8) })
    return (Array.isArray(data) ? data : []).map(toPlace)
  },
  async reverse(lat, lng) {
    const data = await nfetch('/reverse', { lat: String(lat), lon: String(lng) })
    if (!data || data.error) return null
    return toPlace(data)
  },
}

export const nominatimPlaces: PlacesProvider = {
  name: 'nominatim',
  async nearby(lat, lng, opts) {
    // Nominatim search bounded to a viewbox around the point.
    const radius = opts?.radius ?? 1500
    const dLat = radius / 111320
    const dLng = radius / (111320 * Math.cos((lat * Math.PI) / 180))
    const viewbox = `${lng - dLng},${lat + dLat},${lng + dLng},${lat - dLat}`
    const data = await nfetch('/search', {
      q: opts?.category || 'amenity',
      limit: String(opts?.limit ?? 12),
      viewbox,
      bounded: '1',
    })
    const near: LatLng = { lat, lng }
    return (Array.isArray(data) ? data : [])
      .map(toPlace)
      .sort((a, b) => dist(near, a) - dist(near, b))
  },
  async details(id) {
    // id format: <osm_type_char><osm_id>, e.g. "n12345" | "w987" | "r55"
    const m = /^([nwr])(\d+)$/.exec(id)
    if (!m) return null
    const osmType = { n: 'N', w: 'W', r: 'R' }[m[1]] as string
    const data = await nfetch('/lookup', { osm_ids: `${osmType}${m[2]}` })
    const first = Array.isArray(data) ? data[0] : null
    return first ? toPlace(first) : null
  },
}

function dist(a: LatLng, b: { lat: number; lng: number }) {
  return (a.lat - b.lat) ** 2 + (a.lng - b.lng) ** 2
}
