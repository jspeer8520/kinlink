'use client'

import { useCallback, useEffect, useState } from 'react'
import { mapApi, type PinRecord } from '@/lib/map/client'

// usePins (a.k.a. "drop pin" store) — CRUD for user pins backed by the engine.
export function usePins(autoLoad = true) {
  const [pins, setPins] = useState<PinRecord[]>([])
  const [loading, setLoading] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const { pins } = await mapApi.listPins()
      setPins(pins)
    } catch {
      // leave existing pins on transient failure
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (autoLoad) load()
  }, [autoLoad, load])

  const drop = useCallback(async (data: { lat: number; lng: number; label?: string; color?: string; notes?: string; address?: string }) => {
    const { pin } = await mapApi.createPin(data)
    setPins((prev) => [pin, ...prev])
    return pin
  }, [])

  const move = useCallback(async (id: string, lat: number, lng: number, address?: string) => {
    const { pin } = await mapApi.updatePin(id, { lat, lng, address })
    setPins((prev) => prev.map((p) => (p.id === id ? pin : p)))
    return pin
  }, [])

  const update = useCallback(async (id: string, data: Partial<{ label: string; color: string; notes: string }>) => {
    const { pin } = await mapApi.updatePin(id, data)
    setPins((prev) => prev.map((p) => (p.id === id ? pin : p)))
    return pin
  }, [])

  const remove = useCallback(async (id: string) => {
    await mapApi.deletePin(id)
    setPins((prev) => prev.filter((p) => p.id !== id))
  }, [])

  return { pins, loading, load, drop, move, update, remove }
}
