'use client'
import { create } from 'zustand'

interface SCState {
  activeCircleId: string | null
  setActiveCircle: (id: string | null) => void
  unread: number
  setUnread: (n: number) => void
}

export const useSCStore = create<SCState>((set) => ({
  activeCircleId: null,
  setActiveCircle: (id) => set({ activeCircleId: id }),
  unread: 0,
  setUnread: (n) => set({ unread: n }),
}))
