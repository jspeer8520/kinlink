'use client'

import { useEffect, useState } from 'react'
import { DynamicCircleMap } from '@/components/app/map-dynamic'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { MapPin, Home, School, Briefcase, Trash2, Plus } from 'lucide-react'
import { toast } from 'sonner'
import Link from 'next/link'

interface Place { id: string; name: string; type: string; lat: number; lng: number; radius: number }
const typeIcon = (t: string) => t === 'home' ? Home : t === 'school' ? School : t === 'work' ? Briefcase : MapPin

export default function PlacesPage() {
  const [circles, setCircles] = useState<{ id: string; name: string }[]>([])
  const [activeId, setActiveId] = useState('')
  const [places, setPlaces] = useState<Place[]>([])
  const [name, setName] = useState('')
  const [type, setType] = useState('home')
  const [radius, setRadius] = useState(150)
  const [picked, setPicked] = useState<{ lat: number; lng: number } | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => { fetch('/api/circles').then((r) => r.json()).then((d) => { const cs = d?.circles ?? []; setCircles(cs); if (cs[0]) setActiveId(cs[0].id) }).catch(() => {}) }, [])
  const load = (id: string) => fetch(`/api/circles/${id}/places`).then((r) => r.json()).then((d) => setPlaces(d?.places ?? [])).catch(() => {})
  useEffect(() => { if (activeId) load(activeId) }, [activeId])

  async function add() {
    if (!name.trim()) { toast.error('Name your place.'); return }
    if (!picked) { toast.error('Tap the map to place it.'); return }
    setBusy(true)
    const r = await fetch(`/api/circles/${activeId}/places`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, type, radius, lat: picked.lat, lng: picked.lng }) })
    const d = await r.json().catch(() => ({})); setBusy(false)
    if (!r.ok) { toast.error(d?.message ?? 'Could not add place.'); return }
    toast.success('Place saved. Arrival alerts are on.'); setName(''); setPicked(null); load(activeId)
  }
  async function del(id: string) {
    const r = await fetch(`/api/places/${id}`, { method: 'DELETE' }); if (r.ok) { toast.success('Place removed.'); load(activeId) }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="font-display text-2xl font-bold tracking-tight">Places &amp; alerts</h1><p className="text-muted-foreground">Get a gentle heads-up when family arrives or leaves. Free plan includes 2 places.</p></div>
        {circles.length > 1 && <Select value={activeId} onValueChange={setActiveId}><SelectTrigger className="w-48"><SelectValue /></SelectTrigger><SelectContent>{circles.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent></Select>}
      </div>
      {circles.length === 0 && <div className="rounded-xl bg-card p-8 text-center text-muted-foreground shadow-[var(--shadow-sm)]">Create a circle first. <Link href="/circles" className="text-primary hover:underline">Go to circles</Link></div>}
      {circles.length > 0 && (
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <div className="relative h-[360px] overflow-hidden rounded-xl shadow-[var(--shadow-md)] md:h-[480px]"><DynamicCircleMap members={[]} places={places} pickMode onPick={(lat, lng) => setPicked({ lat, lng })} picked={picked} /></div>
          <p className="mt-2 text-xs text-muted-foreground">Tap anywhere on the map to drop a pin for your new place.</p>
        </div>
        <div className="space-y-4">
          <div className="rounded-xl bg-card p-5 shadow-[var(--shadow-sm)]">
            <h2 className="flex items-center gap-2 font-medium"><Plus className="h-4 w-4 text-primary" /> Add a place</h2>
            <div className="mt-3 space-y-3">
              <div className="space-y-1.5"><Label htmlFor="pn">Name</Label><Input id="pn" value={name} onChange={(e) => setName(e.target.value)} placeholder="Home" /></div>
              <div className="space-y-1.5"><Label>Type</Label><Select value={type} onValueChange={setType}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="home">Home</SelectItem><SelectItem value="school">School</SelectItem><SelectItem value="work">Work</SelectItem><SelectItem value="custom">Custom</SelectItem></SelectContent></Select></div>
              <div className="space-y-1.5"><Label htmlFor="pr">Radius (m)</Label><Input id="pr" type="number" value={radius} onChange={(e) => setRadius(Number(e.target.value))} min={50} max={2000} /></div>
              <div className="text-xs text-muted-foreground">{picked ? `Pin set at ${picked.lat.toFixed(4)}, ${picked.lng.toFixed(4)}` : 'No pin yet — tap the map.'}</div>
              <Button className="w-full" onClick={add} loading={busy}>Save place</Button>
            </div>
          </div>
          <div className="rounded-xl bg-card p-5 shadow-[var(--shadow-sm)]">
            <h2 className="mb-3 font-medium">Saved places ({places.length})</h2>
            {places.length === 0 ? <p className="text-sm text-muted-foreground">None yet.</p> : (
              <ul className="space-y-2">{places.map((p) => { const Icon = typeIcon(p.type); return (
                <li key={p.id} className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2">
                  <span className="flex items-center gap-2 text-sm"><Icon className="h-4 w-4 text-primary" /> {p.name} <span className="text-xs text-muted-foreground">{p.radius}m</span></span>
                  <button onClick={() => del(p.id)} className="text-destructive hover:opacity-70" aria-label={`Delete ${p.name}`}><Trash2 className="h-4 w-4" /></button>
                </li>
              )})}</ul>
            )}
          </div>
        </div>
      </div>
      )}
    </div>
  )
}
