'use client'

// ===========================================================================
// <MapView /> — the reusable, provider-agnostic MapLibre GL rendering engine.
// Renders vector/raster basemaps, DOM markers (draggable + clickable), shapes
// (circles in meters + polygons), polylines (routes + measurements) and an
// exact-location "blue dot". Everything is driven by props; imperative extras
// are exposed through a ref handle. Must be mounted client-only (ssr:false).
// ===========================================================================
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react'
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { Layers, LocateFixed, Check } from 'lucide-react'
import { getMapStyles, getStyleById, type MapStyleId } from '@/lib/map/styles'
import { cn } from '@/lib/utils'

export interface MapMarker {
  id: string
  lat: number
  lng: number
  color?: string
  label?: string // short text rendered inside a pill/dot
  initials?: string // circular avatar text (members)
  html?: string // fully custom inner html (wins over label/initials)
  kind?: 'member' | 'pin' | 'place' | 'search' | 'default'
  draggable?: boolean
  pulse?: boolean // SOS / attention ring
  popupHtml?: string
  onClick?: () => void
  onDragEnd?: (lat: number, lng: number) => void
}

export interface MapCircle {
  id: string
  lat: number
  lng: number
  radius: number // meters
  color?: string
}

export interface MapPolygonShape {
  id: string
  coordinates: [number, number][] // [lng,lat]
  color?: string
}

export interface MapPolyline {
  id: string
  coordinates: [number, number][] // [lng,lat]
  color?: string
  width?: number
  dashed?: boolean
}

export interface UserDot {
  lat: number
  lng: number
  accuracy?: number // meters
  heading?: number | null
}

export interface MapViewHandle {
  recenter: (lat: number, lng: number, zoom?: number) => void
  fit: (pts: [number, number][], maxZoom?: number) => void
  getMap: () => maplibregl.Map | null
}

export interface MapViewProps {
  className?: string
  initialCenter?: [number, number] // [lng, lat]
  initialZoom?: number
  styleId?: MapStyleId
  onStyleChange?: (id: MapStyleId) => void
  showStyleSwitcher?: boolean
  showRecenter?: boolean
  showZoom?: boolean
  markers?: MapMarker[]
  circles?: MapCircle[]
  polygons?: MapPolygonShape[]
  polylines?: MapPolyline[]
  userDot?: UserDot | null
  // When true, the map eases to the user's real position the first time a
  // live geolocation fix arrives (used for "center on my location on load").
  centerOnUser?: boolean
  fitToContent?: boolean
  crosshair?: boolean
  onMapClick?: (lat: number, lng: number) => void
  onReady?: (map: maplibregl.Map) => void
}

const DEFAULT_CENTER: [number, number] = [-122.4194, 37.7749]
const PRIMARY = '#0d9488'

// Approximate a metric circle as a GeoJSON polygon ring.
function circleRing(lat: number, lng: number, radiusMeters: number, steps = 72): [number, number][] {
  const coords: [number, number][] = []
  const earth = 6378137
  const lat0 = (lat * Math.PI) / 180
  for (let i = 0; i <= steps; i++) {
    const theta = (i / steps) * 2 * Math.PI
    const dx = radiusMeters * Math.cos(theta)
    const dy = radiusMeters * Math.sin(theta)
    const dLng = ((dx / (earth * Math.cos(lat0))) * 180) / Math.PI
    const dLat = ((dy / earth) * 180) / Math.PI
    coords.push([lng + dLng, lat + dLat])
  }
  return coords
}

function styleToSpec(id: MapStyleId): maplibregl.StyleSpecification | string {
  const def = getStyleById(id)
  return def.url ?? (def.spec as maplibregl.StyleSpecification)
}

function markerElement(m: MapMarker): HTMLDivElement {
  const el = document.createElement('div')
  el.className = 'sc-map-marker'
  el.style.cursor = m.onClick ? 'pointer' : m.draggable ? 'grab' : 'default'
  const color = m.color || PRIMARY
  if (m.html) {
    el.innerHTML = m.html
    return el
  }
  const ring = m.pulse
    ? `<span style="position:absolute;inset:-7px;border-radius:9999px;background:${color};opacity:.45" class="sc-pulse"></span>`
    : ''
  if (m.kind === 'member') {
    el.innerHTML = `<div style="position:relative;display:flex;align-items:center;justify-content:center">${ring}<div style="position:relative;width:38px;height:38px;border-radius:9999px;background:${color};color:#fff;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:13px;border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.32)">${m.initials || ''}</div></div>`
  } else if (m.kind === 'place') {
    el.innerHTML = `<div style="background:${color};color:#fff;padding:2px 9px;border-radius:9999px;font-size:11px;font-weight:600;white-space:nowrap;box-shadow:0 1px 5px rgba(0,0,0,.3)">${m.label || ''}</div>`
  } else {
    // teardrop pin
    const label = m.label
      ? `<div style="position:absolute;top:-26px;left:50%;transform:translateX(-50%);background:#111827;color:#fff;padding:1px 7px;border-radius:6px;font-size:11px;font-weight:600;white-space:nowrap">${m.label}</div>`
      : ''
    el.innerHTML = `<div style="position:relative;display:flex;flex-direction:column;align-items:center">${ring}${label}<svg width="30" height="40" viewBox="0 0 30 40" style="filter:drop-shadow(0 2px 3px rgba(0,0,0,.35))"><path d="M15 0C7 0 1 6 1 14c0 9 14 26 14 26s14-17 14-26C29 6 23 0 15 0z" fill="${color}"/><circle cx="15" cy="14" r="5" fill="#fff"/></svg></div>`
  }
  return el
}

function userDotElement(heading: number | null | undefined): HTMLDivElement {
  const el = document.createElement('div')
  const arrow =
    heading != null
      ? `<div style="position:absolute;top:-11px;left:50%;transform:translateX(-50%) rotate(${heading}deg);transform-origin:50% 21px"><div style="width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-bottom:9px solid #2563eb"></div></div>`
      : ''
  el.innerHTML = `<div style="position:relative;display:flex;align-items:center;justify-content:center"><span class="sc-pulse" style="position:absolute;inset:-6px;border-radius:9999px;background:#3b82f6;opacity:.35"></span>${arrow}<div style="width:18px;height:18px;border-radius:9999px;background:#2563eb;border:3px solid #fff;box-shadow:0 0 0 1px rgba(37,99,235,.4),0 2px 6px rgba(0,0,0,.3)"></div></div>`
  return el
}

export const MapView = forwardRef<MapViewHandle, MapViewProps>(function MapView(
  {
    className,
    initialCenter = DEFAULT_CENTER,
    initialZoom = 12,
    styleId,
    onStyleChange,
    showStyleSwitcher = true,
    showRecenter = true,
    showZoom = true,
    markers = [],
    circles = [],
    polygons = [],
    polylines = [],
    userDot = null,
    centerOnUser = false,
    fitToContent = false,
    crosshair = false,
    onMapClick,
    onReady,
  },
  ref
) {
  const elRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
  const markerObjs = useRef<maplibregl.Marker[]>([])
  const userMarker = useRef<maplibregl.Marker | null>(null)
  const centeredOnUser = useRef(false)
  const [ready, setReady] = useState(false)
  const [internalStyle, setInternalStyle] = useState<MapStyleId>(styleId || 'standard')
  const activeStyle = styleId || internalStyle

  // keep latest callbacks / data in refs so listeners are stable
  const onMapClickRef = useRef(onMapClick)
  onMapClickRef.current = onMapClick

  // ---- init map ----
  useEffect(() => {
    if (!elRef.current || mapRef.current) return
    const map = new maplibregl.Map({
      container: elRef.current,
      style: styleToSpec(activeStyle),
      center: initialCenter,
      zoom: initialZoom,
      attributionControl: { compact: true },
      dragRotate: false,
    })
    mapRef.current = map
    if (showZoom) map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right')

    map.on('click', (e) => {
      onMapClickRef.current?.(e.lngLat.lat, e.lngLat.lng)
    })
    map.on('load', () => {
      ensureOverlays(map)
      setReady(true)
      onReady?.(map)
      setTimeout(() => map.resize(), 150)
    })
    return () => {
      markerObjs.current.forEach((mk) => mk.remove())
      markerObjs.current = []
      userMarker.current?.remove()
      userMarker.current = null
      map.remove()
      mapRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ---- imperative handle ----
  useImperativeHandle(ref, () => ({
    recenter: (lat, lng, zoom) => {
      mapRef.current?.easeTo({ center: [lng, lat], zoom: zoom ?? mapRef.current.getZoom(), duration: 600 })
    },
    fit: (pts, maxZoom = 15) => fitPoints(pts, maxZoom),
    getMap: () => mapRef.current,
  }))

  // ---- overlay sources + layers ----
  function ensureOverlays(map: maplibregl.Map) {
    if (!map.getSource('sc-user-accuracy')) {
      map.addSource('sc-user-accuracy', { type: 'geojson', data: emptyFC() })
      map.addLayer({ id: 'sc-user-accuracy-fill', type: 'fill', source: 'sc-user-accuracy', paint: { 'fill-color': '#3b82f6', 'fill-opacity': 0.12 } })
    }
    if (!map.getSource('sc-shapes')) {
      map.addSource('sc-shapes', { type: 'geojson', data: emptyFC() })
      map.addLayer({ id: 'sc-shapes-fill', type: 'fill', source: 'sc-shapes', paint: { 'fill-color': ['get', 'color'] as any, 'fill-opacity': 0.14 } })
      map.addLayer({ id: 'sc-shapes-outline', type: 'line', source: 'sc-shapes', paint: { 'line-color': ['get', 'color'] as any, 'line-width': 2 } })
    }
    if (!map.getSource('sc-lines')) {
      map.addSource('sc-lines', { type: 'geojson', data: emptyFC() })
      map.addLayer({
        id: 'sc-lines-solid',
        type: 'line',
        source: 'sc-lines',
        filter: ['!=', ['get', 'dashed'], true] as any,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': ['get', 'color'] as any, 'line-width': ['get', 'width'] as any },
      })
      map.addLayer({
        id: 'sc-lines-dashed',
        type: 'line',
        source: 'sc-lines',
        filter: ['==', ['get', 'dashed'], true] as any,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': ['get', 'color'] as any, 'line-width': ['get', 'width'] as any, 'line-dasharray': [2, 2] },
      })
    }
  }

  function emptyFC(): GeoJSON.FeatureCollection {
    return { type: 'FeatureCollection', features: [] }
  }

  function fitPoints(pts: [number, number][], maxZoom = 15) {
    const map = mapRef.current
    if (!map || pts.length === 0) return
    if (pts.length === 1) {
      map.easeTo({ center: pts[0], zoom: Math.min(15, maxZoom), duration: 500 })
      return
    }
    const b = new maplibregl.LngLatBounds(pts[0], pts[0])
    pts.forEach((p) => b.extend(p))
    map.fitBounds(b, { padding: 70, maxZoom, duration: 500 })
  }

  // ---- style switching ----
  function applyStyle(id: MapStyleId) {
    const map = mapRef.current
    if (!map) return
    map.setStyle(styleToSpec(id) as any)
    map.once('idle', () => {
      ensureOverlays(map)
      syncShapes()
      syncLines()
      syncUser()
    })
  }

  function selectStyle(id: MapStyleId) {
    if (!styleId) setInternalStyle(id)
    onStyleChange?.(id)
    applyStyle(id)
  }

  // react to controlled styleId changes
  useEffect(() => {
    if (styleId && ready) applyStyle(styleId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [styleId])

  // ---- sync shapes (circles + polygons) ----
  function syncShapes() {
    const map = mapRef.current
    const src = map?.getSource('sc-shapes') as maplibregl.GeoJSONSource | undefined
    if (!src) return
    const features: GeoJSON.Feature[] = []
    circles.forEach((c) => {
      features.push({
        type: 'Feature',
        properties: { color: c.color || PRIMARY },
        geometry: { type: 'Polygon', coordinates: [circleRing(c.lat, c.lng, c.radius)] },
      })
    })
    polygons.forEach((p) => {
      if (p.coordinates.length < 3) return
      const ring = [...p.coordinates]
      const first = ring[0]
      const last = ring[ring.length - 1]
      if (first[0] !== last[0] || first[1] !== last[1]) ring.push(first)
      features.push({ type: 'Feature', properties: { color: p.color || PRIMARY }, geometry: { type: 'Polygon', coordinates: [ring] } })
    })
    src.setData({ type: 'FeatureCollection', features })
  }

  // ---- sync polylines ----
  function syncLines() {
    const map = mapRef.current
    const src = map?.getSource('sc-lines') as maplibregl.GeoJSONSource | undefined
    if (!src) return
    const features: GeoJSON.Feature[] = polylines
      .filter((l) => l.coordinates.length >= 2)
      .map((l) => ({
        type: 'Feature',
        properties: { color: l.color || PRIMARY, width: l.width || 4, dashed: !!l.dashed },
        geometry: { type: 'LineString', coordinates: l.coordinates },
      }))
    src.setData({ type: 'FeatureCollection', features })
  }

  // ---- sync user dot ----
  function syncUser() {
    const map = mapRef.current
    if (!map) return
    const accSrc = map.getSource('sc-user-accuracy') as maplibregl.GeoJSONSource | undefined
    if (!userDot) {
      userMarker.current?.remove()
      userMarker.current = null
      accSrc?.setData(emptyFC())
      return
    }
    // accuracy circle
    if (accSrc) {
      accSrc.setData(
        userDot.accuracy && userDot.accuracy > 0
          ? { type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [circleRing(userDot.lat, userDot.lng, userDot.accuracy)] } }] }
          : emptyFC()
      )
    }
    // dot marker — rebuild so the heading arrow always reflects latest bearing
    userMarker.current?.remove()
    userMarker.current = new maplibregl.Marker({ element: userDotElement(userDot.heading), anchor: 'center' })
      .setLngLat([userDot.lng, userDot.lat])
      .addTo(map)
  }

  // ---- rebuild content markers ----
  function syncMarkers() {
    const map = mapRef.current
    if (!map) return
    markerObjs.current.forEach((mk) => mk.remove())
    markerObjs.current = []
    markers.forEach((m) => {
      const el = markerElement(m)
      if (m.onClick) el.addEventListener('click', (ev) => { ev.stopPropagation(); m.onClick!() })
      const marker = new maplibregl.Marker({ element: el, draggable: !!m.draggable, anchor: m.kind === 'member' || m.kind === 'place' ? 'center' : 'bottom' })
        .setLngLat([m.lng, m.lat])
        .addTo(map)
      if (m.popupHtml) marker.setPopup(new maplibregl.Popup({ offset: 24, closeButton: false }).setHTML(m.popupHtml))
      if (m.draggable && m.onDragEnd) {
        marker.on('dragend', () => {
          const ll = marker.getLngLat()
          m.onDragEnd!(ll.lat, ll.lng)
        })
      }
      markerObjs.current.push(marker)
    })
  }

  // effects to keep overlays in sync once ready
  useEffect(() => { if (ready) syncShapes() /* eslint-disable-next-line */ }, [ready, circles, polygons])
  useEffect(() => { if (ready) syncLines() /* eslint-disable-next-line */ }, [ready, polylines])
  useEffect(() => { if (ready) syncMarkers() /* eslint-disable-next-line */ }, [ready, markers])
  useEffect(() => {
    if (!ready) return
    syncUser()
    // Center on the device's real position the first time we get a fix.
    if (centerOnUser && userDot && !centeredOnUser.current) {
      centeredOnUser.current = true
      mapRef.current?.easeTo({ center: [userDot.lng, userDot.lat], zoom: Math.max(mapRef.current.getZoom(), 14), duration: 700 })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, userDot, centerOnUser])

  // fit to content
  useEffect(() => {
    if (!ready || !fitToContent) return
    const pts: [number, number][] = []
    markers.forEach((m) => pts.push([m.lng, m.lat]))
    circles.forEach((c) => pts.push([c.lng, c.lat]))
    polygons.forEach((p) => p.coordinates.forEach((c) => pts.push(c)))
    if (pts.length) fitPoints(pts)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, fitToContent, markers, circles, polygons])

  const styles = useMemo(() => getMapStyles(), [])

  return (
    <div className={cn('relative h-full w-full overflow-hidden', className)}>
      <div ref={elRef} className={cn('h-full w-full', crosshair && 'cursor-crosshair')} aria-label="Interactive map" role="application" />

      {showStyleSwitcher && (
        <div className="absolute left-3 top-3 z-10">
          <details className="group">
            <summary className="flex cursor-pointer list-none items-center gap-1.5 rounded-lg bg-background/90 px-2.5 py-1.5 text-xs font-semibold text-foreground shadow-md backdrop-blur transition hover:bg-background">
              <Layers className="h-3.5 w-3.5" /> {styles.find((s) => s.id === activeStyle)?.label || 'Style'}
            </summary>
            <div className="mt-1 flex w-40 flex-col overflow-hidden rounded-lg bg-background/95 p-1 shadow-lg backdrop-blur">
              {styles.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => selectStyle(s.id)}
                  className={cn('flex items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs font-medium transition hover:bg-accent', activeStyle === s.id ? 'text-primary' : 'text-foreground')}
                >
                  {s.label}
                  {activeStyle === s.id && <Check className="h-3.5 w-3.5" />}
                </button>
              ))}
            </div>
          </details>
        </div>
      )}

      {showRecenter && userDot && (
        <button
          type="button"
          onClick={() => userDot && mapRef.current?.easeTo({ center: [userDot.lng, userDot.lat], zoom: 15, duration: 600 })}
          className="absolute bottom-24 right-3 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-background/95 text-primary shadow-md backdrop-blur transition hover:bg-background md:bottom-6"
          aria-label="Recenter on my location"
        >
          <LocateFixed className="h-5 w-5" />
        </button>
      )}
    </div>
  )
})
