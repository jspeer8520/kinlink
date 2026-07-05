// Shared server helpers for the /api/map/* endpoints: auth + rate limiting +
// consistent error handling. Keeps every route thin and uniform.
import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { rateLimit } from '@/lib/rate-limit'

export async function getUserId(): Promise<string | null> {
  const session = await getServerSession(authOptions)
  return session?.user?.id ?? null
}

export function unauthorized() {
  return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
}

export function badRequest(msg: string) {
  return NextResponse.json({ error: msg }, { status: 400 })
}

export function serverError(msg = 'Upstream provider error') {
  return NextResponse.json({ error: msg }, { status: 502 })
}

// Rate limit a geocoding/routing endpoint per-user (falls back to a shared
// bucket if unauthenticated). Returns a 429 response when exceeded, else null.
export function geoRateGuard(
  userId: string | null,
  name: string,
  limit = 30,
  windowMs = 60_000
): NextResponse | null {
  const key = `map:${name}:${userId ?? 'anon'}`
  const { ok, remaining } = rateLimit(key, limit, windowMs)
  if (!ok) {
    return NextResponse.json(
      { error: 'Rate limit exceeded. Please slow down.' },
      { status: 429, headers: { 'Retry-After': '60' } }
    )
  }
  return null
}
