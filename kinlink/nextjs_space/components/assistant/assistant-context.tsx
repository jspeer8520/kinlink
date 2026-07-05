'use client'

import { createContext, useContext, useCallback, useRef, useState, ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'

export interface AssistantAction {
  type: 'create_safe_zone' | 'set_sharing' | 'set_respect_mode' | 'send_checkin' | 'mark_all_read'
  label: string
  requiresConfirmation: boolean
  circleId?: string | null
  args?: Record<string, any>
}

export type ActionState = 'pending' | 'running' | 'done' | 'failed' | 'cancelled'

export interface AssistantMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  action?: AssistantAction | null
  actionState?: ActionState
  actionResult?: string
  suggestions?: string[]
  error?: boolean
}

interface AssistantContextValue {
  messages: AssistantMessage[]
  open: boolean
  sending: boolean
  setOpen: (v: boolean) => void
  openAssistant: (seedText?: string) => void
  send: (text: string) => void
  confirmAction: (messageId: string) => void
  cancelAction: (messageId: string) => void
  reset: () => void
}

const Ctx = createContext<AssistantContextValue | null>(null)

export function useAssistant() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useAssistant must be used within AssistantProvider')
  return v
}

const GREETING: AssistantMessage = {
  id: 'greeting',
  role: 'assistant',
  content:
    "Hi, I'm Halo — your SafeCircle copilot. Ask me things like “is everyone home?” or “why didn't my safe-zone alert fire?”, or tell me to set something up. I'll always ask before making any change.",
  suggestions: ['Is everyone home?', 'Create a safe zone here', "Why didn't my alert fire?"],
}

let _seq = 0
const nextId = () => `m${Date.now()}_${_seq++}`

export function AssistantProvider({ children }: { children: ReactNode }) {
  const router = useRouter()
  const [messages, setMessages] = useState<AssistantMessage[]>([GREETING])
  const [open, setOpen] = useState(false)
  const [sending, setSending] = useState(false)
  const sendingRef = useRef(false)

  const reset = useCallback(() => setMessages([GREETING]), [])

  const send = useCallback(
    async (text: string) => {
      const trimmed = text.trim()
      if (!trimmed || sendingRef.current) return
      sendingRef.current = true
      setSending(true)

      const userMsg: AssistantMessage = { id: nextId(), role: 'user', content: trimmed }
      // Build history from existing messages BEFORE adding the new user turn.
      const historySnapshot = [...messages, userMsg]
      setMessages(historySnapshot)

      try {
        const res = await fetch('/api/assistant/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: historySnapshot
              .filter((m) => m.role === 'user' || m.role === 'assistant')
              .map((m) => ({ role: m.role, content: m.content })),
          }),
        })
        const data = await res.json().catch(() => ({}))
        if (!res.ok) {
          setMessages((prev) => [
            ...prev,
            { id: nextId(), role: 'assistant', content: data?.message ?? 'Something went wrong. Please try again.', error: true },
          ])
        } else {
          setMessages((prev) => [
            ...prev,
            {
              id: nextId(),
              role: 'assistant',
              content: data.reply,
              action: data.action ?? null,
              actionState: data.action ? 'pending' : undefined,
              suggestions: Array.isArray(data.suggestions) ? data.suggestions : [],
            },
          ])
        }
      } catch {
        setMessages((prev) => [
          ...prev,
          { id: nextId(), role: 'assistant', content: 'I could not reach the assistant. Please check your connection and try again.', error: true },
        ])
      } finally {
        sendingRef.current = false
        setSending(false)
      }
    },
    [messages]
  )

  const confirmAction = useCallback(
    async (messageId: string) => {
      const msg = messages.find((m) => m.id === messageId)
      if (!msg?.action) return
      setMessages((prev) => prev.map((m) => (m.id === messageId ? { ...m, actionState: 'running' } : m)))
      try {
        const res = await fetch('/api/assistant/execute', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: msg.action.type,
            label: msg.action.label,
            circleId: msg.action.circleId,
            args: msg.action.args,
          }),
        })
        const data = await res.json().catch(() => ({}))
        const ok = res.ok && data?.ok
        setMessages((prev) =>
          prev.map((m) =>
            m.id === messageId ? { ...m, actionState: ok ? 'done' : 'failed', actionResult: data?.message } : m
          )
        )
        if (ok) {
          toast.success(data.message ?? 'Done.')
          // Refresh server components + notify listening pages to re-fetch.
          router.refresh()
          if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('safecircle:data-changed'))
        } else {
          toast.error(data?.message ?? 'Could not complete that action.')
        }
      } catch {
        setMessages((prev) => prev.map((m) => (m.id === messageId ? { ...m, actionState: 'failed', actionResult: 'Network error.' } : m)))
        toast.error('Could not complete that action.')
      }
    },
    [messages, router]
  )

  const cancelAction = useCallback((messageId: string) => {
    setMessages((prev) => prev.map((m) => (m.id === messageId ? { ...m, actionState: 'cancelled' } : m)))
  }, [])

  const openAssistant = useCallback(
    (seedText?: string) => {
      setOpen(true)
      if (seedText) setTimeout(() => send(seedText), 50)
    },
    [send]
  )

  return (
    <Ctx.Provider value={{ messages, open, sending, setOpen, openAssistant, send, confirmAction, cancelAction, reset }}>
      {children}
    </Ctx.Provider>
  )
}
