// Simple in-memory rate limiter for auth & SOS endpoints.
// Note: in-memory only — fine for a single-instance MVP. For multi-instance
// production this should be backed by Redis (documented in README Phase-2).

interface Bucket {
  count: number
  resetAt: number
}

const buckets = new Map<string, Bucket>()

export function rateLimit(
  key: string,
  limit: number,
  windowMs: number
): { ok: boolean; remaining: number } {
  const now = Date.now()
  const bucket = buckets.get(key)
  if (!bucket || now > bucket.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + windowMs })
    return { ok: true, remaining: limit - 1 }
  }
  if (bucket.count >= limit) {
    return { ok: false, remaining: 0 }
  }
  bucket.count += 1
  return { ok: true, remaining: limit - bucket.count }
}
