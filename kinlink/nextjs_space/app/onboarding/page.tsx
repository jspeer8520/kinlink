'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Shield, MapPin, EyeOff, BatteryCharging, Lock, ArrowRight, Check } from 'lucide-react'
import { toast } from 'sonner'

const steps = [
  { icon: Shield, title: 'Welcome to SafeCircle', body: 'A calmer way to keep your family connected. No constant surveillance — just peace of mind, with respect built in.' },
  { icon: MapPin, title: 'Why we ask for location', body: 'Location lets your circle see each other on a shared map and get gentle arrival alerts for places like Home and School. You can pause sharing anytime.' },
  { icon: EyeOff, title: 'You are always in control', body: 'The Consent Ledger shows exactly who can see you, in real time. Turn on Respect Mode to share only a status — never a live pin.' },
  { icon: BatteryCharging, title: 'We respect your battery', body: 'Low-impact mode reduces how often we update your location. We always tell you the update frequency — no surprises.' },
  { icon: Lock, title: 'Your privacy is the product', body: 'We never sell your data. Location history auto-purges. You can delete everything in one tap, anytime.' },
]

export default function Onboarding() {
  const router = useRouter()
  const [i, setI] = useState(0)
  const [granted, setGranted] = useState(false)
  const step = steps[i]
  const last = i === steps.length - 1

  function requestLocation() {
    if (typeof navigator === 'undefined' || !navigator.geolocation) { toast.error('Geolocation not available in this browser.'); return }
    navigator.geolocation.getCurrentPosition(
      () => { setGranted(true); toast.success('Location enabled. You can pause anytime.') },
      () => { toast.message('No problem — you can enable location later from the map.') }
    )
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-primary/10 via-background to-background px-4">
      <div className="w-full max-w-md rounded-2xl bg-card p-8 shadow-[var(--shadow-lg)]">
        <div className="mb-6 flex justify-center gap-1.5">
          {steps.map((_, idx) => <span key={idx} className={`h-1.5 rounded-full transition-all ${idx === i ? 'w-8 bg-primary' : 'w-2 bg-muted'}`} />)}
        </div>
        <span className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary"><step.icon className="h-7 w-7" /></span>
        <h1 className="text-center font-display text-2xl font-bold tracking-tight">{step.title}</h1>
        <p className="mt-3 text-center text-muted-foreground">{step.body}</p>

        {i === 1 && (
          <Button onClick={requestLocation} variant={granted ? 'outline' : 'default'} className="mt-6 w-full">
            {granted ? <><Check className="mr-2 h-4 w-4" /> Location enabled</> : 'Enable location'}
          </Button>
        )}

        <div className="mt-8 flex items-center justify-between gap-3">
          <Button variant="ghost" onClick={() => (i === 0 ? router.push('/app') : setI(i - 1))}>{i === 0 ? 'Skip' : 'Back'}</Button>
          <Button onClick={() => (last ? router.push('/app') : setI(i + 1))}>{last ? 'Go to my circle' : 'Next'}<ArrowRight className="ml-2 h-4 w-4" /></Button>
        </div>
      </div>
    </div>
  )
}
