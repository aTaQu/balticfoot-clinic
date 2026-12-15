import { describe, it, expect } from 'vitest'
import { clientIp, createRateLimiter } from './rateLimiter'

/**
 * Per-IP in-memory sliding-window rate limiter (spec #43 "Rate limiter", ticket
 * R2 #47): 3 review submissions per hour per IP. Pure, with an injectable clock.
 * The key (IP) lives only in process memory and is dropped once its window
 * empties — never persisted.
 */

const HOUR = 60 * 60 * 1000

function limiterAt(start = 1_000_000) {
  let now = start
  const limiter = createRateLimiter({ limit: 3, windowMs: HOUR, now: () => now })
  return {
    limiter,
    advance: (ms: number) => {
      now += ms
    },
  }
}

describe('createRateLimiter — 3 per hour', () => {
  it('allows 3 attempts and blocks the 4th', () => {
    const { limiter } = limiterAt()
    expect(limiter.hit('1.1.1.1')).toBe(true)
    expect(limiter.hit('1.1.1.1')).toBe(true)
    expect(limiter.hit('1.1.1.1')).toBe(true)
    expect(limiter.hit('1.1.1.1')).toBe(false)
  })

  it('keeps blocking within the hour (a blocked attempt does not extend the window)', () => {
    const { limiter, advance } = limiterAt()
    for (let i = 0; i < 3; i++) limiter.hit('ip')
    advance(30 * 60 * 1000)
    expect(limiter.hit('ip')).toBe(false)
    advance(30 * 60 * 1000) // exactly one hour after the first three
    expect(limiter.hit('ip')).toBe(true)
  })

  it('slides: each old attempt frees one slot as it leaves the window', () => {
    const { limiter, advance } = limiterAt()
    limiter.hit('ip') // t=0
    advance(20 * 60 * 1000)
    limiter.hit('ip') // t=20m
    advance(20 * 60 * 1000)
    limiter.hit('ip') // t=40m
    expect(limiter.hit('ip')).toBe(false)

    advance(20 * 60 * 1000) // t=60m: the t=0 attempt has left the window
    expect(limiter.hit('ip')).toBe(true)
    expect(limiter.hit('ip')).toBe(false)

    advance(20 * 60 * 1000) // t=80m: the t=20m attempt has left
    expect(limiter.hit('ip')).toBe(true)
  })

  it('tracks IPs independently', () => {
    const { limiter } = limiterAt()
    for (let i = 0; i < 3; i++) limiter.hit('a')
    expect(limiter.hit('a')).toBe(false)
    expect(limiter.hit('b')).toBe(true)
    expect(limiter.hit('b')).toBe(true)
    expect(limiter.hit('b')).toBe(true)
    expect(limiter.hit('b')).toBe(false)
  })

  it('forgets a key once its window has emptied (nothing kept longer than needed)', () => {
    const { limiter, advance } = limiterAt()
    limiter.hit('a')
    expect(limiter.size()).toBe(1)
    advance(HOUR)
    limiter.hit('b') // any hit sweeps expired keys
    expect(limiter.size()).toBe(1)
  })
})

describe('clientIp', () => {
  it('takes the first X-Forwarded-For entry (the client, as set by the proxy)', () => {
    const h = new Headers({ 'x-forwarded-for': '203.0.113.7, 10.0.0.1' })
    expect(clientIp(h)).toBe('203.0.113.7')
  })

  it('falls back to X-Real-IP', () => {
    expect(clientIp(new Headers({ 'x-real-ip': '198.51.100.2' }))).toBe('198.51.100.2')
  })

  it('falls back to a shared bucket when the IP is unknown', () => {
    expect(clientIp(new Headers())).toBe('unknown')
  })
})
