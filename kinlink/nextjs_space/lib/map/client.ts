// ===========================================================================
// Typed browser client for the Layer A Map & Location Engine REST API.
// Every UI hook / component talks to the engine through this module so the
// wire contract lives in exactly one place.
// ===========================================================================
import type {
  GeoPlace,
  AutocompleteSuggestion,
  Route,
  TravelMode,
  LatLng,
} from './types'

async function jsonFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
  })
  if (!res.ok) {
    let msg = `Request failed (${res.status})`
    try {
      const body = await res.json()
      if (body?.error) msg = body.error
    } catch {}
    throw new Error(msg)
  }
  return res.json() as Promise<T>
}

const qs = (params: Record<string, string | number | undefined>) => {
  const p = new URLSearchParams()
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') p.set(k, String(v))
  })
  return p.toString()
}

export interface PinRecord {
  id: string
  shareId: string
  label: string | null
  lat: number
  lng: number
  color: string
  notes: string | null
  address: string | null
  createdAt: string
}

export interface GeofenceRecord {
  id: string
  name: string
  shape: 'circle' | 'polygon'
  lat: number | null
  lng: number | null
  radius: number | null
  polygon: [number, number][] | null
  color: string
  active: boolean
  webhookUrl: string | null
  createdAt: string
}

export interface SavedPlaceRecord {
  id: string
  label: string
  address: string | null
  lat: number
  lng: number
  category: string | null
  createdAt: string
}

export interface SearchHistoryRecord {
  id: string
  query: string
  lat: number | null
  lng: number | null
  createdAt: string
}

export const mapApi = {
  // ---- discovery ----
  providers: () =>
    jsonFetch<{
      providers: { geocoding: string; autocomplete: string; routing: string }
      styleProvider: string
      keyless: boolean
    }>('/api/map/providers'),

  // ---- geocoding ----
  geocode: (q: string, near?: LatLng) =>
    jsonFetch<{ results: GeoPlace[] }>(`/api/map/geocode?${qs({ q, lat: near?.lat, lng: near?.lng })}`),
  reverse: (lat: number, lng: number) =>
    jsonFetch<{ result: GeoPlace | null }>(`/api/map/reverse-geocode?${qs({ lat, lng })}`),
  autocomplete: (q: string, near?: LatLng) =>
    jsonFetch<{ suggestions: AutocompleteSuggestion[] }>(`/api/map/autocomplete?${qs({ q, lat: near?.lat, lng: near?.lng })}`),
  nearby: (lat: number, lng: number, opts?: { radius?: number; category?: string }) =>
    jsonFetch<{ results: GeoPlace[] }>(`/api/map/places/nearby?${qs({ lat, lng, radius: opts?.radius, category: opts?.category })}`),
  place: (id: string) => jsonFetch<{ result: GeoPlace | null }>(`/api/map/place/${encodeURIComponent(id)}`),

  // ---- directions ----
  directions: (points: LatLng[], mode: TravelMode) =>
    jsonFetch<{ route: Route | null }>('/api/map/directions', {
      method: 'POST',
      body: JSON.stringify({ points, mode }),
    }),

  // ---- pins ----
  listPins: () => jsonFetch<{ pins: PinRecord[] }>('/api/map/pins'),
  createPin: (data: { lat: number; lng: number; label?: string; color?: string; notes?: string; address?: string }) =>
    jsonFetch<{ pin: PinRecord }>('/api/map/pins', { method: 'POST', body: JSON.stringify(data) }),
  updatePin: (id: string, data: Partial<{ lat: number; lng: number; label: string; color: string; notes: string; address: string }>) =>
    jsonFetch<{ pin: PinRecord }>(`/api/map/pins/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deletePin: (id: string) => jsonFetch<{ ok: true }>(`/api/map/pins/${id}`, { method: 'DELETE' }),

  // ---- geofences ----
  listGeofences: () => jsonFetch<{ geofences: GeofenceRecord[] }>('/api/map/geofences'),
  createGeofence: (data: {
    name: string
    shape: 'circle' | 'polygon'
    lat?: number
    lng?: number
    radius?: number
    polygon?: [number, number][]
    color?: string
    webhookUrl?: string
  }) => jsonFetch<{ geofence: GeofenceRecord }>('/api/map/geofences', { method: 'POST', body: JSON.stringify(data) }),
  updateGeofence: (id: string, data: Partial<{ name: string; active: boolean; color: string; webhookUrl: string; radius: number }>) =>
    jsonFetch<{ geofence: GeofenceRecord }>(`/api/map/geofences/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteGeofence: (id: string) => jsonFetch<{ ok: true }>(`/api/map/geofences/${id}`, { method: 'DELETE' }),
  evaluateGeofence: (id: string, lat: number, lng: number) =>
    jsonFetch<{ inside: boolean; transition: 'enter' | 'exit' | null }>(`/api/map/geofences/${id}/evaluate`, {
      method: 'POST',
      body: JSON.stringify({ lat, lng }),
    }),

  // ---- saved places ----
  listSavedPlaces: () => jsonFetch<{ places: SavedPlaceRecord[] }>('/api/map/saved-places'),
  createSavedPlace: (data: { label: string; lat: number; lng: number; address?: string; category?: string }) =>
    jsonFetch<{ place: SavedPlaceRecord }>('/api/map/saved-places', { method: 'POST', body: JSON.stringify(data) }),
  deleteSavedPlace: (id: string) => jsonFetch<{ ok: true }>(`/api/map/saved-places/${id}`, { method: 'DELETE' }),

  // ---- search history ----
  listSearchHistory: () => jsonFetch<{ history: SearchHistoryRecord[] }>('/api/map/search-history'),
  addSearchHistory: (data: { query: string; lat?: number; lng?: number }) =>
    jsonFetch<{ entry: SearchHistoryRecord }>('/api/map/search-history', { method: 'POST', body: JSON.stringify(data) }),
  clearSearchHistory: () => jsonFetch<{ ok: true }>('/api/map/search-history', { method: 'DELETE' }),
}
