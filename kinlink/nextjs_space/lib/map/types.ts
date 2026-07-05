// ===========================================================================
// Layer A — Map & Location Engine: shared provider-agnostic types.
// Every geocoding / autocomplete / routing provider normalizes its response
// into these shapes so the rest of the app (and the REST API) never depends
// on a specific vendor. Swapping Nominatim -> Google changes only the adapter.
// ===========================================================================

export interface LatLng {
  lat: number
  lng: number
}

export interface BBox {
  minLat: number
  minLng: number
  maxLat: number
  maxLng: number
}

// A normalized place / geocoding result.
export interface GeoPlace {
  id: string // provider place id (stable-ish)
  name: string // short display name
  address: string // full formatted address
  lat: number
  lng: number
  category?: string // e.g. "restaurant", "school", "address"
  type?: string // provider-specific type
  bbox?: BBox
  // Optional rich details (may be absent depending on provider)
  phone?: string
  website?: string
  openingHours?: string
  rating?: number
}

// A lightweight autocomplete suggestion.
export interface AutocompleteSuggestion {
  id: string
  label: string // primary line
  secondary?: string // secondary line (region/country)
  lat: number
  lng: number
  category?: string
}

export interface RouteStep {
  instruction: string
  distance: number // meters
  duration: number // seconds
}

export interface Route {
  distance: number // meters
  duration: number // seconds
  geometry: [number, number][] // [lng, lat] pairs (GeoJSON order)
  steps: RouteStep[]
}

export type TravelMode = 'driving' | 'walking' | 'cycling'

// ---- Provider interfaces -------------------------------------------------

export interface GeocodingProvider {
  name: string
  geocode(query: string, opts?: { limit?: number; near?: LatLng }): Promise<GeoPlace[]>
  reverse(lat: number, lng: number): Promise<GeoPlace | null>
}

export interface AutocompleteProvider {
  name: string
  suggest(
    query: string,
    opts?: { limit?: number; near?: LatLng }
  ): Promise<AutocompleteSuggestion[]>
}

export interface PlacesProvider {
  name: string
  nearby(
    lat: number,
    lng: number,
    opts?: { radius?: number; category?: string; limit?: number }
  ): Promise<GeoPlace[]>
  details(id: string): Promise<GeoPlace | null>
}

export interface RoutingProvider {
  name: string
  route(points: LatLng[], mode: TravelMode): Promise<Route | null>
}
