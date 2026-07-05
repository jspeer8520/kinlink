'use client'

// Layer B's circle map — now rendered by the shared Layer A <MapView /> engine
// (MapLibre GL) instead of ad-hoc tiles. Same props contract as before so the
// dashboard + places pages keep working unchanged.
import { useMemo } from 'react'
import { MapView, type MapCircle, type MapMarker, type UserDot } from '@/components/map/map-view'
import { colorFor, initials } from '@/lib/format'

export interface MapMember {
  userId: string
  name: string
  lat: number | null
  lng: number | null
  isSelf?: boolean
  sos?: boolean
}
export interface MapPlace {
  id: string
  name: string
  lat: number
  lng: number
  radius: number
  type: string
}

interface Props {
  members: MapMember[]
  places?: MapPlace[]
  pickMode?: boolean
  onPick?: (lat: number, lng: number) => void
  picked?: { lat: number; lng: number } | null
  className?: string
  // Live device position for the current user (real GPS). When provided it is
  // shown as the blue "you" dot and the map centers on it once on load.
  userDot?: UserDot | null
  centerOnUser?: boolean
}

export default function CircleMap({ members, places = [], pickMode, onPick, picked, className, userDot = null, centerOnUser = false }: Props) {
  const markers = useMemo<MapMarker[]>(() => {
    const list: MapMarker[] = []
    places.forEach((p) => {
      list.push({ id: `place-${p.id}`, lat: p.lat, lng: p.lng, kind: 'place', color: '#0f766e', label: p.name })
    })
    members.forEach((m) => {
      if (m.lat == null || m.lng == null) return
      // When we have a live GPS fix, the blue dot represents "you" — skip the
      // duplicate self pin so there aren't two markers at the same spot.
      if (userDot && m.isSelf) return
      list.push({
        id: `member-${m.userId}`,
        lat: m.lat,
        lng: m.lng,
        kind: 'member',
        color: m.sos ? '#ef4444' : colorFor(m.userId),
        initials: initials(m.name),
        pulse: m.sos,
        popupHtml: `<div style="font-size:12px;font-weight:600">${m.name}${m.isSelf ? ' (you)' : ''}</div>`,
      })
    })
    if (picked) list.push({ id: 'picked', lat: picked.lat, lng: picked.lng, kind: 'pin', color: '#10b981' })
    return list
  }, [members, places, picked, userDot])

  const circles = useMemo<MapCircle[]>(
    () => places.map((p) => ({ id: `pcircle-${p.id}`, lat: p.lat, lng: p.lng, radius: p.radius, color: '#10b981' })),
    [places]
  )

  return (
    <MapView
      className={className}
      markers={markers}
      circles={circles}
      userDot={pickMode ? null : userDot}
      centerOnUser={centerOnUser && !pickMode}
      fitToContent={!pickMode && !userDot}
      crosshair={!!pickMode}
      onMapClick={pickMode && onPick ? onPick : undefined}
      showStyleSwitcher
      showRecenter={!!userDot && !pickMode}
      initialZoom={12}
    />
  )
}
