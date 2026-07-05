'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { BatteryCharging, EyeOff, User, Gauge } from 'lucide-react'
import { toast } from 'sonner'
import { planLabel } from '@/lib/entitlements'

interface Circle { id: string; name: string; respectMode: boolean }

export default function SettingsPage() {
  const [name, setName] = useState('')
  const [lowImpact, setLowImpact] = useState(false)
  const [retention, setRetention] = useState('1')
  const [plan, setPlan] = useState('free')
  const [circles, setCircles] = useState<Circle[]>([])

  useEffect(() => {
    fetch('/api/me').then((r) => r.json()).then((d) => { const u = d?.user; if (u) { setName(u.name ?? ''); setLowImpact(!!u.lowImpactMode); setRetention(String(u.retentionDays ?? 1)); setPlan(u.plan ?? 'free') } }).catch(() => {})
    fetch('/api/circles').then((r) => r.json()).then((d) => setCircles(d?.circles ?? [])).catch(() => {})
  }, [])

  async function saveProfile() {
    const r = await fetch('/api/me', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, lowImpactMode: lowImpact, retentionDays: Number(retention) }) })
    if (r.ok) toast.success('Settings saved.'); else toast.error('Could not save.')
  }
  async function toggleRespect(circleId: string, on: boolean) {
    const r = await fetch(`/api/circles/${circleId}/membership`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ respectMode: on }) })
    const d = await r.json().catch(() => ({}))
    if (!r.ok) { toast.error(d?.message ?? 'Upgrade to Plus to use Respect Mode.'); return }
    setCircles((cs) => cs.map((c) => c.id === circleId ? { ...c, respectMode: on } : c))
    toast.success(on ? 'Respect Mode on — you share status only.' : 'Respect Mode off.')
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between"><div><h1 className="font-display text-2xl font-bold tracking-tight">Settings</h1><p className="text-muted-foreground">Control your profile, battery use, retention, and dignity settings.</p></div><Badge variant="secondary">Plan: {planLabel(plan)}</Badge></div>

      <div className="rounded-xl bg-card p-5 shadow-[var(--shadow-sm)]">
        <h2 className="flex items-center gap-2 font-medium"><User className="h-4 w-4 text-primary" /> Profile</h2>
        <div className="mt-3 max-w-sm space-y-2"><Label htmlFor="nm">Display name</Label><Input id="nm" value={name} onChange={(e) => setName(e.target.value)} /></div>
      </div>

      <div className="rounded-xl bg-card p-5 shadow-[var(--shadow-sm)]">
        <h2 className="flex items-center gap-2 font-medium"><BatteryCharging className="h-4 w-4 text-primary" /> Battery respect</h2>
        <div className="mt-3 flex items-center justify-between"><div><div className="text-sm font-medium">Low-impact mode</div><p className="text-xs text-muted-foreground">Updates location every ~60s instead of ~20s to save battery.</p></div><Switch checked={lowImpact} onCheckedChange={setLowImpact} aria-label="Low impact mode" /></div>
        <div className="mt-3 flex items-center gap-2 rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground"><Gauge className="h-4 w-4" /> Current update frequency: <b className="text-foreground">{lowImpact ? 'every ~60 seconds' : 'every ~20 seconds'}</b></div>
      </div>

      <div className="rounded-xl bg-card p-5 shadow-[var(--shadow-sm)]">
        <h2 className="font-medium">Data retention</h2>
        <p className="text-xs text-muted-foreground">Location history older than this is auto-purged.</p>
        <div className="mt-3 max-w-xs"><Select value={retention} onValueChange={setRetention}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="1">1 day (Free)</SelectItem><SelectItem value="7">7 days (Plus)</SelectItem><SelectItem value="30">30 days (Family)</SelectItem></SelectContent></Select></div>
      </div>

      <Button onClick={saveProfile}>Save settings</Button>

      <div className="rounded-xl bg-card p-5 shadow-[var(--shadow-sm)]">
        <h2 className="flex items-center gap-2 font-medium"><EyeOff className="h-4 w-4 text-primary" /> Respect Mode per circle</h2>
        <p className="text-xs text-muted-foreground">Share only a status (“I’m safe” / “On my way” / “Arrived”) instead of a live pin. A Plus feature.</p>
        <ul className="mt-3 space-y-2">
          {circles.length === 0 && <li className="text-sm text-muted-foreground">Join a circle to configure this.</li>}
          {circles.map((c) => (
            <li key={c.id} className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2"><span className="text-sm">{c.name}</span><Switch checked={c.respectMode} onCheckedChange={(v) => toggleRespect(c.id, v)} aria-label={`Respect mode for ${c.name}`} /></li>
          ))}
        </ul>
      </div>
    </div>
  )
}
