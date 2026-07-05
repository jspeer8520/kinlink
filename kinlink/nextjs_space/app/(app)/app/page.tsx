'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { DynamicCircleMap } from '@/components/app/map-dynamic'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Siren, BatteryCharging, Battery, MapPin, ShieldCheck, EyeOff, CheckCircle2, Navigation, Users, PauseCircle, PlayCircle } from 'lucide-react'
import { toast } from 'sonner'
import { colorFor, initials, timeAgo } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useGeolocation } from '@/hooks/use-geolocation'

interface Member { userId: string; name: string; image: string | null; role: string; isSelf: boolean; sharingPaused: boolean; respectMode: boolean; status: string | null; battery: number | null; lat: number | null; lng: number | null; lastSeen: string | null }
interface Place { id: string; name: string; lat: number; lng: number; radius: number; type: string }
interface Snapshot { circle: { id: string; name: string; inviteCode: string }; me: { role: string; sharingPaused: boolean; respectMode: boolean; status: string | null }; members: Member[]; places: Place[]; activeSos: { id: string; userId: string; name: string; lat: number | null; lng: number | null }[] }

// Real battery level via the Battery Status API (supported on Chromium). Cached
// because the API is async; returns null where unsupported — the server stores
// battery as nullable, so no mocked/random values are ever sent.
let cachedBattery: number | null = null
let batteryInit = false
function getBatteryLevel(): number | null {
  if (typeof navigator === 'undefined') return null
  const anyNav = navigator as any
  if (!batteryInit && typeof anyNav.getBattery === 'function') {
    batteryInit = true
    anyNav
      .getBattery()
      .then((b: any) => {
        const set = () => { cachedBattery = Math.round(b.level * 100) }
        set()
        b.addEventListener('levelchange', set)
      })
      .catch(() => {})
  }
  return cachedBattery
}

export default function Dashboard() {
  const [circles, setCircles] = useState<{ id: string; name: string }[]>([])
  const [activeId, setActiveId] = useState<string>('')
  const [snap, setSnap] = useState<Snapshot | null>(null)
  const [loading, setLoading] = useState(true)
  const lastPing = useRef(0)

  // Real device GPS (high accuracy). Drives the live blue dot, centers the map
  // on the user's true position on load, and feeds accurate location pings.
  const { position: geo } = useGeolocation({ watch: true, enableHighAccuracy: true, auto: true })

  // load circles
  useEffect(() => {
    fetch('/api/circles').then((r) => r.json()).then((d) => {
      const cs = d?.circles ?? []
      setCircles(cs)
      if (cs.length > 0) setActiveId((prev) => prev || cs[0].id)
      setLoading(false)
    }).catch(() => setLoading(false))
  }, [])

  const loadSnap = useCallback(async (id: string) => {
    if (!id) return
    try {
      const r = await fetch(`/api/circles/${id}`)
      if (!r.ok) return
      setSnap(await r.json())
    } catch {}
  }, [])

  // poll snapshot
  useEffect(() => {
    if (!activeId) return
    loadSnap(activeId)
    const t = setInterval(() => loadSnap(activeId), 8000)
    return () => clearInterval(t)
  }, [activeId, loadSnap])

  // send my location pings — always uses the freshest high-accuracy fix from
  // the device Geolocation watch (never mocked/hardcoded coordinates).
  const geoRef = useRef(geo)
  geoRef.current = geo
  const sendLocation = useCallback(() => {
    const g = geoRef.current
    const post = (lat: number, lng: number, accuracy?: number) => {
      const battery = typeof navigator !== 'undefined' ? getBatteryLevel() : null
      fetch('/api/locations', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lat, lng, accuracy, battery }) })
        .then(() => loadSnap(activeId)).catch(() => {})
    }
    if (g) { post(g.lat, g.lng, g.accuracy); return }
    // Fallback: request a one-off high-accuracy fix if the watch has no fix yet.
    if (typeof navigator === 'undefined' || !navigator.geolocation) return
    navigator.geolocation.getCurrentPosition(
      (pos) => post(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy),
      () => {},
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 12000 }
    )
  }, [activeId, loadSnap])

  const me = snap?.members?.find((m) => m.isSelf)
  const lowImpact = useRef(false)

  useEffect(() => {
    if (!activeId || !me || me.sharingPaused || me.respectMode) return
    const interval = lowImpact.current ? 60000 : 20000
    const tick = () => { if (Date.now() - lastPing.current > 5000) { lastPing.current = Date.now(); sendLocation() } }
    tick()
    const t = setInterval(tick, interval)
    return () => clearInterval(t)
  }, [activeId, me, sendLocation])

  async function patchMembership(body: any) {
    if (!activeId) return
    const r = await fetch(`/api/circles/${activeId}/membership`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const d = await r.json().catch(() => ({}))
    if (!r.ok) { toast.error(d?.message ?? 'Could not update.'); return false }
    await loadSnap(activeId)
    return true
  }

  async function togglePause(paused: boolean) {
    const ok = await patchMembership({ sharingPaused: paused })
    if (ok) toast.success(paused ? 'Sharing paused. No one is shamed.' : 'Sharing resumed.')
  }

  async function sendSOS() {
    if (!activeId) return
    const fire = (lat: number | null, lng: number | null) =>
      fetch(`/api/circles/${activeId}/sos`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lat, lng }) })
        .then(async (r) => { const d = await r.json().catch(() => ({})); if (r.ok) { toast.success('SOS sent to your circle.'); loadSnap(activeId) } else toast.error(d?.message ?? 'Could not send SOS.') })
    // Prefer the freshest high-accuracy fix; fall back to a one-off request.
    const g = geoRef.current
    if (g) { fire(g.lat, g.lng) }
    else if (navigator?.geolocation) navigator.geolocation.getCurrentPosition((p) => fire(p.coords.latitude, p.coords.longitude), () => fire(null, null), { enableHighAccuracy: true, maximumAge: 10000, timeout: 12000 })
    else fire(null, null)
  }

  async function checkIn(status: string) {
    if (!activeId) return
    const r = await fetch(`/api/circles/${activeId}/checkin`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }) })
    if (r.ok) { toast.success('Check-in shared with your circle.'); loadSnap(activeId) } else toast.error('Could not check in.')
  }

  async function resolveSos(id: string) {
    const r = await fetch(`/api/sos/${id}/resolve`, { method: 'POST' })
    if (r.ok) { toast.success('SOS resolved.'); loadSnap(activeId) }
  }

  if (loading) return <div className="py-20 text-center text-muted-foreground">Loading your circle…</div>

  if (circles.length === 0) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Users className="h-7 w-7" /></span>
        <h1 className="font-display text-2xl font-bold tracking-tight">Create your first circle</h1>
        <p className="mt-2 text-muted-foreground">A circle is your private family group. Invite people with a simple code.</p>
        <Button asChild className="mt-6"><Link href="/circles">Get started</Link></Button>
      </div>
    )
  }

  const mapMembers = (snap?.members ?? []).map((m) => ({ userId: m.userId, name: m.name, lat: m.lat, lng: m.lng, isSelf: m.isSelf, sos: (snap?.activeSos ?? []).some((s) => s.userId === m.userId) }))

  return (
    <div className="space-y-4">
      {/* header row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Select value={activeId} onValueChange={setActiveId}>
            <SelectTrigger className="w-52"><SelectValue placeholder="Select circle" /></SelectTrigger>
            <SelectContent>{circles.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
          </Select>
          {me?.sharingPaused && <Badge variant="secondary" className="gap-1"><PauseCircle className="h-3 w-3" /> Paused</Badge>}
          {me?.respectMode && <Badge variant="secondary" className="gap-1"><EyeOff className="h-3 w-3" /> Respect Mode</Badge>}
        </div>
        <div className="flex items-center gap-2">
          <AlertDialog>
            <AlertDialogTrigger asChild><Button variant="destructive" size="sm" className="gap-2"><Siren className="h-4 w-4" /> SOS</Button></AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader><AlertDialogTitle>Send an SOS to your circle?</AlertDialogTitle><AlertDialogDescription>This alerts everyone in <b>{snap?.circle?.name}</b> with your live location immediately.</AlertDialogDescription></AlertDialogHeader>
              <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={sendSOS} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Send SOS now</AlertDialogAction></AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          <Button size="sm" variant="outline" className="gap-2" onClick={() => checkIn('safe')}><CheckCircle2 className="h-4 w-4 text-primary" /> I&apos;m safe</Button>
        </div>
      </div>

      {/* active SOS banner */}
      {(snap?.activeSos ?? []).length > 0 && (
        <div className="space-y-2">
          {snap!.activeSos.map((s) => (
            <div key={s.id} className="flex items-center justify-between gap-3 rounded-xl bg-destructive/10 p-4 text-destructive">
              <div className="flex items-center gap-2 font-medium"><Siren className="h-5 w-5" /> {s.name} needs help — SOS active</div>
              <Button size="sm" variant="outline" onClick={() => resolveSos(s.id)}>Mark resolved</Button>
            </div>
          ))}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Map */}
        <div className="lg:col-span-2">
          <div className="relative h-[420px] overflow-hidden rounded-xl shadow-[var(--shadow-md)] md:h-[560px]">
            <DynamicCircleMap
              members={mapMembers}
              places={snap?.places ?? []}
              userDot={geo ? { lat: geo.lat, lng: geo.lng, accuracy: geo.accuracy, heading: geo.heading } : null}
              centerOnUser
            />
          </div>
        </div>

        {/* Side panel */}
        <div className="space-y-4">
          {/* My sharing controls */}
          <div className="rounded-xl bg-card p-4 shadow-[var(--shadow-sm)]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2"><Navigation className="h-4 w-4 text-primary" /><span className="font-medium">My location sharing</span></div>
              <Switch checked={!me?.sharingPaused} onCheckedChange={(v) => togglePause(!v)} aria-label="Toggle location sharing" />
            </div>
            <p className="mt-2 text-xs text-muted-foreground">{me?.sharingPaused ? 'Paused — your family sees nothing. No alerts sent.' : 'Live — your circle can see you on the map. Pause anytime.'}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="xs" variant="outline" onClick={() => checkIn('on_my_way')}>On my way</Button>
              <Button size="xs" variant="outline" onClick={() => checkIn('arrived')}>Arrived</Button>
            </div>
          </div>

          {/* Members */}
          <div className="rounded-xl bg-card p-4 shadow-[var(--shadow-sm)]">
            <div className="mb-3 flex items-center justify-between"><span className="font-medium">Family ({snap?.members?.length ?? 0})</span><Link href="/circles" className="text-xs text-primary hover:underline">Manage</Link></div>
            <ul className="space-y-3">
              {(snap?.members ?? []).map((m) => (
                <li key={m.userId} className="flex items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white" style={{ background: colorFor(m.userId) }}>{initials(m.name)}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 truncate text-sm font-medium">{m.name}{m.isSelf && <span className="text-xs text-muted-foreground">(you)</span>}</div>
                    <div className="truncate text-xs text-muted-foreground">
                      {m.sharingPaused ? 'Sharing paused' : m.respectMode ? (m.status ? `Status: ${m.status.replace(/_/g, ' ')}` : 'Status only') : m.lastSeen ? `Seen ${timeAgo(m.lastSeen)}` : 'No location yet'}
                    </div>
                  </div>
                  {m.battery != null && (
                    <span className={cn('flex items-center gap-1 text-xs', m.battery < 25 ? 'text-destructive' : 'text-muted-foreground')}>
                      {m.battery < 25 ? <Battery className="h-3.5 w-3.5" /> : <BatteryCharging className="h-3.5 w-3.5" />}{m.battery}%
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>

          {/* Places mini */}
          <div className="rounded-xl bg-card p-4 shadow-[var(--shadow-sm)]">
            <div className="mb-3 flex items-center justify-between"><span className="font-medium">Places</span><Link href="/places" className="text-xs text-primary hover:underline">Manage</Link></div>
            {(snap?.places ?? []).length === 0 ? <p className="text-xs text-muted-foreground">No places yet. Add Home or School for arrival alerts.</p> : (
              <ul className="space-y-2">{(snap?.places ?? []).map((p) => <li key={p.id} className="flex items-center gap-2 text-sm"><MapPin className="h-4 w-4 text-primary" /> {p.name}</li>)}</ul>
            )}
          </div>

          <Link href="/consent" className="flex items-center gap-2 rounded-xl bg-primary/5 p-4 text-sm text-primary shadow-[var(--shadow-sm)] transition-colors hover:bg-primary/10">
            <ShieldCheck className="h-4 w-4" /> See exactly who can view you →
          </Link>
        </div>
      </div>
    </div>
  )
}
