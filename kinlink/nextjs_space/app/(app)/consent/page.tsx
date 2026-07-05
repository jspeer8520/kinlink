'use client'

import { useEffect, useState } from 'react'
import { EyeOff, Eye, ShieldCheck, History } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { timeAgo } from '@/lib/format'

interface Vis { circleId: string; circleName: string; sharingPaused: boolean; respectMode: boolean; viewers: { id: string; name: string; canSee: string }[] }
interface Log { id: string; action: string; detail: string | null; circle: string | null; createdAt: string }

export default function ConsentPage() {
  const [visibility, setVisibility] = useState<Vis[]>([])
  const [log, setLog] = useState<Log[]>([])
  useEffect(() => { fetch('/api/consent').then((r) => r.json()).then((d) => { setVisibility(d?.visibility ?? []); setLog(d?.log ?? []) }).catch(() => {}) }, [])

  return (
    <div className="space-y-6">
      <div><h1 className="flex items-center gap-2 font-display text-2xl font-bold tracking-tight"><ShieldCheck className="h-6 w-6 text-primary" /> Consent Ledger</h1><p className="text-muted-foreground">Full transparency: exactly who can see you right now, and a complete history of every change. Nothing hidden.</p></div>

      <div className="space-y-4">
        <h2 className="font-display text-lg font-semibold">Who can see you now</h2>
        {visibility.length === 0 && <div className="rounded-xl bg-card p-6 text-muted-foreground shadow-[var(--shadow-sm)]">You are not in any circles, so no one can see you.</div>}
        {visibility.map((v) => (
          <div key={v.circleId} className="rounded-xl bg-card p-5 shadow-[var(--shadow-sm)]">
            <div className="flex items-center justify-between"><div className="font-medium">{v.circleName}</div>{v.sharingPaused ? <Badge variant="secondary" className="gap-1"><EyeOff className="h-3 w-3" /> Paused — hidden</Badge> : v.respectMode ? <Badge variant="secondary" className="gap-1"><Eye className="h-3 w-3" /> Status only</Badge> : <Badge className="gap-1"><Eye className="h-3 w-3" /> Live location</Badge>}</div>
            {v.viewers.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">You are the only member — no one else can see you.</p> : (
              <ul className="mt-3 space-y-1.5">{v.viewers.map((vw) => <li key={vw.id} className="flex items-center justify-between text-sm"><span>{vw.name}</span><span className="text-muted-foreground">can see: {vw.canSee}</span></li>)}</ul>
            )}
          </div>
        ))}
      </div>

      <div className="space-y-3">
        <h2 className="flex items-center gap-2 font-display text-lg font-semibold"><History className="h-5 w-5 text-primary" /> Consent history</h2>
        <div className="rounded-xl bg-card p-2 shadow-[var(--shadow-sm)]">
          <ul className="divide-y divide-border">
            {log.length === 0 && <li className="p-4 text-sm text-muted-foreground">No events yet.</li>}
            {log.map((l) => (
              <li key={l.id} className="flex items-center justify-between gap-3 p-3">
                <div><div className="text-sm font-medium capitalize">{l.action.replace(/_/g, ' ')}{l.circle && <span className="font-normal text-muted-foreground"> · {l.circle}</span>}</div>{l.detail && <div className="text-xs text-muted-foreground">{l.detail}</div>}</div>
                <div className="shrink-0 font-mono text-xs text-muted-foreground">{timeAgo(l.createdAt)}</div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}
