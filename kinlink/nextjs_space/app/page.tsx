import Link from 'next/link'
import Image from 'next/image'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Shield, MapPin, EyeOff, BatteryCharging, HeartHandshake, Lock, Bell, Users, ArrowRight, Check } from 'lucide-react'
import { PLAN_CATALOG } from '@/lib/entitlements'

export const dynamic = 'force-dynamic'

const features = [
  { icon: EyeOff, title: 'Consent Ledger', desc: 'See exactly who can view you and when — in real time. No hidden tracking, ever.' },
  { icon: HeartHandshake, title: 'Respect Mode', desc: 'Teens and adults can share status only — “I’m safe”, “On my way” — keeping dignity intact.' },
  { icon: BatteryCharging, title: 'Battery Respect', desc: 'Low-impact mode sips power. We tell you exactly how often we update.' },
  { icon: Lock, title: 'Privacy by Design', desc: 'We never sell data. Location history auto-purges. Delete everything in one tap.' },
  { icon: MapPin, title: 'Place Alerts', desc: 'Get a calm heads-up when family arrives at Home or School — no anxious pinging.' },
  { icon: Bell, title: 'SOS & Check-in', desc: 'One tap to send help or simply say “I’m safe”. Calm by default, ready when needed.' },
]

export default function Landing() {
  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-border/60 bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-2 font-display text-lg font-bold tracking-tight">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground"><Shield className="h-5 w-5" /></span>
            SafeCircle
          </Link>
          <nav className="hidden items-center gap-6 text-sm font-medium text-muted-foreground md:flex">
            <a href="#features" className="hover:text-foreground">Features</a>
            <a href="#promise" className="hover:text-foreground">Our promise</a>
            <a href="#pricing" className="hover:text-foreground">Pricing</a>
          </nav>
          <div className="flex items-center gap-2">
            <Button asChild variant="ghost" size="sm"><Link href="/login">Log in</Link></Button>
            <Button asChild size="sm" className="bg-sky-400"><Link href="/signup">Get started</Link></Button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0">
          <Image src="/images/hero-family.png" alt="A relaxed family enjoying time together outdoors" fill priority className="object-cover" />
          <div className="absolute inset-0 bg-gradient-to-r from-background via-background/85 to-background/40" />
        </div>
        <div className="relative mx-auto max-w-[1200px] px-4 py-24 md:py-32">
          <div className="max-w-xl">
            <Badge variant="secondary" className="mb-4">Privacy-first family safety</Badge>
            <h1 className="font-display text-4xl font-extrabold leading-tight tracking-tight md:text-5xl">
              Know your family is <span className="text-primary">safe</span> — without feeling spied on.
            </h1>
            <p className="mt-5 text-lg text-muted-foreground">
              SafeCircle is the calmer alternative to constant tracking. Full consent transparency, battery respect, and dignity for teens — built in from day one.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg" className="bg-sky-400"><Link href="/signup">Create your circle <ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
              <Button asChild size="lg" variant="outline"><Link href="/login">I have an account</Link></Button>
            </div>
            <p className="mt-4 text-sm text-muted-foreground">No credit card. We never sell your data.</p>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-[1200px] px-4 py-20">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="font-display text-3xl font-bold tracking-tight">Safety that respects your family</h2>
          <p className="mt-3 text-muted-foreground">Everything you need to stay connected, nothing that makes anyone feel watched.</p>
        </div>
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => (
            <div key={f.title} className="group rounded-xl bg-card p-6 shadow-[var(--shadow-sm)] transition-shadow hover:shadow-[var(--shadow-md)]">
              <span className="mb-4 flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary"><f.icon className="h-5 w-5" /></span>
              <h3 className="font-display text-lg font-semibold">{f.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Promise */}
      <section id="promise" className="bg-muted/40">
        <div className="mx-auto grid max-w-[1200px] items-center gap-10 px-4 py-20 md:grid-cols-2">
          <div className="relative aspect-[3/2] overflow-hidden rounded-xl bg-muted shadow-[var(--shadow-md)]">
            <Image src="/images/parent-teen.webp" alt="A parent and teenager sharing a relaxed, trusting moment" fill className="object-cover" />
          </div>
          <div>
            <Badge className="mb-4">Our promise</Badge>
            <h2 className="font-display text-3xl font-bold tracking-tight">Dignity for teens, peace of mind for parents</h2>
            <p className="mt-4 text-muted-foreground">Constant surveillance erodes trust. SafeCircle lets older kids share a simple status instead of a live pin — so everyone feels respected while staying connected.</p>
            <ul className="mt-6 space-y-3 text-sm">
              {['We never sell your data — not now, not ever', 'Location history auto-purges past your retention window', 'Pause sharing anytime — no shaming, no sneaky alerts', 'One-tap full data & account deletion'].map((t) => (
                <li key={t} className="flex items-start gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" /> {t}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="mx-auto max-w-[1200px] px-4 py-20">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="font-display text-3xl font-bold tracking-tight">Simple, honest pricing</h2>
          <p className="mt-3 text-muted-foreground">Start free. Upgrade only if your family needs more.</p>
        </div>
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {PLAN_CATALOG.map((p) => (
            <div key={p.id} className={`relative rounded-xl bg-card p-6 shadow-[var(--shadow-sm)] ${p.highlighted ? 'ring-2 ring-primary' : ''}`}>
              {p.highlighted && <Badge className="absolute -top-3 left-6">Most popular</Badge>}
              <h3 className="font-display text-xl font-bold">{p.name}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{p.blurb}</p>
              <div className="mt-4 font-display text-3xl font-extrabold">${p.price.toFixed(2)}<span className="text-base font-normal text-muted-foreground">/mo</span></div>
              <ul className="mt-5 space-y-2 text-sm">
                {p.features.map((f) => <li key={f} className="flex items-start gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" /> {f}</li>)}
              </ul>
              <Button asChild className="mt-6 w-full" variant={p.highlighted ? 'default' : 'outline'}><Link href="/signup">Choose {p.name}</Link></Button>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="bg-primary text-primary-foreground">
        <div className="mx-auto max-w-[1200px] px-4 py-16 text-center">
          <Users className="mx-auto mb-4 h-10 w-10" />
          <h2 className="font-display text-3xl font-bold tracking-tight">The family safety app that respects your family</h2>
          <p className="mx-auto mt-3 max-w-xl opacity-90">Set up your circle in under two minutes.</p>
          <Button asChild size="lg" variant="secondary" className="mt-6"><Link href="/signup">Get started free</Link></Button>
        </div>
      </section>

      <footer className="border-t border-border/60">
        <div className="mx-auto flex max-w-[1200px] flex-col items-center justify-between gap-4 px-4 py-8 text-sm text-muted-foreground sm:flex-row">
          <div className="flex items-center gap-2"><Shield className="h-4 w-4 text-primary" /> SafeCircle</div>
          <div className="flex gap-6"><a href="#features" className="hover:text-foreground">Features</a><a href="#pricing" className="hover:text-foreground">Pricing</a><Link href="/login" className="hover:text-foreground">Log in</Link></div>
        </div>
      </footer>
    </div>
  )
}
