// Photon (Komoot) autocomplete adapter. No API key required, built for
// type-ahead. https://photon.komoot.io
import { mapConfig } from '@/lib/map/config'
import type { AutocompleteProvider, AutocompleteSuggestion } from '@/lib/map/types'

export const photonAutocomplete: AutocompleteProvider = {
  name: 'photon',
  async suggest(query, opts) {
    if (!query?.trim()) return []
    const url = new URL(`${mapConfig.photonUrl}/api`)
    url.searchParams.set('q', query)
    url.searchParams.set('limit', String(opts?.limit ?? 6))
    url.searchParams.set('lang', 'en')
    if (opts?.near) {
      url.searchParams.set('lat', String(opts.near.lat))
      url.searchParams.set('lon', String(opts.near.lng))
    }
    const res = await fetch(url.toString(), {
      headers: { 'User-Agent': mapConfig.userAgent },
      next: { revalidate: 30 },
    })
    if (!res.ok) throw new Error(`Photon failed: ${res.status}`)
    const data = await res.json()
    const feats = Array.isArray(data?.features) ? data.features : []
    return feats.map((f: any): AutocompleteSuggestion => {
      const p = f.properties || {}
      const [lng, lat] = f.geometry?.coordinates || [0, 0]
      const primary = p.name || [p.housenumber, p.street].filter(Boolean).join(' ') || p.city || 'Unknown'
      const secondary = [p.street && p.name ? p.street : null, p.city, p.state, p.country]
        .filter(Boolean)
        .join(', ')
      return {
        id: `${p.osm_type || 'x'}${p.osm_id || `${lat},${lng}`}`,
        label: primary,
        secondary: secondary || undefined,
        lat: Number(lat),
        lng: Number(lng),
        category: p.osm_value || p.type,
      }
    })
  },
}
