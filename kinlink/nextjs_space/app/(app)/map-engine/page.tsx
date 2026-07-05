'use client'

import { useCallback, useMemo, useRef, useState } from 'react'
import type maplibregl from 'maplibre-gl'
import { toast } from 'sonner'
import {
  Search, MapPin, Navigation, Shield, Ruler, Compass, Copy, Share2, Trash2, Save,
  Loader2, LocateFixed, X, Crosshair, Route as RouteIcon, Car, Footprints, Bike,
} from 'lucide-react'
import { DynamicMapView } from '@/components/map/map-view-dynamic'
import type { MapCircle, MapMarker, MapPolygonShape, MapPolyline } from '@/components/map/map-view'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Slider } from '@/components/ui/slider'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { useGeolocation } from '@/hooks/use-geolocation'
import { useAutocomplete, usePlaces } from '@/hooks/use-places'
import { usePins } from '@/hooks/use-pins'
import { useGeofences } from '@/hooks/use-geofences'
import { useDirections } from '@/hooks/use-directions'
import { formatDecimal, formatDMS, haversineMeters, formatDistance, formatDuration, polygonAreaSqMeters, formatArea } from '@/lib/map/geo-format'
import type { GeoPlace, TravelMode } from '@/lib/map/types'

type Tool = 'search' | 'pin' | 'directions' | 'geofence' | 'measure' | 'nearby'

const TOOLS: { id: Tool; label: string; icon: any }[] = [
  { id: 'search', label: 'Search', icon: Search },
  { id: 'pin', label: 'Drop pin', icon: MapPin },
  { id: 'directions', label: 'Directions', icon: Navigation },
  { id: 'geofence', label: 'Geofence', icon: Shield },
  { id: 'nearby', label: 'Nearby', icon: Compass },
  { id: 'measure', label: 'Measure', icon: Ruler },
]

const PIN_COLORS = ['#0d9488', '#2563eb', '#db2777', '#f59e0b', '#7c3aed', '#dc2626']
const NEARBY_CATS = ['restaurant', 'cafe', 'school', 'hospital', 'pharmacy', 'park', 'fuel', 'supermarket']

export default function MapEnginePage() {
  const mapInstance = useRef<maplibregl.Map | null>(null)
  const [tool, setTool] = useState<Tool>('search')

  const geo = useGeolocation({ watch: true, auto: false })
  const userDot = geo.position ? { lat: geo.position.lat, lng: geo.position.lng, accuracy: geo.position.accuracy, heading: geo.position.heading } : null
  const near = useMemo(() => (geo.position ? { lat: Math.round(geo.position.lat * 100) / 100, lng: Math.round(geo.position.lng * 100) / 100 } : null), [geo.position?.lat, geo.position?.lng])

  const places = usePlaces()
  const pins = usePins()
  const fences = useGeofences()
  const directions = useDirections()

  // ---- search ----
  const ac = useAutocomplete(near)
  const [searchResult, setSearchResult] = useState<GeoPlace | null>(null)

  // ---- pin ----
  const [draft, setDraft] = useState<{ lat: number; lng: number; address?: string } | null>(null)
  const [draftColor, setDraftColor] = useState(PIN_COLORS[0])
  const [draftLabel, setDraftLabel] = useState('')

  // ---- directions ----
  const [dest, setDest] = useState<{ lat: number; lng: number; label: string } | null>(null)

  // ---- geofence ----
  const [gfCenter, setGfCenter] = useState<{ lat: number; lng: number } | null>(null)
  const [gfRadius, setGfRadius] = useState(300)
  const [gfName, setGfName] = useState('')

  // ---- nearby ----
  const [nearby, setNearby] = useState<GeoPlace[]>([])
  const [nearbyCat, setNearbyCat] = useState('restaurant')

  // ---- measure ----
  const [measureMode, setMeasureMode] = useState<'distance' | 'area'>('distance')
  const [measurePts, setMeasurePts] = useState<[number, number][]>([])

  const flyTo = useCallback((lat: number, lng: number, zoom = 15) => {
    mapInstance.current?.easeTo({ center: [lng, lat], zoom, duration: 700 })
  }, [])

  // ---------- map click routing per tool ----------
  const onMapClick = useCallback(
    async (lat: number, lng: number) => {
      if (tool === 'pin') {
        setDraft({ lat, lng })
        const p = await places.reverse(lat, lng).catch(() => null)
        if (p) setDraft({ lat, lng, address: p.address })
      } else if (tool === 'directions') {
        const label = `${lat.toFixed(4)}, ${lng.toFixed(4)}`
        setDest({ lat, lng, label })
        if (userDot) {
          const r = await directions.fetchRoute([{ lat: userDot.lat, lng: userDot.lng }, { lat, lng }])
          if (!r) toast.error('No route found to that point')
        } else {
          toast.error('Enable your location to route from here')
        }
      } else if (tool === 'geofence') {
        setGfCenter({ lat, lng })
      } else if (tool === 'measure') {
        setMeasurePts((prev) => [...prev, [lng, lat]])
      }
    },
    [tool, places, directions, userDot]
  )

  // ---------- derived overlays ----------
  const markers = useMemo<MapMarker[]>(() => {
    const list: MapMarker[] = []
    // saved pins
    pins.pins.forEach((p) => {
      list.push({
        id: `pin-${p.id}`,
        lat: p.lat,
        lng: p.lng,
        color: p.color,
        kind: 'pin',
        label: tool === 'pin' ? p.label || undefined : undefined,
        draggable: tool === 'pin',
        popupHtml: `<div style="font-size:12px"><b>${p.label || 'Pin'}</b><br/>${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}</div>`,
        onDragEnd: async (la, ln) => {
          const rev = await places.reverse(la, ln).catch(() => null)
          await pins.move(p.id, la, ln, rev?.address)
          toast.success('Pin moved')
        },
      })
    })
    if (draft) list.push({ id: 'draft', lat: draft.lat, lng: draft.lng, color: draftColor, kind: 'pin', draggable: true, onDragEnd: async (la, ln) => { setDraft({ lat: la, lng: ln }); const p = await places.reverse(la, ln).catch(() => null); if (p) setDraft({ lat: la, lng: ln, address: p.address }) } })
    if (searchResult) list.push({ id: 'search', lat: searchResult.lat, lng: searchResult.lng, color: '#2563eb', kind: 'pin', label: searchResult.name })
    if (dest) list.push({ id: 'dest', lat: dest.lat, lng: dest.lng, color: '#dc2626', kind: 'pin', label: 'Destination' })
    if (gfCenter && tool === 'geofence') list.push({ id: 'gf', lat: gfCenter.lat, lng: gfCenter.lng, color: '#7c3aed', kind: 'pin' })
    if (tool === 'nearby') nearby.forEach((n, i) => list.push({ id: `nb-${i}`, lat: n.lat, lng: n.lng, color: '#0f766e', kind: 'place', label: n.name, popupHtml: `<div style="font-size:12px"><b>${n.name}</b><br/>${n.address}</div>` }))
    if (tool === 'measure') measurePts.forEach((pt, i) => list.push({ id: `mp-${i}`, lat: pt[1], lng: pt[0], color: '#f59e0b', kind: 'place', label: String(i + 1) }))
    return list
  }, [pins.pins, draft, draftColor, searchResult, dest, gfCenter, tool, nearby, measurePts, places])

  const circles = useMemo<MapCircle[]>(() => {
    const list: MapCircle[] = []
    fences.geofences.filter((g) => g.shape === 'circle' && g.lat != null && g.lng != null && g.radius).forEach((g) => list.push({ id: g.id, lat: g.lat!, lng: g.lng!, radius: g.radius!, color: g.active ? g.color : '#94a3b8' }))
    if (gfCenter && tool === 'geofence') list.push({ id: 'gf-draft', lat: gfCenter.lat, lng: gfCenter.lng, radius: gfRadius, color: '#7c3aed' })
    return list
  }, [fences.geofences, gfCenter, gfRadius, tool])

  const polygons = useMemo<MapPolygonShape[]>(() => {
    const list: MapPolygonShape[] = []
    fences.geofences.filter((g) => g.shape === 'polygon' && g.polygon).forEach((g) => list.push({ id: g.id, coordinates: g.polygon as [number, number][], color: g.active ? g.color : '#94a3b8' }))
    if (tool === 'measure' && measureMode === 'area' && measurePts.length >= 3) list.push({ id: 'measure-area', coordinates: measurePts, color: '#f59e0b' })
    return list
  }, [fences.geofences, tool, measureMode, measurePts])

  const polylines = useMemo<MapPolyline[]>(() => {
    const list: MapPolyline[] = []
    if (directions.route) list.push({ id: 'route', coordinates: directions.route.geometry, color: '#2563eb', width: 5 })
    if (tool === 'measure' && measureMode === 'distance' && measurePts.length >= 2) list.push({ id: 'measure-line', coordinates: measurePts, color: '#f59e0b', width: 3, dashed: true })
    return list
  }, [directions.route, tool, measureMode, measurePts])

  // ---------- actions ----------
  const chooseSuggestion = useCallback(async (lat: number, lng: number, label: string) => {
    ac.setQuery(label)
    const results = await places.geocode(label, near ?? undefined).catch(() => [])
    const best = results[0] || ({ id: 'sel', name: label, address: label, lat, lng } as GeoPlace)
    setSearchResult({ ...best, lat, lng })
    flyTo(lat, lng)
    ac.clear()
  }, [ac, places, near, flyTo])

  const copy = (text: string) => {
    navigator.clipboard?.writeText(text).then(() => toast.success('Copied'), () => toast.error('Copy failed'))
  }

  const saveDraftPin = async () => {
    if (!draft) return
    try {
      await pins.drop({ lat: draft.lat, lng: draft.lng, label: draftLabel || undefined, color: draftColor, address: draft.address })
      toast.success('Pin saved')
      setDraft(null)
      setDraftLabel('')
    } catch (e: any) {
      toast.error(e?.message || 'Could not save pin')
    }
  }

  const saveGeofence = async () => {
    if (!gfCenter) { toast.error('Tap the map to set the center'); return }
    try {
      await fences.create({ name: gfName || 'New geofence', shape: 'circle', lat: gfCenter.lat, lng: gfCenter.lng, radius: gfRadius, color: '#7c3aed' })
      toast.success('Geofence created')
      setGfCenter(null)
      setGfName('')
    } catch (e: any) {
      toast.error(e?.message || 'Could not create geofence')
    }
  }

  const runNearby = async (cat: string) => {
    setNearbyCat(cat)
    const c = userDot || (searchResult ? { lat: searchResult.lat, lng: searchResult.lng } : null)
    if (!c) { toast.error('Enable location or search a place first'); return }
    try {
      const results = await places.nearby(c.lat, c.lng, { category: cat, radius: 2000 })
      setNearby(results)
      if (!results.length) toast('No results nearby')
    } catch (e: any) {
      toast.error(e?.message || 'Nearby search failed')
    }
  }

  const evalGeofence = async (id: string) => {
    if (!userDot) { toast.error('Enable your location first'); return }
    try {
      const r = await fences.evaluate(id, userDot.lat, userDot.lng)
      toast.success(r.inside ? 'You are INSIDE this geofence' : 'You are outside this geofence')
    } catch (e: any) {
      toast.error(e?.message || 'Evaluate failed')
    }
  }

  const measureDistance = useMemo(() => {
    if (measurePts.length < 2) return 0
    let total = 0
    for (let i = 1; i < measurePts.length; i++) total += haversineMeters(measurePts[i - 1][1], measurePts[i - 1][0], measurePts[i][1], measurePts[i][0])
    return total
  }, [measurePts])

  const enableLocation = () => { geo.start(); toast('Requesting your location…') }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Map Engine</h1>
          <p className="text-sm text-muted-foreground">A world-class, provider-agnostic mapping toolkit — search, pins, directions, geofences &amp; more.</p>
        </div>
        <div className="flex items-center gap-2">
          <ProvidersBadge />
          <Button variant={geo.active ? 'default' : 'outline'} size="sm" className="gap-1.5" onClick={enableLocation}>
            <LocateFixed className="h-4 w-4" /> {geo.active ? 'Tracking' : 'My location'}
          </Button>
        </div>
      </div>

      {/* tool tabs */}
      <div className="flex flex-wrap gap-1.5">
        {TOOLS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTool(t.id)}
            className={cn('flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition', tool === t.id ? 'bg-primary text-primary-foreground shadow-sm' : 'bg-muted text-muted-foreground hover:bg-accent hover:text-foreground')}
          >
            <t.icon className="h-4 w-4" /> {t.label}
          </button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
        {/* control panel */}
        <div className="order-2 space-y-3 lg:order-1">
          {tool === 'search' && (
            <Panel title="Search places" hint="Type to see live autocomplete suggestions.">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input value={ac.query} onChange={(e) => ac.setQuery(e.target.value)} placeholder="Search an address or place…" className="pl-9" />
                {ac.loading && <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" />}
              </div>
              {ac.suggestions.length > 0 && (
                <div className="mt-2 overflow-hidden rounded-lg border border-border">
                  {ac.suggestions.map((s) => (
                    <button key={s.id} onClick={() => chooseSuggestion(s.lat, s.lng, s.label)} className="flex w-full items-start gap-2 border-b border-border/60 px-3 py-2 text-left last:border-0 hover:bg-accent">
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      <span className="text-sm"><span className="font-medium">{s.label}</span>{s.secondary && <span className="block text-xs text-muted-foreground">{s.secondary}</span>}</span>
                    </button>
                  ))}
                </div>
              )}
              {searchResult && (
                <div className="mt-3 rounded-lg bg-muted/60 p-3">
                  <div className="text-sm font-semibold">{searchResult.name}</div>
                  <div className="text-xs text-muted-foreground">{searchResult.address}</div>
                  <CoordRows lat={searchResult.lat} lng={searchResult.lng} onCopy={copy} />
                </div>
              )}
            </Panel>
          )}

          {tool === 'pin' && (
            <Panel title="Drop a pin" hint="Tap anywhere on the map. Drag to fine-tune.">
              {draft ? (
                <div className="space-y-3">
                  <div className="rounded-lg bg-muted/60 p-3">
                    <div className="text-xs text-muted-foreground">{draft.address || 'Resolving address…'}</div>
                    <CoordRows lat={draft.lat} lng={draft.lng} onCopy={copy} />
                  </div>
                  <Input value={draftLabel} onChange={(e) => setDraftLabel(e.target.value)} placeholder="Label (optional)" />
                  <div className="flex items-center gap-2">
                    {PIN_COLORS.map((c) => (
                      <button key={c} onClick={() => setDraftColor(c)} className={cn('h-6 w-6 rounded-full border-2', draftColor === c ? 'border-foreground' : 'border-transparent')} style={{ background: c }} aria-label={`color ${c}`} />
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" className="flex-1 gap-1.5" onClick={saveDraftPin}><Save className="h-4 w-4" /> Save pin</Button>
                    <Button size="sm" variant="outline" onClick={() => setDraft(null)}><X className="h-4 w-4" /></Button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2 rounded-lg border border-dashed border-border px-3 py-4 text-sm text-muted-foreground"><Crosshair className="h-4 w-4" /> Tap the map to drop a pin.</div>
              )}
              <PinList pins={pins.pins} onCopy={copy} onDelete={async (id) => { await pins.remove(id); toast.success('Pin deleted') }} onShare={(shareId) => copy(`${window.location.origin}/p/${shareId}`)} onGo={(la, ln) => flyTo(la, ln)} />
            </Panel>
          )}

          {tool === 'directions' && (
            <Panel title="Directions" hint="Tap the map to set a destination — we route from your location.">
              {!userDot && <button onClick={enableLocation} className="mb-2 flex w-full items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground"><LocateFixed className="h-4 w-4" /> Enable my location</button>}
              <div className="flex gap-1.5">
                {(['driving', 'walking', 'cycling'] as TravelMode[]).map((m) => {
                  const Icon = m === 'driving' ? Car : m === 'walking' ? Footprints : Bike
                  return (
                    <button key={m} onClick={() => { directions.setMode(m); if (userDot && dest) directions.fetchRoute([{ lat: userDot.lat, lng: userDot.lng }, { lat: dest.lat, lng: dest.lng }], m) }} className={cn('flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium capitalize transition', directions.mode === m ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-accent')}>
                      <Icon className="h-4 w-4" /> {m}
                    </button>
                  )
                })}
              </div>
              {directions.loading && <div className="mt-3 flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Routing…</div>}
              {directions.route && (
                <div className="mt-3 space-y-2">
                  <div className="flex items-center gap-3 rounded-lg bg-primary/10 p-3">
                    <RouteIcon className="h-5 w-5 text-primary" />
                    <div><div className="text-lg font-bold leading-none">{formatDuration(directions.route.duration)}</div><div className="text-xs text-muted-foreground">{formatDistance(directions.route.distance)}</div></div>
                  </div>
                  <div className="max-h-56 space-y-1 overflow-auto">
                    {directions.route.steps.slice(0, 40).map((st, i) => (
                      <div key={i} className="flex items-start gap-2 rounded-md px-2 py-1.5 text-xs hover:bg-muted"><span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-bold">{i + 1}</span><span className="flex-1">{st.instruction}<span className="block text-muted-foreground">{formatDistance(st.distance)}</span></span></div>
                    ))}
                  </div>
                </div>
              )}
              {dest && !directions.loading && !directions.route && <div className="mt-3 text-sm text-muted-foreground">{directions.error || 'Set a destination on the map.'}</div>}
            </Panel>
          )}

          {tool === 'geofence' && (
            <Panel title="Geofences" hint="Tap to set a center, adjust the radius, then create.">
              <div className="space-y-3">
                <Input value={gfName} onChange={(e) => setGfName(e.target.value)} placeholder="Geofence name" />
                <div>
                  <div className="mb-1 flex items-center justify-between text-xs text-muted-foreground"><span>Radius</span><span className="font-medium text-foreground">{formatDistance(gfRadius)}</span></div>
                  <Slider value={[gfRadius]} min={50} max={3000} step={50} onValueChange={(v) => setGfRadius(v[0])} />
                </div>
                <Button size="sm" className="w-full gap-1.5" onClick={saveGeofence}><Shield className="h-4 w-4" /> Create geofence</Button>
              </div>
              <div className="mt-3 space-y-1.5">
                {fences.geofences.length === 0 && <div className="text-xs text-muted-foreground">No geofences yet.</div>}
                {fences.geofences.map((g) => (
                  <div key={g.id} className="flex items-center gap-2 rounded-lg border border-border px-2.5 py-2">
                    <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: g.color }} />
                    <div className="min-w-0 flex-1"><div className="truncate text-sm font-medium">{g.name}</div><div className="text-[11px] text-muted-foreground">{g.shape === 'circle' ? formatDistance(g.radius || 0) + ' radius' : 'polygon'}{!g.active && ' · paused'}</div></div>
                    <button onClick={() => evalGeofence(g.id)} className="rounded p-1 text-muted-foreground hover:text-primary" title="Check my position"><Crosshair className="h-4 w-4" /></button>
                    <button onClick={() => fences.update(g.id, { active: !g.active })} className="rounded px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground hover:text-foreground">{g.active ? 'Pause' : 'Resume'}</button>
                    <button onClick={async () => { await fences.remove(g.id); toast.success('Deleted') }} className="rounded p-1 text-muted-foreground hover:text-destructive"><Trash2 className="h-4 w-4" /></button>
                  </div>
                ))}
              </div>
            </Panel>
          )}

          {tool === 'nearby' && (
            <Panel title="Nearby places" hint="Search around your location or last searched place.">
              <div className="flex flex-wrap gap-1.5">
                {NEARBY_CATS.map((c) => (
                  <button key={c} onClick={() => runNearby(c)} className={cn('rounded-full px-3 py-1 text-xs font-medium capitalize transition', nearbyCat === c ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-accent')}>{c}</button>
                ))}
              </div>
              <div className="mt-3 max-h-72 space-y-1.5 overflow-auto">
                {nearby.map((n, i) => (
                  <button key={i} onClick={() => flyTo(n.lat, n.lng, 16)} className="flex w-full items-start gap-2 rounded-lg border border-border px-2.5 py-2 text-left hover:bg-accent">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[10px] font-bold text-primary">{i + 1}</span>
                    <span className="min-w-0 text-sm"><span className="block truncate font-medium">{n.name}</span><span className="block truncate text-xs text-muted-foreground">{n.address}</span></span>
                  </button>
                ))}
                {nearby.length === 0 && <div className="text-xs text-muted-foreground">Pick a category to search.</div>}
              </div>
            </Panel>
          )}

          {tool === 'measure' && (
            <Panel title="Measure" hint="Tap points on the map to measure.">
              <div className="flex gap-1.5">
                <button onClick={() => setMeasureMode('distance')} className={cn('flex-1 rounded-lg px-3 py-1.5 text-xs font-medium transition', measureMode === 'distance' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground')}>Distance</button>
                <button onClick={() => setMeasureMode('area')} className={cn('flex-1 rounded-lg px-3 py-1.5 text-xs font-medium transition', measureMode === 'area' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground')}>Area</button>
              </div>
              <div className="mt-3 rounded-lg bg-muted/60 p-3 text-center">
                {measureMode === 'distance' ? (
                  <><div className="text-2xl font-bold">{formatDistance(measureDistance)}</div><div className="text-xs text-muted-foreground">{measurePts.length} point{measurePts.length === 1 ? '' : 's'}</div></>
                ) : (
                  <><div className="text-2xl font-bold">{formatArea(polygonAreaSqMeters(measurePts))}</div><div className="text-xs text-muted-foreground">{measurePts.length} vertices</div></>
                )}
              </div>
              <Button size="sm" variant="outline" className="mt-2 w-full gap-1.5" onClick={() => setMeasurePts([])}><Trash2 className="h-4 w-4" /> Clear</Button>
            </Panel>
          )}
        </div>

        {/* map */}
        <div className="order-1 h-[62vh] min-h-[420px] overflow-hidden rounded-2xl border border-border shadow-[var(--shadow-md)] lg:order-2 lg:h-[74vh]">
          <DynamicMapView
            markers={markers}
            circles={circles}
            polygons={polygons}
            polylines={polylines}
            userDot={userDot}
            crosshair={tool === 'pin' || tool === 'geofence' || tool === 'measure' || tool === 'directions'}
            onMapClick={onMapClick}
            onReady={(m) => { mapInstance.current = m }}
          />
        </div>
      </div>
    </div>
  )
}

function Panel({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-sm)]">
      <div className="mb-3"><h3 className="font-display text-sm font-bold">{title}</h3>{hint && <p className="text-xs text-muted-foreground">{hint}</p>}</div>
      {children}
    </div>
  )
}

function CoordRows({ lat, lng, onCopy }: { lat: number; lng: number; onCopy: (t: string) => void }) {
  const dec = formatDecimal(lat, lng)
  const dms = formatDMS(lat, lng)
  return (
    <div className="mt-2 space-y-1">
      <button onClick={() => onCopy(dec)} className="flex w-full items-center justify-between rounded-md bg-background px-2 py-1.5 text-left text-xs hover:bg-accent"><span className="font-mono">{dec}</span><Copy className="h-3.5 w-3.5 text-muted-foreground" /></button>
      <button onClick={() => onCopy(dms)} className="flex w-full items-center justify-between rounded-md bg-background px-2 py-1.5 text-left text-xs hover:bg-accent"><span className="font-mono">{dms}</span><Copy className="h-3.5 w-3.5 text-muted-foreground" /></button>
    </div>
  )
}

function PinList({ pins, onCopy, onDelete, onShare, onGo }: { pins: any[]; onCopy: (t: string) => void; onDelete: (id: string) => void; onShare: (shareId: string) => void; onGo: (lat: number, lng: number) => void }) {
  if (pins.length === 0) return null
  return (
    <div className="mt-3 space-y-1.5">
      <div className="text-xs font-semibold text-muted-foreground">Saved pins</div>
      {pins.map((p) => (
        <div key={p.id} className="flex items-center gap-2 rounded-lg border border-border px-2.5 py-2">
          <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: p.color }} />
          <button onClick={() => onGo(p.lat, p.lng)} className="min-w-0 flex-1 text-left"><div className="truncate text-sm font-medium">{p.label || 'Untitled pin'}</div><div className="truncate text-[11px] text-muted-foreground">{p.lat.toFixed(4)}, {p.lng.toFixed(4)}</div></button>
          <button onClick={() => onShare(p.shareId)} className="rounded p-1 text-muted-foreground hover:text-primary" title="Copy share link"><Share2 className="h-4 w-4" /></button>
          <button onClick={() => onDelete(p.id)} className="rounded p-1 text-muted-foreground hover:text-destructive"><Trash2 className="h-4 w-4" /></button>
        </div>
      ))}
    </div>
  )
}

function ProvidersBadge() {
  return (
    <Badge variant="secondary" className="gap-1.5 font-normal"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Key-free engine</Badge>
  )
}
