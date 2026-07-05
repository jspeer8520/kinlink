// ============================================================================
// SafeCircle — engine unit tests (deterministic, no server/DB required).
// Run:  yarn tsx scripts/test-map.ts
//
// These cover the pure geometry that powers geofencing, measurement and
// coordinate formatting. API-level flows (auth, geocode, pin CRUD, geofence
// trigger, SOS, entitlement gating) are exercised by scripts/test-api.ts,
// which hits a running dev server — see the README "Testing" section.
// ============================================================================
import {
  formatDecimal,
  toDMS,
  formatDMS,
  parseLatLng,
  haversineMeters,
  formatDistance,
  formatDuration,
  pointInPolygon,
  polygonAreaSqMeters,
  formatArea,
} from '../lib/map/geo-format'

let passed = 0
let failed = 0

function ok(name: string, cond: boolean, detail?: string) {
  if (cond) {
    passed++
    console.log(`  \u2713 ${name}`)
  } else {
    failed++
    console.error(`  \u2717 ${name}${detail ? ` \u2014 ${detail}` : ''}`)
  }
}
function approx(a: number, b: number, tol: number) {
  return Math.abs(a - b) <= tol
}

console.log('\nSafeCircle engine tests\n=======================')

console.log('\n[coordinate formatting]')
ok('formatDecimal precision', formatDecimal(37.7749295, -122.4194155, 4) === '37.7749, -122.4194')
ok('toDMS latitude N', toDMS(37.7749, true).endsWith('N'))
ok('toDMS longitude W', toDMS(-122.4194, false).endsWith('W'))
ok('formatDMS combines both', /N .*W$/.test(formatDMS(37.7749, -122.4194)))

console.log('\n[coordinate parsing]')
ok('parseLatLng comma', JSON.stringify(parseLatLng('37.7749, -122.4194')) === JSON.stringify({ lat: 37.7749, lng: -122.4194 }))
ok('parseLatLng space', parseLatLng('40.0 -74.0')?.lat === 40)
ok('parseLatLng rejects junk', parseLatLng('not a coord') === null)
ok('parseLatLng rejects out-of-range', parseLatLng('200, 400') === null)

console.log('\n[distance + duration]')
// SF City Hall -> Ferry Building ~ 2.6 km
const d = haversineMeters(37.7793, -122.4193, 37.7955, -122.3937)
ok('haversine SF landmarks ~2.5-2.8km', approx(d, 2650, 300), `got ${Math.round(d)}m`)
ok('haversine zero for same point', haversineMeters(10, 10, 10, 10) === 0)
ok('formatDistance meters', formatDistance(450) === '450 m')
ok('formatDistance km', /^\d+\.\d km$/.test(formatDistance(2650)))
ok('formatDuration minutes', formatDuration(1800) === '30 min')
ok('formatDuration hours', formatDuration(5400) === '1 h 30 min')

console.log('\n[geofence geometry]')
// A ~0.01deg square around (37.77, -122.42): polygon is [lng,lat] pairs.
const square: [number, number][] = [
  [-122.43, 37.76],
  [-122.41, 37.76],
  [-122.41, 37.78],
  [-122.43, 37.78],
]
ok('pointInPolygon inside', pointInPolygon(37.77, -122.42, square) === true)
ok('pointInPolygon outside', pointInPolygon(37.80, -122.42, square) === false)
ok('pointInPolygon on-far-side', pointInPolygon(37.77, -122.50, square) === false)
// Circle geofence membership is haversine <= radius.
const insideCircle = haversineMeters(37.771, -122.42, 37.77, -122.42) <= 200
ok('circle geofence inside 200m radius', insideCircle === true)
const outsideCircle = haversineMeters(37.78, -122.42, 37.77, -122.42) <= 200
ok('circle geofence outside 200m radius', outsideCircle === false)

console.log('\n[area measurement]')
const area = polygonAreaSqMeters(square)
// ~0.02deg lng x 0.02deg lat near SF ~ 1.76km x 2.22km ~ 3.9 km^2
ok('polygon area plausible (3-5 km^2)', area > 3e6 && area < 5e6, `got ${(area / 1e6).toFixed(2)} km^2`)
ok('degenerate polygon area 0', polygonAreaSqMeters([[0, 0], [1, 1]] as any) === 0)
ok('formatArea hectares', formatArea(50000) === '5.00 ha')
ok('formatArea km2', formatArea(5000000) === '5.00 km\u00b2')

console.log(`\n=======================\n${passed} passed, ${failed} failed\n`)
process.exit(failed === 0 ? 0 : 1)
