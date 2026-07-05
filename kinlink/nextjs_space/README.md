# SafeCircle

A privacy-first family-safety location app — a lean, respectful alternative to
heavier trackers. SafeCircle is built as **two layers inside one deployable
app**:

- **Layer A — Map & Location Engine.** A Google-Maps-grade, keyless mapping
  stack (vector rendering, geocoding, autocomplete, routing, pins, geofencing,
  measurement) exposed as a clean REST API and reusable React components.
- **Layer B — Family-safety app.** Circles, live foreground sharing, place
  alerts, SOS, check-ins and notifications — all built _on top of_ Layer A.

The two layers are decoupled so the engine can be reused by other products (and
a future separate Admin / Privacy dashboard shares the same database).

---

## Quick start

```bash
cd nextjs_space
yarn install
yarn prisma generate
yarn prisma db push        # sync schema
yarn tsx scripts/seed.ts   # seed demo data (Rivera family)
yarn dev                   # http://localhost:3000
```

### Demo accounts (seeded)

| Role                    | Email                   | Password   |
| ----------------------- | ----------------------- | ---------- |
| Admin / owner           | `maria@safecircle.app`  | `demo1234` |
| Respect Mode member     | `sofia@safecircle.app`  | `demo1234` |
| Low-impact / battery    | `diego@safecircle.app`  | `demo1234` |

Circle: **Rivera Family** · invite code **`RIVERA`**.

---

## Layer A — the Map & Location Engine

### Provider-adapter design (the core idea)

Every external capability is behind a small adapter interface, so providers are
swappable **purely via environment variables — no code changes**. Ships 100%
keyless using OpenStreetMap-based services; flip an env var to move to Google or
a self-hosted mirror.

| Capability   | Default (keyless)         | Alternative      | Env toggle              |
| ------------ | ------------------------- | ---------------- | ----------------------- |
| Geocoding    | Nominatim                 | Google           | `GEOCODING_PROVIDER`    |
| Autocomplete | Photon                    | Google           | `AUTOCOMPLETE_PROVIDER` |
| Routing      | OSRM                      | Google           | `ROUTING_PROVIDER`      |
| Basemap tiles| OpenFreeMap (vector)      | MapTiler / Mapbox| `NEXT_PUBLIC_MAP_STYLE_PROVIDER` |

Adapters live in `lib/map/providers/` (`nominatim.ts`, `photon.ts`, `osrm.ts`,
`google.ts`), selected by factories in `providers/index.ts`. See
`.env.example` for every toggle and endpoint override.

### REST API contract (`/api/map/*`)

All routes are `force-dynamic`, require an authenticated session, and are
rate-guarded per user. Responses use stable envelopes.

| Method + path                              | Purpose                          | Returns |
| ------------------------------------------ | -------------------------------- | ------- |
| `GET  /api/map/providers`                  | Active provider config           | `{ providers, styleProvider, keyless }` |
| `GET  /api/map/geocode?q=`                 | Forward geocode                  | `{ results }` |
| `GET  /api/map/reverse-geocode?lat=&lng=`  | Reverse geocode                  | `{ result }` |
| `GET  /api/map/autocomplete?q=`            | Search suggestions               | `{ suggestions }` |
| `GET  /api/map/places/nearby?lat=&lng=`    | Nearby POIs                      | `{ results }` |
| `GET  /api/map/place/[id]`                 | Place details                    | `{ result }` |
| `POST /api/map/directions`                 | Route + steps + ETA              | `{ route }` |
| `GET/POST /api/map/pins`                   | List / drop pins                 | `{ pins }` / `{ pin }` |
| `GET/PATCH/DELETE /api/map/pins/[id]`      | Read / move / delete a pin       | `{ pin }` |
| `GET  /api/map/pins/share/[shareId]`       | **Public** shared pin (no auth)  | `{ pin }` |
| `GET/POST /api/map/geofences`              | List / create geofences          | `{ geofences }` / `{ geofence }` |
| `PATCH/DELETE /api/map/geofences/[id]`     | Update / delete geofence         | `{ geofence }` |
| `POST /api/map/geofences/[id]/evaluate`    | Test a point (in/out + webhook)  | `{ inside, transition }` |
| `GET/POST /api/map/saved-places`           | Saved places                     | `{ places }` / `{ place }` |
| `GET/POST/DELETE /api/map/search-history`  | Recent searches (auto-pruned)    | `{ history }` / `{ entry }` |

### React components & hooks

- `components/map/map-view.tsx` — `<MapView />`, a MapLibre GL engine supporting
  markers, metric circles, polygons, polylines, a live user "blue dot", style
  switching, clustering, click-to-place, fit-to-content and measurement.
  Import client-side via `components/map/map-view-dynamic.tsx` (`ssr:false`);
  grab the map instance through the `onReady(map)` callback.
- Hooks in `hooks/`: `use-geolocation`, `use-places` (autocomplete + geocode /
  reverse / nearby), `use-directions`, `use-pins`, `use-geofences`.
- Typed browser client: `lib/map/client.ts` (`mapApi.*`) wraps every endpoint.
- **Flagship demo:** `/map-engine` — an interactive playground exercising
  search, pins, directions, geofencing, nearby search and measurement.

All geo math (haversine, point-in-polygon, polygon area, DMS formatting) is in
`lib/map/geo-format.ts` — the database is plain PostgreSQL (no PostGIS), so
computation lives in the app layer.

---

## Layer B — the family-safety app

- **Circles & onboarding** — create/join a circle by invite code.
- **Live sharing** — foreground-only location sharing with a one-tap pause.
- **Place alerts** — arrival/departure geofences built on the engine.
- **SOS & check-in** — emergency broadcast with live location + email alert to
  members; lightweight check-ins.
- **Privacy by design** — a Consent Ledger records every share/SOS/export;
  **Respect Mode** softens tracking; one-tap **purge/deletion**
  (`/api/me/purge`); a **battery-respect** indicator; search history
  auto-expires (`SEARCH_HISTORY_RETENTION_HOURS`, default 72h).
- **Freemium entitlements** — Free / Plus / Family tiers gate features (e.g.
  Free allows a single circle). Stripe is stubbed (`/api/subscription`) so the
  entitlement path is fully exercisable; swapping in real Checkout + a webhook
  is the only change needed for production billing.

---

## Testing

```bash
# Deterministic engine unit tests (no server needed)
yarn tsx scripts/test-map.ts

# API integration tests (start the server first)
yarn dev
yarn tsx scripts/test-api.ts        # override with TEST_BASE_URL=...
```

`test-map.ts` covers coordinate formatting/parsing, haversine distance,
point-in-polygon + circle membership (geofence geometry) and polygon area.
`test-api.ts` covers auth (credentials login + 401 gating), geocode +
reverse-geocode, pin CRUD + public share link, geofence create/evaluate (in &
out), SOS trigger/resolve and entitlement gating.

---

## Data-handling & privacy model

- Location points are stored only while sharing is active and are tied to a
  circle; pausing stops writes immediately.
- Every sensitive action is appended to the **Consent Ledger** for auditability.
- Users can export or **purge** all their data at any time.
- Search history is retention-capped and auto-pruned.
- All `/api/*` data routes require a session and derive the user id from the
  session (never from URL params).

---

## Project structure

```
nextjs_space/
  app/
    (app)/            # authenticated app (dashboard, places, map-engine, …)
    p/[shareId]/      # public shared-pin page (no auth)
    api/map/*         # Layer A REST API
    api/*             # Layer B app API (circles, sos, subscription, me, …)
  components/map/     # <MapView /> + dynamic wrapper
  components/app/     # family-safety UI (circle map, nav, …)
  hooks/              # engine + app React hooks
  lib/map/            # engine: types, config, styles, geo-format, providers, client
  prisma/schema.prisma
  scripts/            # seed + tests
```

---

## Phase 2 — roadmap

- **React Native app** reusing the same REST engine (`/api/map/*`) and
  entitlement model; background location with OS-level permission prompts.
- **Separate Admin / Privacy dashboard** on the shared database for consent
  audits, data-subject requests and circle administration.
- **Real Stripe billing** (Checkout + webhook) replacing the stub.
- **Self-hosted provider mirrors** (Nominatim/Photon/OSRM) for scale and
  independence from public rate limits — already supported via env overrides.
