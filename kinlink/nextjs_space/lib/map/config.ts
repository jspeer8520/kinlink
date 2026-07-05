// ===========================================================================
// Layer A — Map & Location Engine: central configuration.
// All provider selection is driven by environment variables so free
// open-source services can be swapped for Google / Mapbox with zero code
// changes. Defaults use 100%-free, no-API-key services.
// ===========================================================================

export const mapConfig = {
  // Which vendor backs each capability. See lib/map/providers/index.ts.
  geocodingProvider: process.env.GEOCODING_PROVIDER || 'nominatim', // 'nominatim' | 'google'
  autocompleteProvider: process.env.AUTOCOMPLETE_PROVIDER || 'photon', // 'photon' | 'google'
  routingProvider: process.env.ROUTING_PROVIDER || 'osrm', // 'osrm' | 'google'

  // Base URLs (override to point at self-hosted instances or paid endpoints).
  nominatimUrl: process.env.NOMINATIM_URL || 'https://nominatim.openstreetmap.org',
  photonUrl: process.env.PHOTON_URL || 'https://photon.komoot.io',
  osrmUrl: process.env.OSRM_URL || 'https://router.project-osrm.org',

  // Optional paid keys — only read by the corresponding adapters when the
  // provider is switched to google/mapbox.
  googleApiKey: process.env.GOOGLE_MAPS_API_KEY || '',
  mapboxToken: process.env.NEXT_PUBLIC_MAPBOX_TOKEN || '',

  // Identifies us to Nominatim/Photon per their usage policy.
  userAgent: process.env.MAP_USER_AGENT || 'SafeCircle/1.0 (family-safety app)',

  // Retention window (hours) for search history — privacy by design.
  searchHistoryRetentionHours: Number(process.env.SEARCH_HISTORY_RETENTION_HOURS || 72),
}

// Client-safe subset (exposed via NEXT_PUBLIC_*). The map style provider is
// chosen on the client for GPU vector rendering.
export const publicMapConfig = {
  // 'openfreemap' (free vector) | 'osm-raster' (free raster) | 'mapbox' | 'maptiler'
  styleProvider: process.env.NEXT_PUBLIC_MAP_STYLE_PROVIDER || 'openfreemap',
  mapboxToken: process.env.NEXT_PUBLIC_MAPBOX_TOKEN || '',
  maptilerKey: process.env.NEXT_PUBLIC_MAPTILER_KEY || '',
}
