// ===========================================================================
// Coordinate formatting + geometric helpers for the map engine.
// Pure functions, no dependencies — safe to import on client or server.
// ===========================================================================

// Decimal degrees, fixed precision (~1cm at 7 dp).
export function formatDecimal(lat: number, lng: number, dp = 6): string {
  return `${lat.toFixed(dp)}, ${lng.toFixed(dp)}`
}

// Degrees / Minutes / Seconds, e.g. 37°46'29.6"N 122°25'09.8"W
export function toDMS(value: number, isLat: boolean): string {
  const dir = isLat ? (value >= 0 ? 'N' : 'S') : value >= 0 ? 'E' : 'W'
  const abs = Math.abs(value)
  const deg = Math.floor(abs)
  const minFull = (abs - deg) * 60
  const min = Math.floor(minFull)
  const sec = ((minFull - min) * 60).toFixed(1)
  return `${deg}\u00b0${min}'${sec}"${dir}`
}

export function formatDMS(lat: number, lng: number): string {
  return `${toDMS(lat, true)} ${toDMS(lng, false)}`
}

// Parse "lat, lng" or "lat lng" decimal strings. Returns null if invalid.
export function parseLatLng(input: string): { lat: number; lng: number } | null {
  const m = input.trim().match(/^(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)$/)
  if (!m) return null
  const lat = Number(m[1])
  const lng = Number(m[2])
  if (!isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null
  return { lat, lng }
}

// Haversine distance in meters.
export function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000
  const toRad = (d: number) => (d * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

export function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.round(meters)} m`
  return `${(meters / 1000).toFixed(meters < 10000 ? 1 : 0)} km`
}

export function formatDuration(seconds: number): string {
  const min = Math.round(seconds / 60)
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  const m = min % 60
  return m ? `${h} h ${m} min` : `${h} h`
}

// Point-in-polygon (ray casting). polygon = [[lng,lat], ...].
export function pointInPolygon(lat: number, lng: number, polygon: [number, number][]): boolean {
  let inside = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = [polygon[i][0], polygon[i][1]]
    const [xj, yj] = [polygon[j][0], polygon[j][1]]
    const intersect = yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi
    if (intersect) inside = !inside
  }
  return inside
}

// Spherical polygon area in square meters (shoelace on an equirectangular
// projection — accurate enough for city-scale measurement).
export function polygonAreaSqMeters(polygon: [number, number][]): number {
  if (polygon.length < 3) return 0
  const R = 6378137
  let area = 0
  for (let i = 0; i < polygon.length; i++) {
    const [lng1, lat1] = polygon[i]
    const [lng2, lat2] = polygon[(i + 1) % polygon.length]
    area += (toRad(lng2) - toRad(lng1)) * (2 + Math.sin(toRad(lat1)) + Math.sin(toRad(lat2)))
  }
  return Math.abs((area * R * R) / 2)
}
function toRad(d: number) {
  return (d * Math.PI) / 180
}

export function formatArea(sqm: number): string {
  if (sqm < 10000) return `${Math.round(sqm)} m\u00b2`
  if (sqm < 1000000) return `${(sqm / 10000).toFixed(2)} ha`
  return `${(sqm / 1000000).toFixed(2)} km\u00b2`
}
