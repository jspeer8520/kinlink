// ============================================================================
// SafeCircle — API integration tests (require a running dev server).
//
//   1) yarn dev                (in one terminal)
//   2) yarn tsx scripts/test-api.ts   (in another)
//
// Base URL defaults to http://localhost:3000, override with TEST_BASE_URL.
// Uses the seeded demo admin (maria@safecircle.app / demo1234).
//
// Coverage: auth (credentials login), geocode + reverse-geocode, pin CRUD,
// geofence trigger (evaluate), SOS, and entitlement gating (subscription).
// ============================================================================
const BASE = process.env.TEST_BASE_URL || 'http://localhost:3000'
const EMAIL = process.env.TEST_EMAIL || 'maria@safecircle.app'
const PASSWORD = process.env.TEST_PASSWORD || 'demo1234'

let passed = 0
let failed = 0
const cookies: Record<string, string> = {}

function ok(name: string, cond: boolean, detail?: string) {
  if (cond) {
    passed++
    console.log(`  \u2713 ${name}`)
  } else {
    failed++
    console.error(`  \u2717 ${name}${detail ? ` \u2014 ${detail}` : ''}`)
  }
}
function cookieHeader() {
  return Object.entries(cookies).map(([k, v]) => `${k}=${v}`).join('; ')
}
function storeCookies(res: Response) {
  const raw = (res.headers as any).getSetCookie?.() ?? []
  for (const c of raw) {
    const [pair] = c.split(';')
    const idx = pair.indexOf('=')
    if (idx > 0) cookies[pair.slice(0, idx).trim()] = pair.slice(idx + 1).trim()
  }
}
async function req(path: string, init: RequestInit = {}) {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { 'content-type': 'application/json', cookie: cookieHeader(), ...(init.headers || {}) },
    redirect: 'manual',
  })
  storeCookies(res)
  return res
}

async function login() {
  // NextAuth credentials flow: fetch CSRF token, then POST to callback.
  const csrfRes = await req('/api/auth/csrf')
  const { csrfToken } = await csrfRes.json()
  const body = new URLSearchParams({ csrfToken, email: EMAIL, password: PASSWORD, json: 'true' })
  const res = await req('/api/auth/callback/credentials', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  })
  storeCookies(res)
  const sessionRes = await req('/api/auth/session')
  const session = await sessionRes.json().catch(() => ({}))
  return Boolean(session?.user?.id || session?.user?.email)
}

async function main() {
  console.log(`\nSafeCircle API tests \u2014 ${BASE}\n===============================`)

  // Reachability
  try {
    await fetch(`${BASE}/api/auth/csrf`)
  } catch {
    console.error(`\nServer not reachable at ${BASE}. Start it with \`yarn dev\` first.\n`)
    process.exit(2)
  }

  console.log('\n[auth]')
  const unauth = await req('/api/map/geocode?q=test')
  ok('geocode rejects unauthenticated (401)', unauth.status === 401, `status ${unauth.status}`)
  const loggedIn = await login()
  ok('credentials login establishes session', loggedIn)
  if (!loggedIn) {
    console.error('\nCannot continue without a session. Is the seed data present?\n')
    console.log(`\n${passed} passed, ${failed} failed\n`)
    process.exit(1)
  }

  console.log('\n[geocoding]')
  const geo = await req('/api/map/geocode?q=San+Francisco+City+Hall&limit=3')
  const geoJson = await geo.json().catch(() => ({}))
  const first = geoJson?.results?.[0]
  ok('geocode returns results', geo.status === 200 && Array.isArray(geoJson.results) && geoJson.results.length > 0, `status ${geo.status}`)
  ok('geocode result has lat/lng', first && typeof first.lat === 'number' && typeof first.lng === 'number')
  const lat = first?.lat ?? 37.7793
  const lng = first?.lng ?? -122.4193
  const rev = await req(`/api/map/reverse-geocode?lat=${lat}&lng=${lng}`)
  const revJson = await rev.json().catch(() => ({}))
  ok('reverse-geocode returns a result', rev.status === 200 && !!revJson.result, `status ${rev.status}`)

  console.log('\n[pin CRUD]')
  const created = await req('/api/map/pins', {
    method: 'POST',
    body: JSON.stringify({ label: 'Test pin', lat, lng, color: '#0d9488' }),
  })
  const createdJson = await created.json().catch(() => ({}))
  const pinId = createdJson?.pin?.id
  ok('create pin', created.status === 200 && !!pinId, `status ${created.status}`)
  const listed = await req('/api/map/pins')
  const listedJson = await listed.json().catch(() => ({}))
  ok('list pins includes new pin', Array.isArray(listedJson.pins) && listedJson.pins.some((p: any) => p.id === pinId))
  if (pinId) {
    const patched = await req(`/api/map/pins/${pinId}`, { method: 'PATCH', body: JSON.stringify({ label: 'Renamed pin' }) })
    const patchedJson = await patched.json().catch(() => ({}))
    ok('update pin label', patched.status === 200 && patchedJson?.pin?.label === 'Renamed pin')
    const shareId = createdJson?.pin?.shareId
    if (shareId) {
      const shared = await fetch(`${BASE}/api/map/pins/share/${shareId}`)
      const sharedJson = await shared.json().catch(() => ({}))
      ok('public share link resolves without auth', shared.status === 200 && !!sharedJson?.pin)
    }
    const del = await req(`/api/map/pins/${pinId}`, { method: 'DELETE' })
    ok('delete pin', del.status === 200)
  }

  console.log('\n[geofence trigger]')
  const gf = await req('/api/map/geofences', {
    method: 'POST',
    body: JSON.stringify({ name: 'Test zone', kind: 'circle', lat, lng, radius: 200 }),
  })
  const gfJson = await gf.json().catch(() => ({}))
  const gfId = gfJson?.geofence?.id
  ok('create circular geofence', gf.status === 200 && !!gfId, `status ${gf.status}`)
  if (gfId) {
    const inside = await req(`/api/map/geofences/${gfId}/evaluate`, {
      method: 'POST',
      body: JSON.stringify({ lat, lng }),
    })
    const insideJson = await inside.json().catch(() => ({}))
    ok('evaluate reports inside at center', inside.status === 200 && insideJson.inside === true, JSON.stringify(insideJson))
    const outside = await req(`/api/map/geofences/${gfId}/evaluate`, {
      method: 'POST',
      body: JSON.stringify({ lat: lat + 0.05, lng: lng + 0.05 }),
    })
    const outsideJson = await outside.json().catch(() => ({}))
    ok('evaluate reports outside far away', outside.status === 200 && outsideJson.inside === false)
    await req(`/api/map/geofences/${gfId}`, { method: 'DELETE' })
  }

  console.log('\n[SOS]')
  // Find the user's circle, then trigger + resolve an SOS.
  const circlesRes = await req('/api/circles')
  const circlesJson = await circlesRes.json().catch(() => ({}))
  const circleId = circlesJson?.circles?.[0]?.id ?? circlesJson?.[0]?.id
  if (circleId) {
    const sos = await req(`/api/circles/${circleId}/sos`, { method: 'POST', body: JSON.stringify({ lat, lng }) })
    const sosJson = await sos.json().catch(() => ({}))
    ok('trigger SOS', sos.status === 200 || sos.status === 201, `status ${sos.status}`)
    const sosId = sosJson?.sos?.id ?? sosJson?.id
    if (sosId) {
      const resolve = await req(`/api/sos/${sosId}/resolve`, { method: 'POST' })
      ok('resolve SOS', resolve.status === 200)
    }
  } else {
    ok('SOS (skipped \u2014 no circle found)', true)
  }

  console.log('\n[entitlement gating]')
  const sub = await req('/api/subscription')
  const subJson = await sub.json().catch(() => ({}))
  const plan = subJson?.subscription?.plan ?? subJson?.plan
  ok('subscription endpoint returns a plan/tier', sub.status === 200 && !!plan, `status ${sub.status} body ${JSON.stringify(subJson).slice(0, 120)}`)
  // Free plan blocks a 2nd circle (entitlement gate). Enforce free, then probe.
  await req('/api/subscription', { method: 'POST', body: JSON.stringify({ plan: 'free' }) })
  const gate = await req('/api/circles', { method: 'POST', body: JSON.stringify({ name: 'Second circle attempt' }) })
  ok('free plan gates a second circle (403 upgrade)', gate.status === 403, `status ${gate.status}`)

  console.log(`\n===============================\n${passed} passed, ${failed} failed\n`)
  process.exit(failed === 0 ? 0 : 1)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
