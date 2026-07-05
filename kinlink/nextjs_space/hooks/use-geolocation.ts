'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

export interface GeoPosition {
  lat: number
  lng: number
  accuracy: number // meters
  heading: number | null // degrees, null if unknown
  speed: number | null // m/s
  timestamp: number
}

interface Options {
  watch?: boolean // continuously track (watchPosition)
  enableHighAccuracy?: boolean
  auto?: boolean // begin immediately on mount
}

// useGeolocation — exact-location "blue dot" source. Tracks position,
// accuracy and heading with graceful permission handling. Client-only.
export function useGeolocation(opts: Options = {}) {
  const { watch = true, enableHighAccuracy = true, auto = false } = opts
  const [position, setPosition] = useState<GeoPosition | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [active, setActive] = useState(false)
  const watchId = useRef<number | null>(null)

  const supported = typeof navigator !== 'undefined' && 'geolocation' in navigator

  const onSuccess = useCallback((pos: GeolocationPosition) => {
    setPosition({
      lat: pos.coords.latitude,
      lng: pos.coords.longitude,
      accuracy: pos.coords.accuracy,
      heading: pos.coords.heading != null && !Number.isNaN(pos.coords.heading) ? pos.coords.heading : null,
      speed: pos.coords.speed ?? null,
      timestamp: pos.timestamp,
    })
    setLoading(false)
    setError(null)
  }, [])

  const onError = useCallback((err: GeolocationPositionError) => {
    setError(err.code === 1 ? 'Location permission denied' : err.message || 'Unable to get location')
    setLoading(false)
  }, [])

  const stop = useCallback(() => {
    if (watchId.current != null && supported) {
      navigator.geolocation.clearWatch(watchId.current)
      watchId.current = null
    }
    setActive(false)
  }, [supported])

  const start = useCallback(() => {
    if (!supported) {
      setError('Geolocation is not supported by this browser')
      return
    }
    setLoading(true)
    setActive(true)
    const options: PositionOptions = { enableHighAccuracy, maximumAge: 5000, timeout: 15000 }
    if (watch) {
      watchId.current = navigator.geolocation.watchPosition(onSuccess, onError, options)
    } else {
      navigator.geolocation.getCurrentPosition(onSuccess, onError, options)
    }
  }, [supported, watch, enableHighAccuracy, onSuccess, onError])

  useEffect(() => {
    if (auto) start()
    return () => stop()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return { position, error, loading, supported, active, start, stop }
}
