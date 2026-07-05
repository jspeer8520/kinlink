'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Bell, Siren, MapPin, LogIn, CheckCircle2, Info, CheckCheck } from 'lucide-react'
import { timeAgo } from '@/lib/format'
import { useSCStore } from '@/lib/store'
import { cn } from '@/lib/utils'

interface N { id: string; type: string; title: string; body: string | null; read: boolean; createdAt: string }
const iconFor = (t: string) => t === 'sos' ? Siren : t === 'arrive' || t === 'leave' ? MapPin : t === 'join' ? LogIn : t === 'checkin' ? CheckCircle2 : Info

export default function NotificationsPage() {
  const [items, setItems] = useState<N[]>([])
  const { setUnread } = useSCStore()
  const load = () => fetch('/api/notifications').then((r) => r.json()).then((d) => { setItems(d?.notifications ?? []); setUnread(d?.unread ?? 0) }).catch(() => {})
  useEffect(() => { load() }, [])
  async function markAll() { await fetch('/api/notifications', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }); load() }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div><h1 className="font-display text-2xl font-bold tracking-tight">Alerts</h1><p className="text-muted-foreground">Arrivals, check-ins, and SOS — calm and in one place.</p></div>
        <Button variant="outline" size="sm" className="gap-2" onClick={markAll}><CheckCheck className="h-4 w-4" /> Mark all read</Button>
      </div>
      {items.length === 0 ? <div className="rounded-xl bg-card p-10 text-center text-muted-foreground shadow-[var(--shadow-sm)]"><Bell className="mx-auto mb-3 h-8 w-8 opacity-50" />No notifications yet.</div> : (
        <ul className="space-y-2">
          {items.map((n) => { const Icon = iconFor(n.type); return (
            <li key={n.id} className={cn('flex items-start gap-3 rounded-xl p-4 shadow-[var(--shadow-sm)]', n.read ? 'bg-card' : 'bg-primary/5')}>
              <span className={cn('mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg', n.type === 'sos' ? 'bg-destructive/10 text-destructive' : 'bg-primary/10 text-primary')}><Icon className="h-4 w-4" /></span>
              <div className="min-w-0 flex-1"><div className="font-medium">{n.title}</div>{n.body && <div className="text-sm text-muted-foreground">{n.body}</div>}<div className="mt-0.5 text-xs text-muted-foreground">{timeAgo(n.createdAt)}</div></div>
              {!n.read && <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-primary" />}
            </li>
          )})}
        </ul>
      )}
    </div>
  )
}
