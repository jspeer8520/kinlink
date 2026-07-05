'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Shield, MapPin, Copy, ExternalLink, Loader2 } from 'lucide-react'
import { DynamicMapView } from '@/components/map/map-view-dynamic'
import type { MapMarker } from '@/components/map/map-view'
import { Button } from '@/components/ui/button'
import { formatDecimal, formatDMS } from '@/lib/map/geo-format'
import { toast } from 'sonner'

interface SharedPin {
  label: string | null
  lat: number
  lng: number
  address: string | null
  color: string
}

export default function SharedPinPage({ params }: { params: { shareId: string } }) {
  const [pin, setPin] = useState<SharedPin | null>(null)
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)

  useEffect(() => {
    let active = true
    fetch(`/api/map/pins/share/${params.shareId}`)
      .then(async (r) => {
        if (!r.ok) throw new Error('not found')
        return r.json()
      })
      .then((d) => { if (active) { setPin(d.pin); setLoading(false) } })
      .catch(() => { if (active) { setNotFound(true); setLoading(false) } })
    return () => { active = false }
  }, [params.shareId])

  const copy = (t: string) => navigator.clipboard?.writeText(t).then(() => toast.success('Copied'))

  const markers: MapMarker[] = pin ? [{ id: 'shared', lat: pin.lat, lng: pin.lng, color: pin.color, kind: 'pin', label: pin.label || undefined }] : []

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border/60 bg-background/80 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[900px] items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-2 font-display text-lg font-bold tracking-tight">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground"><Shield className="h-4 w-4" /></span>
            SafeCircle
          </Link>
          <span className="text-xs text-muted-foreground">Shared location</span>
        </div>
      </header>

      <main className="mx-auto max-w-[900px] px-4 py-6">
        {loading && (
          <div className="flex h-72 items-center justify-center text-muted-foreground"><Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading shared location…</div>
        )}
        {notFound && (
          <div className="rounded-2xl border border-border bg-card p-10 text-center">
            <MapPin className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
            <h1 className="font-display text-xl font-bold">Location not found</h1>
            <p className="mt-1 text-sm text-muted-foreground">This shared pin may have been removed or the link is invalid.</p>
            <Button asChild className="mt-4"><Link href="/">Go home</Link></Button>
          </div>
        )}
        {pin && (
          <div className="space-y-4">
            <div>
              <h1 className="font-display text-2xl font-bold tracking-tight">{pin.label || 'Shared location'}</h1>
              {pin.address && <p className="text-sm text-muted-foreground">{pin.address}</p>}
            </div>
            <div className="h-[52vh] min-h-[360px] overflow-hidden rounded-2xl border border-border shadow-[var(--shadow-md)]">
              <DynamicMapView markers={markers} initialCenter={[pin.lng, pin.lat]} initialZoom={15} showStyleSwitcher showRecenter={false} />
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <button onClick={() => copy(formatDecimal(pin.lat, pin.lng))} className="flex items-center justify-between rounded-lg border border-border bg-card px-3 py-2.5 text-sm hover:bg-accent">
                <span className="font-mono">{formatDecimal(pin.lat, pin.lng)}</span><Copy className="h-4 w-4 text-muted-foreground" />
              </button>
              <button onClick={() => copy(formatDMS(pin.lat, pin.lng))} className="flex items-center justify-between rounded-lg border border-border bg-card px-3 py-2.5 text-sm hover:bg-accent">
                <span className="font-mono">{formatDMS(pin.lat, pin.lng)}</span><Copy className="h-4 w-4 text-muted-foreground" />
              </button>
            </div>
            <a href={`https://www.openstreetmap.org/?mlat=${pin.lat}&mlon=${pin.lng}#map=16/${pin.lat}/${pin.lng}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
              Open in maps <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        )}
      </main>
    </div>
  )
}
