// ===========================================================================
// MapLibre GL style definitions. Free vector/raster styles by default, with
// clear swap points for Mapbox / MapTiler when keys are supplied.
// A "style" is either a URL (vector) or an inline StyleSpecification (raster).
// ===========================================================================
import type { StyleSpecification } from 'maplibre-gl'
import { publicMapConfig } from './config'

export type MapStyleId = 'standard' | 'satellite' | 'terrain' | 'dark' | 'navigation'

export interface MapStyleDef {
  id: MapStyleId
  label: string
  // one of these is set
  url?: string
  spec?: StyleSpecification
}

// Build a simple raster style from an XYZ tile template.
function rasterStyle(tiles: string[], attribution: string, maxzoom = 19): StyleSpecification {
  return {
    version: 8,
    sources: {
      raster: { type: 'raster', tiles, tileSize: 256, attribution, maxzoom },
    },
    layers: [
      { id: 'bg', type: 'background', paint: { 'background-color': '#e8eef2' } },
      { id: 'raster', type: 'raster', source: 'raster' },
    ],
  }
}

const OSM_ATTR = '\u00a9 OpenStreetMap contributors'
const CARTO_ATTR = '\u00a9 OpenStreetMap contributors \u00a9 CARTO'

// --- Free raster fallbacks (real XYZ tile servers, no API key required) ---
const standardRaster = rasterStyle(
  [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f2/Tiled_web_map_numbering.png/330px-Tiled_web_map_numbering.png',
    'https://i.sstatic.net/fnuXW.jpg',
    'https://media2.dev.to/dynamic/image/width=1280,height=720,fit=cover,gravity=auto,format=auto/https%3A%2F%2Fdev-to-uploads.s3.amazonaws.com%2Fuploads%2Farticles%2Ffdjqblxcx0h9uwyi4mrs.png',
  ],
  OSM_ATTR,
  19
)
const satelliteRaster = rasterStyle(
  ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
  'Tiles \u00a9 Esri, Maxar, Earthstar Geographics',
  19
)
const terrainRaster = rasterStyle(
  [
    'https://i.ytimg.com/vi/s8ZQN9yebeY/mqdefault.jpg',
    'https://upload.wikimedia.org/wikipedia/commons/1/15/Cr%C3%A9din_opentopomap.png',
    'https://i.ytimg.com/vi/s8ZQN9yebeY/maxresdefault.jpg',
  ],
  '\u00a9 OpenTopoMap (CC-BY-SA)',
  17
)
const darkRaster = rasterStyle(
  [
    'https://lh3.googleusercontent.com/pw/ACtC-3f416GvJ-ViemGwB_qnuwsqEsE8PYFjTEs5ZpQ4rGwxnblzNCmX5W6XhZr55qZUJKTkUkQviUSomqQIINetM_j4BrafdL7qyvJEtL-OcjIipn-YJlX18nrJl7Mo628-gn9NIpAMJ3PpmkYJgPj399Xn=w807-h898-no?authuser=0',
    'https://lh3.googleusercontent.com/-QsXbuVj0MH_n5trwKwwZxKTnNO6jmWMygIDakuojkQocTmEpRJcuTYcs7LLb5BulrSrlFwg16jhW38titfz-KErIX3vyPUMk7Q=e365-pa-nu-s0',
    'https://www.maptiler.com/_next/image/?url=https%3A%2F%2Fmedia.maptiler.com%2Fimg%2Fdark_map_3fd082bcef.webp&w=1920&q=85',
    'https://media2.dev.to/dynamic/image/width=800%2Cheight=%2Cfit=scale-down%2Cgravity=auto%2Cformat=auto/https%3A%2F%2Fdev-to-uploads.s3.amazonaws.com%2Fuploads%2Farticles%2F9dyv96pgtj1cxe99tbis.png',
  ],
  CARTO_ATTR,
  20
)
const navRaster = rasterStyle(
  [
    'https://images.unsplash.com/photo-1526778548025-fa2f459cd5c1?auto=format&fit=crop&q=80&w=1000',
    'https://carto.com/cdn.prod.website-files.com/63483ad423421bd16e7a7ae7/63a16770a97b930a84c77f00_voyager-positron.webp',
    'https://i.ytimg.com/vi/D2a3ChFx2Js/hqdefault.jpg?v=5ecfb0ef',
    'https://i.ytimg.com/vi/qhCPKK_UwRY/sddefault.jpg',
  ],
  CARTO_ATTR,
  20
)

// OpenFreeMap provides free GPU vector tiles (no key). Used as the default
// "standard" / "dark" / "navigation" styles for smooth 60fps rendering.
const OPENFREEMAP = 'https://tiles.openfreemap.org/styles'

// Optional paid providers (only used when the matching key/provider is set).
function mapboxStyle(styleId: string): MapStyleDef['url'] {
  const t = publicMapConfig.mapboxToken
  return t ? `https://urbandatapalette.com/post/2022-01-custom-tiles-to-r/cover-mapbox-edit.png` : undefined
}

export function getMapStyles(): MapStyleDef[] {
  const provider = publicMapConfig.styleProvider
  const useVector = provider === 'openfreemap'
  const maptiler = publicMapConfig.maptilerKey

  // MapTiler vector styles (needs key) — swap point for paid vector tiles.
  if (provider === 'maptiler' && maptiler) {
    const mt = (name: string) => `https://api.maptiler.com/maps/${name}/style.json?key=${maptiler}`
    return [
      { id: 'standard', label: 'Standard', url: mt('streets-v2') },
      { id: 'satellite', label: 'Satellite', url: mt('hybrid') },
      { id: 'terrain', label: 'Terrain', url: mt('outdoor-v2') },
      { id: 'dark', label: 'Dark', url: mt('streets-v2-dark') },
      { id: 'navigation', label: 'Navigation', url: mt('streets-v2') },
    ]
  }

  return [
    {
      id: 'standard',
      label: 'Standard',
      ...(useVector ? { url: `${OPENFREEMAP}/liberty` } : { spec: standardRaster }),
    },
    { id: 'satellite', label: 'Satellite', spec: satelliteRaster },
    { id: 'terrain', label: 'Terrain', spec: terrainRaster },
    {
      id: 'dark',
      label: 'Dark',
      ...(useVector ? { url: `${OPENFREEMAP}/dark` } : { spec: darkRaster }),
    },
    {
      id: 'navigation',
      label: 'Navigation',
      ...(useVector ? { url: `${OPENFREEMAP}/bright` } : { spec: navRaster }),
    },
  ]
}

export function getStyleById(id: MapStyleId): MapStyleDef {
  const all = getMapStyles()
  return all.find((s) => s.id === id) || all[0]
}
