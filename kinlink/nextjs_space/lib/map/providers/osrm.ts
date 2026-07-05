// OSRM routing adapter. No API key required (demo server for MVP; self-host
// or swap to Google Directions for production). https://project-osrm.org
import { mapConfig } from '@/lib/map/config'
import type { LatLng, Route, RoutingProvider, TravelMode } from '@/lib/map/types'

const PROFILE: Record<TravelMode, string> = {
  driving: 'driving',
  walking: 'foot',
  cycling: 'bike',
}

export const osrmRouting: RoutingProvider = {
  name: 'osrm',
  async route(points: LatLng[], mode: TravelMode): Promise<Route | null> {
    if (points.length < 2) return null
    const coords = points.map((p) => `${p.lng},${p.lat}`).join(';')
    const url = new URL(`${mapConfig.osrmUrl}/route/v1/${PROFILE[mode]}/${coords}`)
    url.searchParams.set('overview', 'full')
    url.searchParams.set('geometries', 'geojson')
    url.searchParams.set('steps', 'true')
    const res = await fetch(url.toString(), { next: { revalidate: 0 } })
    if (!res.ok) throw new Error(`OSRM failed: ${res.status}`)
    const data = await res.json()
    const r = data?.routes?.[0]
    if (!r) return null
    const steps =
      r.legs?.flatMap((leg: any) =>
        (leg.steps || []).map((s: any) => ({
          instruction:
            s.maneuver?.type === 'arrive'
              ? 'Arrive at destination'
              : `${cap(s.maneuver?.modifier || s.maneuver?.type || 'Continue')}${
                  s.name ? ` onto ${s.name}` : ''
                }`,
          distance: s.distance,
          duration: s.duration,
        }))
      ) || []
    return {
      distance: r.distance,
      duration: r.duration,
      geometry: r.geometry?.coordinates || [],
      steps,
    }
  },
}

function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1)
}
