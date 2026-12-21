import { describe, it, expect, afterEach, vi } from 'vitest'

/**
 * SITE_URL (used for canonical <link> + any OG URL) is computed once at module
 * load from `process.env.NEXT_PUBLIC_SITE_URL || resolveProfile().site.siteUrl`.
 * Each case re-imports the module under a controlled env so the module-load
 * branch is exercised for real (not a reimplementation).
 *
 * Covers the T2 acceptance directions:
 *   - Šiauliai (nothing set) still yields today's live canonical URL (invariant).
 *   - Vilnius profile yields the Vilnius URL.
 *   - A build-time NEXT_PUBLIC_SITE_URL overrides the profile fallback.
 *   - The empty string the Docker ARG expands to when unpassed still falls back
 *     (the reason the constant uses `||`, not `??`).
 */

const SAVED = {
  pub: process.env.NEXT_PUBLIC_SITE_URL,
  profile: process.env.CLINIC_PROFILE,
}

function setEnv(pub: string | undefined, profile: string | undefined): void {
  if (pub === undefined) delete process.env.NEXT_PUBLIC_SITE_URL
  else process.env.NEXT_PUBLIC_SITE_URL = pub
  if (profile === undefined) delete process.env.CLINIC_PROFILE
  else process.env.CLINIC_PROFILE = profile
}

async function loadSiteUrl(): Promise<string> {
  vi.resetModules()
  const mod = await import('./constants')
  return mod.SITE_URL
}

afterEach(() => {
  setEnv(SAVED.pub, SAVED.profile)
  vi.resetModules()
})

describe('SITE_URL', () => {
  it('Šiauliai (no NEXT_PUBLIC_SITE_URL, no CLINIC_PROFILE) → today’s live domain', async () => {
    setEnv(undefined, undefined)
    expect(await loadSiteUrl()).toBe('https://www.podologija-siauliai.lt')
  })

  it('empty NEXT_PUBLIC_SITE_URL also falls back to the profile (the Docker ARG-unset case)', async () => {
    setEnv('', undefined)
    expect(await loadSiteUrl()).toBe('https://www.podologija-siauliai.lt')
  })

  it('Vilnius profile (no NEXT_PUBLIC_SITE_URL) → the Vilnius domain', async () => {
    setEnv(undefined, 'vilnius')
    expect(await loadSiteUrl()).toBe('https://www.podotorium.lt')
  })

  it('an explicit NEXT_PUBLIC_SITE_URL wins over the profile fallback', async () => {
    setEnv('https://staging.example.lt', 'vilnius')
    expect(await loadSiteUrl()).toBe('https://staging.example.lt')
  })

  it('trims whitespace and a trailing newline from NEXT_PUBLIC_SITE_URL', async () => {
    setEnv('https://www.podologija-siauliai.lt\n', undefined)
    expect(await loadSiteUrl()).toBe('https://www.podologija-siauliai.lt')
    setEnv('  https://www.podotorium.lt \r\n', 'vilnius')
    expect(await loadSiteUrl()).toBe('https://www.podotorium.lt')
  })

  it('a whitespace-only NEXT_PUBLIC_SITE_URL falls back to the profile', async () => {
    setEnv(' \n', undefined)
    expect(await loadSiteUrl()).toBe('https://www.podologija-siauliai.lt')
  })

  it('drops a trailing slash so paths never get a double slash', async () => {
    setEnv('https://www.podotorium.lt/', 'vilnius')
    expect(await loadSiteUrl()).toBe('https://www.podotorium.lt')
  })
})
