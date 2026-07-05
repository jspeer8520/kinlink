'use client'

import { usePathname } from 'next/navigation'
import Link from 'next/link'
import { Sparkles, X, Maximize2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAssistant } from './assistant-context'
import { AssistantConversation } from './assistant-conversation'

export function AssistantFab() {
  const { open, setOpen } = useAssistant()
  const pathname = usePathname()

  // The dedicated /assistant page already hosts the full conversation — hide the
  // floating launcher/panel there to avoid a duplicate chat surface.
  const onAssistantPage = pathname?.startsWith('/assistant')
  if (onAssistantPage) return null

  return (
    <>
      {/* Launcher button */}
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-label={open ? 'Close Halo assistant' : 'Open Halo assistant'}
        className={cn(
          'fixed bottom-20 right-4 z-50 flex h-14 w-14 items-center justify-center rounded-full text-primary-foreground shadow-lg shadow-primary/30 transition-all duration-200 md:bottom-6 md:right-6',
          'bg-gradient-to-br from-primary to-emerald-500 hover:scale-105 active:scale-95',
          open && 'scale-90 opacity-0 pointer-events-none'
        )}
      >
        <span className="absolute inset-0 animate-ping rounded-full bg-primary/40 [animation-duration:2.5s]" />
        <Sparkles className="relative h-6 w-6" />
      </button>

      {/* Backdrop (mobile) */}
      <div
        onClick={() => setOpen(false)}
        className={cn(
          'fixed inset-0 z-50 bg-foreground/20 backdrop-blur-[2px] transition-opacity duration-200 md:hidden',
          open ? 'opacity-100' : 'pointer-events-none opacity-0'
        )}
      />

      {/* Slide-over panel */}
      <aside
        className={cn(
          'fixed z-50 flex flex-col overflow-hidden bg-background shadow-2xl transition-transform duration-300 ease-out',
          // Mobile: bottom sheet nearly full height. Desktop: right-docked panel.
          'inset-x-0 bottom-0 h-[85vh] rounded-t-2xl border-t border-border',
          'md:inset-y-0 md:right-0 md:left-auto md:h-full md:w-[420px] md:rounded-none md:border-l md:border-t-0',
          open ? 'translate-y-0 md:translate-x-0' : 'translate-y-full md:translate-y-0 md:translate-x-full'
        )}
      >
        <header className="flex items-center justify-between border-b border-border/60 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-primary to-emerald-500 text-primary-foreground">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <p className="font-display text-sm font-semibold leading-none">Halo</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">Your SafeCircle copilot</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <Link
              href="/assistant"
              onClick={() => setOpen(false)}
              aria-label="Open full assistant page"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <Maximize2 className="h-4 w-4" />
            </Link>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>
        <AssistantConversation className="flex-1" />
      </aside>
    </>
  )
}
