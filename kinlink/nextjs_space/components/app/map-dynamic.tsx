'use client'
import dynamic from 'next/dynamic'

export const DynamicCircleMap = dynamic(() => import('./circle-map'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-muted">
      <div className="animate-pulse text-sm text-muted-foreground">Loading map…</div>
    </div>
  ),
})
