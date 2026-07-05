// Provider factory. Reads lib/map/config and returns the active adapter for
// each capability. This is the single swap point: change env, get a new vendor.
import { mapConfig } from '@/lib/map/config'
import type {
  AutocompleteProvider,
  GeocodingProvider,
  PlacesProvider,
  RoutingProvider,
} from '@/lib/map/types'
import { nominatimGeocoder, nominatimPlaces } from './nominatim'
import { photonAutocomplete } from './photon'
import { osrmRouting } from './osrm'
import {
  googleAutocomplete,
  googleGeocoder,
  googlePlaces,
  googleRouting,
} from './google'

export function getGeocoder(): GeocodingProvider {
  return mapConfig.geocodingProvider === 'google' ? googleGeocoder : nominatimGeocoder
}

export function getAutocomplete(): AutocompleteProvider {
  return mapConfig.autocompleteProvider === 'google' ? googleAutocomplete : photonAutocomplete
}

export function getPlaces(): PlacesProvider {
  return mapConfig.geocodingProvider === 'google' ? googlePlaces : nominatimPlaces
}

export function getRouting(): RoutingProvider {
  return mapConfig.routingProvider === 'google' ? googleRouting : osrmRouting
}

export const activeProviders = {
  geocoding: mapConfig.geocodingProvider,
  autocomplete: mapConfig.autocompleteProvider,
  places: mapConfig.geocodingProvider,
  routing: mapConfig.routingProvider,
}
