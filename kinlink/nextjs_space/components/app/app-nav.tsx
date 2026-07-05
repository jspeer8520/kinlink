'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { signOut } from 'next-auth/react'
import { useEffect } from 'react'
import { Map, Users, MapPin, Bell, EyeOff, Shield, CreditCard, Settings, LogOut, Menu, Compass, Sparkles } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useSCStore } from '@/lib/store'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'

const nav = [
  { href: '/app', label: 'Map', icon: Map },
  { href: '/circles', label: 'Circles', icon: Users },
  { href: '/places', label: 'Places', icon: MapPin },
  { href: '/notifications', label: 'Alerts', icon: Bell },
  { href: '/consent', label: 'Consent', icon: EyeOff },
]
// Desktop shows the flagship Map Engine + AI copilot inline; mobile reaches them via the menu.
const desktopNav = [...nav, { href: '/assistant', label: 'Halo', icon: Sparkles }, { href: '/map-engine', label: 'Engine', icon: Compass }]
const moreNav = [
  { href: '/assistant', label: 'Halo Assistant', icon: Sparkles },
  { href: '/map-engine', label: 'Map Engine', icon: Compass },
  { href: '/privacy', label: 'Privacy', icon: Shield },
  { href: '/pricing', label: 'Plan', icon: CreditCard },
  { href: '/settings', label: 'Settings', icon: Settings },
]

export function AppNav({ userName }: { userName: string }) {
  const pathname = usePathname()
  const router = useRouter()
  const { unread, setUnread } = useSCStore()

  useEffect(() => {
    let active = true
    const load = async () => {
      try {
        const res = await fetch('/api/notifications')
        if (!res.ok) return
        const data = await res.json()
        if (active) setUnread(data?.unread ?? 0)
      } catch {}
    }
    load()
    const t = setInterval(load, 15000)
    return () => { active = false; clearInterval(t) }
  }, [setUnread, pathname])

  const isActive = (href: string) => (href === '/app' ? pathname === '/app' : pathname.startsWith(href))

  return (
    <>
      {/* top bar */}
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between px-4">
          <Link href="/app" className="flex items-center gap-2 font-display text-lg font-bold tracking-tight">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground"><Shield className="h-4 w-4" /></span>
            SafeCircle
          </Link>
          <nav className="hidden items-center gap-1 md:flex">
            {desktopNav.map((n) => (
              <Link key={n.href} href={n.href} className={cn('relative flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors', isActive(n.href) ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-accent hover:text-foreground')}>
                <n.icon className="h-4 w-4" /> {n.label}
                {n.href === '/notifications' && unread > 0 && <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground">{unread}</span>}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="gap-2"><Menu className="h-4 w-4" /><span className="hidden max-w-24 truncate sm:inline">{userName}</span></Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                {moreNav.map((n) => (
                  <DropdownMenuItem key={n.href} onClick={() => router.push(n.href)}><n.icon className="mr-2 h-4 w-4" /> {n.label}</DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => signOut({ callbackUrl: '/' })}><LogOut className="mr-2 h-4 w-4" /> Log out</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      {/* bottom nav (mobile) */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border/60 bg-background/95 backdrop-blur-md md:hidden">
        <div className="mx-auto grid max-w-[1200px] grid-cols-5">
          {nav.map((n) => (
            <Link key={n.href} href={n.href} className={cn('relative flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium', isActive(n.href) ? 'text-primary' : 'text-muted-foreground')}>
              <n.icon className="h-5 w-5" /> {n.label}
              {n.href === '/notifications' && unread > 0 && <span className="absolute right-5 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[9px] font-bold text-destructive-foreground">{unread}</span>}
            </Link>
          ))}
        </div>
      </nav>
    </>
  )
}
