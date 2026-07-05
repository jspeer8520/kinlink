'use client'

import { useCallback, useState } from 'react'
import { mapApi } from '@/lib/map/client'
import type { LatLng, Route, TravelMode } from '@/lib/map/types'

// useDirections — fetch a route between two+ points for the active mode.
export function useDirections() {
  const [route, setRoute] = useState<Route | null>(null)
  const [mode, setMode] = useState<TravelMode>('driving')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fetchRoute = useCallback(async (points: LatLng[], m?: TravelMode) => {
    const travel = m ?? mode
    if (points.length < 2) {
      setError('Need at least two points')
      return null
    }
    setLoading(true)
    setError(null)
    try {
      const { route } = await mapApi.directions(points, travel)
      setRoute(route)
      if (m) setMode(m)
      if (!route) setError('No route found')
      return route
    } catch (e: any) {
      setError(e?.message || 'Routing failed')
      setRoute(null)
      return null
    } finally {
      setLoading(false)
    }
  }, [mode])

  const clear = useCallback(() => {
    setRoute(null)
    setError(null)
  }, [])

  return { route, mode, setMode, fetchRoute, clear, loading, error }
}
