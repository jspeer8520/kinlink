'use client'

import { useState } from 'react'
import { signIn } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Shield, Check } from 'lucide-react'
import { toast } from 'sonner'
import { GoogleButton } from '@/components/auth/google-button'

export default function SignupPage() {
  const router = useRouter()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (password.length < 8) { toast.error('Password must be at least 8 characters.'); return }
    setLoading(true)
    try {
      const res = await fetch('/api/signup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, email, password }) })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) { toast.error(data?.message ?? 'Could not create account.'); setLoading(false); return }
      const login = await signIn('credentials', { email, password, redirect: false })
      setLoading(false)
      if (login?.error) { toast.error('Account created — please log in.'); router.replace('/login'); return }
      toast.success('Welcome to SafeCircle!')
      router.replace('/onboarding')
    } catch {
      setLoading(false)
      toast.error('Something went wrong.')
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-primary/10 via-background to-background px-4 py-10">
      <div className="w-full max-w-md rounded-2xl bg-card p-8 shadow-[var(--shadow-lg)]">
        <Link href="/" className="mb-6 flex items-center gap-2 font-display text-xl font-bold">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground"><Shield className="h-5 w-5" /></span>
          SafeCircle
        </Link>
        <h1 className="font-display text-2xl font-bold tracking-tight">Create your circle</h1>
        <p className="mt-1 text-sm text-muted-foreground">Free forever for small families.</p>
        <form onSubmit={onSubmit} className="mt-6 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="name">Name</Label>
            <Input id="name" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" autoComplete="name" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="password">Password</Label>
            <Input id="password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters" autoComplete="new-password" />
          </div>
          <Button type="submit" className="w-full" loading={loading}>Create account</Button>
        </form>
        <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
          <span className="h-px flex-1 bg-border" />
          or
          <span className="h-px flex-1 bg-border" />
        </div>
        <GoogleButton callbackUrl="/app" label="Sign up with Google" />
        <div className="mt-5 flex items-center gap-2 text-xs text-muted-foreground"><Check className="h-4 w-4 text-primary" /> We never sell your data. Delete everything anytime.</div>
        <p className="mt-4 text-center text-sm text-muted-foreground">Have an account? <Link href="/login" className="font-medium text-primary hover:underline">Log in</Link></p>
      </div>
    </div>
  )
}
