'use client'

import { useEffect, useRef, useState } from 'react'
import { Sparkles, Send, Check, X, CheckCircle2, AlertTriangle, ShieldQuestion } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { useAssistant, type AssistantMessage } from './assistant-context'

function HaloAvatar() {
  return (
    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary to-emerald-500 text-primary-foreground shadow-sm">
      <Sparkles className="h-3.5 w-3.5" />
    </span>
  )
}

function ActionCard({ msg }: { msg: AssistantMessage }) {
  const { confirmAction, cancelAction } = useAssistant()
  const action = msg.action!
  const state = msg.actionState ?? 'pending'
  const sensitive = action.type !== 'mark_all_read'

  if (state === 'done') {
    return (
      <div className="mt-2 flex items-start gap-2 rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm text-foreground">
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <span>{msg.actionResult ?? 'Done.'}</span>
      </div>
    )
  }
  if (state === 'failed') {
    return (
      <div className="mt-2 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-foreground">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
        <span>{msg.actionResult ?? 'That action could not be completed.'}</span>
      </div>
    )
  }
  if (state === 'cancelled') {
    return <div className="mt-2 rounded-lg border border-border bg-muted/40 p-2.5 text-xs text-muted-foreground">Cancelled — nothing was changed.</div>
  }

  return (
    <div className="mt-2 rounded-xl border border-primary/30 bg-primary/[0.04] p-3">
      <div className="flex items-start gap-2">
        <ShieldQuestion className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <p className="text-sm font-medium text-foreground">{action.label}</p>
      </div>
      {sensitive && (
        <p className="mt-1 pl-6 text-xs text-muted-foreground">This will make a change to your circle. Confirm to proceed.</p>
      )}
      <div className="mt-3 flex gap-2 pl-6">
        <Button size="sm" loading={state === 'running'} onClick={() => confirmAction(msg.id)} className="gap-1.5">
          <Check className="h-3.5 w-3.5" /> Confirm
        </Button>
        <Button size="sm" variant="outline" disabled={state === 'running'} onClick={() => cancelAction(msg.id)} className="gap-1.5">
          <X className="h-3.5 w-3.5" /> Cancel
        </Button>
      </div>
    </div>
  )
}

export function AssistantConversation({ className }: { className?: string }) {
  const { messages, sending, send } = useAssistant()
  const [input, setInput] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, sending])

  const lastAssistant = [...messages].reverse().find((m) => m.role === 'assistant')
  const showSuggestions =
    !sending && lastAssistant?.suggestions && lastAssistant.suggestions.length > 0 && !lastAssistant.action

  const submit = () => {
    if (!input.trim() || sending) return
    send(input)
    setInput('')
  }

  return (
    <div className={cn('flex h-full flex-col', className)}>
      {/* messages */}
      <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
        {messages.map((m) => (
          <div key={m.id} className={cn('flex gap-2.5', m.role === 'user' ? 'justify-end' : 'justify-start')}>
            {m.role === 'assistant' && <HaloAvatar />}
            <div className={cn('max-w-[85%]', m.role === 'user' && 'flex flex-col items-end')}>
              <div
                className={cn(
                  'whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed',
                  m.role === 'user'
                    ? 'rounded-br-sm bg-primary text-primary-foreground'
                    : m.error
                    ? 'rounded-bl-sm bg-destructive/10 text-foreground'
                    : 'rounded-bl-sm bg-muted text-foreground'
                )}
              >
                {m.content}
              </div>
              {m.action && <ActionCard msg={m} />}
            </div>
          </div>
        ))}

        {sending && (
          <div className="flex items-center gap-2.5">
            <HaloAvatar />
            <div className="flex items-center gap-1 rounded-2xl rounded-bl-sm bg-muted px-4 py-3">
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground/60 [animation-delay:-0.3s]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground/60 [animation-delay:-0.15s]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground/60" />
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* suggestions */}
      {showSuggestions && (
        <div className="flex flex-wrap gap-2 px-4 pb-2">
          {lastAssistant!.suggestions!.map((s) => (
            <button
              key={s}
              onClick={() => send(s)}
              className="rounded-full border border-primary/30 bg-primary/5 px-3 py-1.5 text-xs font-medium text-primary transition-colors hover:bg-primary/10"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      {/* composer */}
      <div className="border-t border-border/60 p-3">
        <div className="flex items-end gap-2 rounded-xl border border-input bg-background p-1.5 focus-within:border-primary/50 focus-within:ring-1 focus-within:ring-primary/30">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                submit()
              }
            }}
            rows={1}
            placeholder="Ask Halo anything…"
            className="max-h-32 flex-1 resize-none bg-transparent px-2 py-1.5 text-sm outline-none placeholder:text-muted-foreground"
          />
          <Button size="icon-sm" onClick={submit} disabled={!input.trim() || sending} aria-label="Send">
            <Send className="h-4 w-4" />
          </Button>
        </div>
        <p className="mt-1.5 px-1 text-center text-[10px] text-muted-foreground">Halo uses your live circle data. It always asks before changing anything.</p>
      </div>
    </div>
  )
}
