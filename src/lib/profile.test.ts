import { describe, it, expect } from 'vitest'
import { resolveProfile, profiles } from './profile'

// Pure unit test — no DB, no Payload boot. resolveProfile is env in → profile out.

describe('resolveProfile', () => {
  it('unset CLINIC_PROFILE resolves to siauliai (zero-touch default)', () => {
    expect(resolveProfile({})).toBe(profiles.siauliai)
  })

  it('empty CLINIC_PROFILE resolves to siauliai', () => {
    expect(resolveProfile({ CLINIC_PROFILE: '' })).toBe(profiles.siauliai)
  })

  it('CLINIC_PROFILE=siauliai resolves to the siauliai profile', () => {
    expect(resolveProfile({ CLINIC_PROFILE: 'siauliai' })).toBe(profiles.siauliai)
  })

  it('CLINIC_PROFILE=vilnius resolves to the vilnius profile', () => {
    expect(resolveProfile({ CLINIC_PROFILE: 'vilnius' })).toBe(profiles.vilnius)
  })

  it('an unrecognised CLINIC_PROFILE throws at boot (fail loud)', () => {
    expect(() => resolveProfile({ CLINIC_PROFILE: 'kaunas' })).toThrow(/Unrecognised CLINIC_PROFILE/)
  })

  it('does not resolve a prototype key like "constructor" to a profile', () => {
    // Guards against `raw in profiles` matching inherited Object.prototype keys.
    expect(() => resolveProfile({ CLINIC_PROFILE: 'constructor' })).toThrow(
      /Unrecognised CLINIC_PROFILE/,
    )
  })

  it('siauliai carries the live clinic flag set (windows, single-practitioner, no clients/sms)', () => {
    expect(profiles.siauliai).toMatchObject({
      key: 'siauliai',
      scheduleMode: 'windows',
      multiPractitioner: false,
      clients: false,
      sms: false,
    })
    expect(typeof profiles.siauliai.seed).toBe('function')
    // Today's live Šiauliai canonical domain — NOT the "balticfoot.lt" brand
    // name. SITE_URL falls back to this when NEXT_PUBLIC_SITE_URL is unset, so it
    // must equal the live domain or the Šiauliai invariant breaks.
    expect(profiles.siauliai.site.siteUrl).toBe('https://www.podologija-siauliai.lt')
  })

  it('vilnius carries the second-clinic flag set (grafikas, team, clients; sms still off)', () => {
    expect(profiles.vilnius).toMatchObject({
      key: 'vilnius',
      scheduleMode: 'grafikas',
      multiPractitioner: true,
      clients: true,
      sms: false,
    })
    expect(typeof profiles.vilnius.seed).toBe('function')
    expect(profiles.vilnius.site.siteUrl).toBe('https://www.podologija-vilnius.lt')
  })

  it('the two profiles use distinct seed functions', () => {
    expect(profiles.siauliai.seed).not.toBe(profiles.vilnius.seed)
  })

  // SITE_URL (src/lib/constants.ts) falls back to the active profile's siteUrl
  // when NEXT_PUBLIC_SITE_URL is unset/empty. These assert that fallback value
  // per clinic — the Šiauliai invariant (today's live domain) and the Vilnius
  // deploy pointing at its own domain.
  describe('site.siteUrl (SITE_URL fallback per clinic)', () => {
    it('siauliai → today’s live canonical domain', () => {
      expect(resolveProfile({}).site.siteUrl).toBe('https://www.podologija-siauliai.lt')
    })

    it('vilnius → the Vilnius domain', () => {
      expect(resolveProfile({ CLINIC_PROFILE: 'vilnius' }).site.siteUrl).toBe(
        'https://www.podologija-vilnius.lt',
      )
    })
  })
})
