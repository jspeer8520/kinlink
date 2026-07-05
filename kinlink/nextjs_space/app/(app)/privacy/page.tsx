'use client'

import { Button } from '@/components/ui/button'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog'
import { Lock, Trash2, ShieldOff, Database, Ban } from 'lucide-react'
import { toast } from 'sonner'
import { signOut } from 'next-auth/react'

const promises = [
  { icon: Ban, title: 'We never sell your data', body: 'Not to advertisers, not to data brokers, not ever. Your family’s movements are not a product.' },
  { icon: Database, title: 'We store the minimum', body: 'Only the latest locations needed to show the map, auto-purged past your retention window.' },
  { icon: ShieldOff, title: 'No sneaky tracking', body: 'Pause anytime with no alerts. Respect Mode shares status only. The Consent Ledger proves it.' },
]

export default function PrivacyPage() {
  async function purge() {
    const r = await fetch('/api/me/purge', { method: 'POST' }); const d = await r.json().catch(() => ({}))
    if (r.ok) toast.success(`Purged ${d?.deleted ?? 0} location records.`); else toast.error('Could not purge.')
  }
  async function deleteAccount() {
    const r = await fetch('/api/me', { method: 'DELETE' })
    if (r.ok) { toast.success('Your account and all data were deleted.'); signOut({ callbackUrl: '/' }) } else toast.error('Could not delete account.')
  }
  return (
    <div className="space-y-6">
      <div><h1 className="flex items-center gap-2 font-display text-2xl font-bold tracking-tight"><Lock className="h-6 w-6 text-primary" /> Privacy &amp; your data</h1><p className="text-muted-foreground">Your privacy isn’t a setting — it’s the whole point. Here’s our promise, and full control in your hands.</p></div>
      <div className="grid gap-4 md:grid-cols-3">
        {promises.map((p) => (
          <div key={p.title} className="rounded-xl bg-primary/5 p-5 shadow-[var(--shadow-sm)]"><span className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary"><p.icon className="h-5 w-5" /></span><h3 className="font-display font-semibold">{p.title}</h3><p className="mt-1 text-sm text-muted-foreground">{p.body}</p></div>
        ))}
      </div>
      <div className="rounded-xl bg-card p-6 shadow-[var(--shadow-sm)]">
        <h2 className="font-display text-lg font-semibold">Your controls</h2>
        <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div><div className="font-medium">Purge my location history</div><p className="text-sm text-muted-foreground">Immediately delete every stored location ping. This cannot be undone.</p></div>
          <AlertDialog><AlertDialogTrigger asChild><Button variant="outline" className="gap-2 shrink-0"><Trash2 className="h-4 w-4" /> Purge history</Button></AlertDialogTrigger>
            <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Purge all location history?</AlertDialogTitle><AlertDialogDescription>This permanently deletes all of your stored locations. It cannot be undone.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={purge}>Purge</AlertDialogAction></AlertDialogFooter></AlertDialogContent>
          </AlertDialog>
        </div>
        <div className="mt-6 flex flex-col gap-4 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between">
          <div><div className="font-medium text-destructive">Delete my account</div><p className="text-sm text-muted-foreground">Erase your account and all associated data everywhere. One tap, fully gone.</p></div>
          <AlertDialog><AlertDialogTrigger asChild><Button variant="destructive" className="gap-2 shrink-0"><Trash2 className="h-4 w-4" /> Delete account</Button></AlertDialogTrigger>
            <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Delete your account?</AlertDialogTitle><AlertDialogDescription>This permanently deletes your account, memberships, locations, and history. This cannot be undone.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={deleteAccount} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete everything</AlertDialogAction></AlertDialogFooter></AlertDialogContent>
          </AlertDialog>
        </div>
      </div>
    </div>
  )
}
