/**
 * Per-key in-memory sliding-window rate limiter — spec #43 "Rate limiter",
 * ticket R2 (#47); decision #41 (3 review submissions per hour per IP).
 *
 * Pure: the clock is injectable, so tests drive time directly. State lives only
 * in this process's memory — the IP is never persisted, a key is forgotten as
 * soon as its window empties, and the whole state resets on deploy (accepted:
 * one Railway replica, and a reset only ever loosens the limit briefly).
 */

export interface RateLimiterOptions {
  /** Attempts allowed per window. */
  limit: number
  windowMs: number
  /** Clock in ms; defaults to `Date.now`. */
  now?: () => number
}

export interface RateLimiter {
  /** Record an attempt for `key`. Returns false (and records nothing) when over the limit. */
  hit(key: string): boolean
  /** Number of keys currently held in memory. */
  size(): number
}

export function createRateLimiter({ limit, windowMs, now = Date.now }: RateLimiterOptions): RateLimiter {
  const attempts = new Map<string, number[]>()

  function sweep(t: number) {
    for (const [key, times] of attempts) {
      const live = times.filter((at) => t - at < windowMs)
      if (live.length === 0) attempts.delete(key)
      else if (live.length !== times.length) attempts.set(key, live)
    }
  }

  return {
    hit(key) {
      const t = now()
      // Sweeping every key on each hit is O(keys); fine for a low-traffic public
      // form, and it is what guarantees no IP is held past its window.
      sweep(t)
      const times = attempts.get(key) ?? []
      if (times.length >= limit) return false
      attempts.set(key, [...times, t])
      return true
    },
    size: () => attempts.size,
  }
}

/**
 * The client IP as seen behind Railway's proxy: the first `X-Forwarded-For`
 * entry, else `X-Real-IP`. When neither is present every such request shares
 * one `'unknown'` bucket (fails closed rather than unlimited).
 */
export function clientIp(headers: Headers): string {
  const forwarded = headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  if (forwarded) return forwarded
  const real = headers.get('x-real-ip')?.trim()
  return real || 'unknown'
}
