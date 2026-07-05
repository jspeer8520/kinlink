'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Users, Plus, LogIn, Copy, Crown, UserMinus, DoorOpen } from 'lucide-react'
import { toast } from 'sonner'

interface CircleRow { id: string; name: string; inviteCode: string; role: string; memberCount: number }
interface Member { userId: string; name: string; email: string; role: string; isSelf: boolean }

export default function CirclesPage() {
  const [circles, setCircles] = useState<CircleRow[]>([])
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [members, setMembers] = useState<Record<string, Member[]>>({})

  const load = () => fetch('/api/circles').then((r) => r.json()).then((d) => setCircles(d?.circles ?? [])).catch(() => {})
  useEffect(() => { load() }, [])

  const loadMembers = async (id: string) => {
    const r = await fetch(`/api/circles/${id}`); if (!r.ok) return
    const d = await r.json(); setMembers((m) => ({ ...m, [id]: d?.members ?? [] }))
  }
  useEffect(() => { circles.forEach((c) => loadMembers(c.id)) }, [circles.length])

  async function create() {
    if (!name.trim()) return
    setBusy(true)
    const r = await fetch('/api/circles', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) })
    const d = await r.json().catch(() => ({})); setBusy(false)
    if (!r.ok) { toast.error(d?.message ?? 'Could not create circle.'); return }
    toast.success('Circle created!'); setName(''); load()
  }
  async function join() {
    if (!code.trim()) return
    setBusy(true)
    const r = await fetch('/api/circles/join', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }) })
    const d = await r.json().catch(() => ({})); setBusy(false)
    if (!r.ok) { toast.error(d?.message ?? 'Could not join.'); return }
    toast.success(d?.already ? 'You are already in that circle.' : `Joined ${d?.circle?.name}!`); setCode(''); load()
  }
  async function leave(id: string) {
    const r = await fetch(`/api/circles/${id}/leave`, { method: 'POST' }); const d = await r.json().catch(() => ({}))
    if (!r.ok) { toast.error(d?.message ?? 'Could not leave.'); return }
    toast.success('You left the circle.'); load()
  }
  async function removeMember(circleId: string, memberId: string) {
    const r = await fetch(`/api/circles/${circleId}/members/${memberId}`, { method: 'DELETE' }); const d = await r.json().catch(() => ({}))
    if (!r.ok) { toast.error(d?.message ?? 'Could not remove.'); return }
    toast.success('Member removed.'); loadMembers(circleId); load()
  }
  function copyCode(code: string) {
    navigator?.clipboard?.writeText(code).then(() => toast.success('Invite code copied!')).catch(() => {})
  }

  return (
    <div className="space-y-6">
      <div><h1 className="font-display text-2xl font-bold tracking-tight">Your circles</h1><p className="text-muted-foreground">Private family groups. Invite people with a simple code — no phone numbers needed.</p></div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl bg-card p-5 shadow-[var(--shadow-sm)]">
          <h2 className="flex items-center gap-2 font-medium"><Plus className="h-4 w-4 text-primary" /> Create a circle</h2>
          <div className="mt-3 space-y-2"><Label htmlFor="cn">Circle name</Label><Input id="cn" value={name} onChange={(e) => setName(e.target.value)} placeholder="The Rivera Family" /></div>
          <Button className="mt-3" onClick={create} loading={busy}>Create circle</Button>
        </div>
        <div className="rounded-xl bg-card p-5 shadow-[var(--shadow-sm)]">
          <h2 className="flex items-center gap-2 font-medium"><LogIn className="h-4 w-4 text-primary" /> Join a circle</h2>
          <div className="mt-3 space-y-2"><Label htmlFor="jc">Invite code</Label><Input id="jc" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="e.g. RIVERA" className="font-mono uppercase" /></div>
          <Button className="mt-3" variant="outline" onClick={join} loading={busy}>Join</Button>
        </div>
      </div>

      <div className="space-y-4">
        {circles.map((c) => (
          <div key={c.id} className="rounded-xl bg-card p-5 shadow-[var(--shadow-sm)]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><Users className="h-5 w-5" /></span>
                <div><div className="flex items-center gap-2 font-medium">{c.name} {c.role === 'owner' && <Badge variant="secondary" className="gap-1"><Crown className="h-3 w-3" /> Owner</Badge>}</div><div className="text-xs text-muted-foreground">{c.memberCount} member{c.memberCount !== 1 && 's'}</div></div>
              </div>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="outline" className="gap-2 font-mono" onClick={() => copyCode(c.inviteCode)}><Copy className="h-3.5 w-3.5" /> {c.inviteCode}</Button>
                <Button size="sm" variant="ghost" className="gap-1 text-destructive" onClick={() => leave(c.id)}><DoorOpen className="h-4 w-4" /> Leave</Button>
              </div>
            </div>
            <ul className="mt-4 grid gap-2 sm:grid-cols-2">
              {(members[c.id] ?? []).map((m) => (
                <li key={m.userId} className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2 text-sm">
                  <span className="truncate">{m.name}{m.isSelf && ' (you)'}{m.role === 'owner' && ' · owner'}</span>
                  {c.role === 'owner' && !m.isSelf && <button onClick={() => removeMember(c.id, m.userId)} className="text-destructive hover:opacity-70" aria-label={`Remove ${m.name}`}><UserMinus className="h-4 w-4" /></button>}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  )
}
