'use client'

// Client-only wrapper for <MapView />. MapLibre touches `window` at import,
// so it must never render on the server.
import dynamic from 'next/dynamic'
import type { MapViewProps } from './map-view'

export const DynamicMapView = dynamic(() => import('./map-view').then((m) => m.MapView), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-muted">
      <div className="animate-pulse text-sm text-muted-foreground">Loading map…</div>
    </div>
  ),
})

export type { MapViewProps }
