'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { mapApi } from '@/lib/map/client'
import type { AutocompleteSuggestion, GeoPlace, LatLng } from '@/lib/map/types'

// useAutocomplete — debounced place suggestions from the engine.
export function useAutocomplete(near?: LatLng | null, debounceMs = 250) {
  const [query, setQuery] = useState('')
  const [suggestions, setSuggestions] = useState<AutocompleteSuggestion[]>([])
  const [loading, setLoading] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const seq = useRef(0)

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current)
    const q = query.trim()
    if (q.length < 2) {
      setSuggestions([])
      setLoading(false)
      return
    }
    setLoading(true)
    timer.current = setTimeout(async () => {
      const mySeq = ++seq.current
      try {
        const { suggestions } = await mapApi.autocomplete(q, near ?? undefined)
        if (mySeq === seq.current) setSuggestions(suggestions)
      } catch {
        if (mySeq === seq.current) setSuggestions([])
      } finally {
        if (mySeq === seq.current) setLoading(false)
      }
    }, debounceMs)
    return () => {
      if (timer.current) clearTimeout(timer.current)
    }
  }, [query, near, debounceMs])

  const clear = useCallback(() => {
    setQuery('')
    setSuggestions([])
  }, [])

  return { query, setQuery, suggestions, loading, clear }
}

// usePlaces — imperative geocode / reverse-geocode / nearby helpers.
export function usePlaces() {
  const [loading, setLoading] = useState(false)

  const geocode = useCallback(async (q: string, near?: LatLng): Promise<GeoPlace[]> => {
    setLoading(true)
    try {
      const { results } = await mapApi.geocode(q, near)
      return results
    } finally {
      setLoading(false)
    }
  }, [])

  const reverse = useCallback(async (lat: number, lng: number): Promise<GeoPlace | null> => {
    setLoading(true)
    try {
      const { result } = await mapApi.reverse(lat, lng)
      return result
    } finally {
      setLoading(false)
    }
  }, [])

  const nearby = useCallback(async (lat: number, lng: number, opts?: { radius?: number; category?: string }): Promise<GeoPlace[]> => {
    setLoading(true)
    try {
      const { results } = await mapApi.nearby(lat, lng, opts)
      return results
    } finally {
      setLoading(false)
    }
  }, [])

  return { geocode, reverse, nearby, loading }
}
