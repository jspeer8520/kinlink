'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Check } from 'lucide-react'
import { PLAN_CATALOG } from '@/lib/entitlements'
import { toast } from 'sonner'

export default function PricingPage() {
  const [plan, setPlan] = useState('free')
  const [busy, setBusy] = useState('')
  useEffect(() => { fetch('/api/subscription').then((r) => r.json()).then((d) => setPlan(d?.subscription?.plan ?? 'free')).catch(() => {}) }, [])
  async function choose(p: string) {
    setBusy(p)
    const r = await fetch('/api/subscription', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ plan: p }) })
    const d = await r.json().catch(() => ({}))
    if (!r.ok) { setBusy(''); toast.error(d?.message ?? 'Could not update plan.'); return }
    if (d?.url) { window.location.href = d.url; return }
    setBusy('')
    if (d?.canceled) { toast.success("You'll move to the Free plan at the end of your billing period."); return }
    setPlan(p); toast.success(`You're now on the ${p} plan.`)
  }
  return (
    <div className="space-y-6">
      <div><h1 className="font-display text-2xl font-bold tracking-tight">Your plan</h1><p className="text-muted-foreground">Upgrade only if your family needs more. Secure checkout is handled by Stripe.</p></div>
      <div className="grid gap-6 md:grid-cols-3">
        {PLAN_CATALOG.map((p) => {
          const current = plan === p.id
          return (
            <div key={p.id} className={`relative rounded-xl bg-card p-6 shadow-[var(--shadow-sm)] ${p.highlighted ? 'ring-2 ring-primary' : ''}`}>
              {current && <Badge className="absolute -top-3 left-6">Current plan</Badge>}
              <h3 className="font-display text-xl font-bold">{p.name}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{p.blurb}</p>
              <div className="mt-4 font-display text-3xl font-extrabold">${p.price.toFixed(2)}<span className="text-base font-normal text-muted-foreground">/mo</span></div>
              <ul className="mt-5 space-y-2 text-sm">{p.features.map((f) => <li key={f} className="flex items-start gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" /> {f}</li>)}</ul>
              <Button className="mt-6 w-full" variant={current ? 'outline' : p.highlighted ? 'default' : 'outline'} disabled={current} loading={busy === p.id} onClick={() => choose(p.id)}>{current ? 'Active' : `Switch to ${p.name}`}</Button>
            </div>
          )
        })}
      </div>
      <p className="text-center text-xs text-muted-foreground">Payments are processed securely by Stripe. You can cancel anytime from this page.</p>
    </div>
  )
}
