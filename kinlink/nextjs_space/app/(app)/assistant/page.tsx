'use client'

import { Sparkles, ShieldCheck, Zap, Eye } from 'lucide-react'
import { AssistantConversation } from '@/components/assistant/assistant-conversation'

export default function AssistantPage() {
  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-emerald-500 text-primary-foreground shadow-sm">
            <Sparkles className="h-5 w-5" />
          </span>
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight">Halo</h1>
            <p className="text-sm text-muted-foreground">Your SafeCircle copilot — ask about your family, get answers from live data.</p>
          </div>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="flex items-start gap-2.5 rounded-xl border border-border/60 bg-card p-3.5">
          <Eye className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <div>
            <p className="text-sm font-medium">Understands your circle</p>
            <p className="text-xs text-muted-foreground">Who's home, who's away, battery and check-ins.</p>
          </div>
        </div>
        <div className="flex items-start gap-2.5 rounded-xl border border-border/60 bg-card p-3.5">
          <Zap className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <div>
            <p className="text-sm font-medium">Takes action</p>
            <p className="text-xs text-muted-foreground">Create safe zones, check in, pause sharing.</p>
          </div>
        </div>
        <div className="flex items-start gap-2.5 rounded-xl border border-border/60 bg-card p-3.5">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <div>
            <p className="text-sm font-medium">Always asks first</p>
            <p className="text-xs text-muted-foreground">Nothing changes without your confirmation.</p>
          </div>
        </div>
      </div>

      <div className="flex h-[calc(100vh-20rem)] min-h-[420px] flex-col overflow-hidden rounded-2xl border border-border/60 bg-card shadow-sm">
        <AssistantConversation className="flex-1" />
      </div>
    </div>
  )
}
