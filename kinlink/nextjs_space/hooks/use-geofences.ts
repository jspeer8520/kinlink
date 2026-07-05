'use client'

import { useCallback, useEffect, useState } from 'react'
import { mapApi, type GeofenceRecord } from '@/lib/map/client'

// useGeofences — manage circular / polygon geofences + evaluate a point
// against them (enter/exit transition detection is handled server-side).
export function useGeofences(autoLoad = true) {
  const [geofences, setGeofences] = useState<GeofenceRecord[]>([])
  const [loading, setLoading] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const { geofences } = await mapApi.listGeofences()
      setGeofences(geofences)
    } catch {
      // keep existing on transient failure
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (autoLoad) load()
  }, [autoLoad, load])

  const create = useCallback(
    async (data: {
      name: string
      shape: 'circle' | 'polygon'
      lat?: number
      lng?: number
      radius?: number
      polygon?: [number, number][]
      color?: string
      webhookUrl?: string
    }) => {
      const { geofence } = await mapApi.createGeofence(data)
      setGeofences((prev) => [geofence, ...prev])
      return geofence
    },
    []
  )

  const update = useCallback(async (id: string, data: Partial<{ name: string; active: boolean; color: string; webhookUrl: string; radius: number }>) => {
    const { geofence } = await mapApi.updateGeofence(id, data)
    setGeofences((prev) => prev.map((g) => (g.id === id ? geofence : g)))
    return geofence
  }, [])

  const remove = useCallback(async (id: string) => {
    await mapApi.deleteGeofence(id)
    setGeofences((prev) => prev.filter((g) => g.id !== id))
  }, [])

  const evaluate = useCallback((id: string, lat: number, lng: number) => mapApi.evaluateGeofence(id, lat, lng), [])

  return { geofences, loading, load, create, update, remove, evaluate }
}
