import { describe, it, expect } from 'vitest'
import { resolveProfile, profiles, registersPractitioners, bookingClinicLabel } from './profile'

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

  it('siauliai carries the live clinic flag set (windows, single-practitioner, no clients/sms, reviews on)', () => {
    expect(profiles.siauliai).toMatchObject({
      key: 'siauliai',
      scheduleMode: 'windows',
      multiPractitioner: false,
      clients: false,
      sms: false,
      reviews: true,
    })
    expect(typeof profiles.siauliai.seed).toBe('function')
    // Today's live Šiauliai canonical domain — NOT the "balticfoot.lt" brand
    // name. SITE_URL falls back to this when NEXT_PUBLIC_SITE_URL is unset, so it
    // must equal the live domain or the Šiauliai invariant breaks.
    expect(profiles.siauliai.site.siteUrl).toBe('https://www.podologija-siauliai.lt')
  })

  it('vilnius carries the second-clinic flag set (grafikas, team, clients, sms; reviews off)', () => {
    expect(profiles.vilnius).toMatchObject({
      key: 'vilnius',
      scheduleMode: 'grafikas',
      multiPractitioner: true,
      clients: true,
      // Flipped on once the SMS phase landed (Brevo SMS). Šiauliai stays false.
      sms: true,
      // Reviews stay off until the clinic switches them on (a flag flip).
      reviews: false,
    })
    expect(typeof profiles.vilnius.seed).toBe('function')
    expect(profiles.vilnius.site.siteUrl).toBe('https://www.podotorium.lt')
  })

  // Reviews (map #37 / #39): a review points at a `practitioners` record, so the
  // collection is registered whenever reviews are on — not only when bookings
  // are per-practitioner.
  describe('registersPractitioners (multiPractitioner || reviews)', () => {
    const base = profiles.siauliai

    it('siauliai registers practitioners (reviews on, multiPractitioner off)', () => {
      expect(registersPractitioners(profiles.siauliai)).toBe(true)
    })

    it('vilnius registers practitioners (multiPractitioner on, reviews off)', () => {
      expect(registersPractitioners(profiles.vilnius)).toBe(true)
    })

    it('neither flag → not registered', () => {
      expect(registersPractitioners({ ...base, multiPractitioner: false, reviews: false })).toBe(false)
    })

    it('either flag alone → registered', () => {
      expect(registersPractitioners({ ...base, multiPractitioner: true, reviews: false })).toBe(true)
      expect(registersPractitioners({ ...base, multiPractitioner: false, reviews: true })).toBe(true)
    })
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
        'https://www.podotorium.lt',
      )
    })
  })

  // Site identity (map #14): the email sender (notifications/email.ts) and root
  // metadata (app/(app)/layout.tsx) now read from the profile. The siauliai
  // values MUST be byte-for-byte the previously hardcoded strings, or the
  // Šiauliai invariant breaks.
  describe('site identity (sender + root metadata)', () => {
    it('each clinic names itself in the privacy policy', () => {
      // Šiauliai's is verbatim what the page had hardcoded.
      expect(profiles.siauliai.site.dataController).toBe('Baltic Foot podologijos kabinetai, veikiantys')
      expect(profiles.vilnius.site.dataController).toBe('PODOTORIUM podologijos centras, veikiantis')
    })

    it('siauliai reproduces the previously hardcoded identity verbatim', () => {
      const { site } = profiles.siauliai
      // sender was { name: 'Baltic Foot', email: 'info@podologija-siauliai.lt' }
      expect(site.clinicName).toBe('Baltic Foot')
      expect(site.senderEmail).toBe('info@podologija-siauliai.lt')
      expect(site.metaTitle).toBe('Baltic Foot — Venetos Liaudanskienės podologijos kabinetai')
      expect(site.metaDescription).toBe(
        'Profesionali podologijos priežiūra Lietuvoje. Saugus aparatinis pedikiūras, įaugusio nago korekcija Titano Siūlu, probleminių pėdų procedūros. Registruokitės: +370 699 80980',
      )
    })

    it('booking wizard clinic line: wordmark for vilnius, default for siauliai', () => {
      expect(bookingClinicLabel(profiles.vilnius.site)).toBe('PODOTORIUM — pėdų sanatorija')
      expect(bookingClinicLabel(profiles.siauliai.site)).toBeUndefined()
    })

    it('siauliai keeps its map link, logo and footer tagline (no overrides set)', () => {
      const { site } = profiles.siauliai
      // Verbatim the link previously hardcoded in Contact.tsx.
      expect(site.mapUrl).toBe('https://share.google/1uisUCxxuErwNiKbh')
      // Unset → Navigation/Footer/layout render their original Šiauliai markup.
      expect(site.wordmark).toBeUndefined()
      expect(site.footerTagline).toBeUndefined()
      expect(site.metaKeywords).toBeUndefined()
    })

    it('vilnius sends and is titled as itself', () => {
      const { site } = profiles.vilnius
      expect(site.senderEmail).toBe('info@podotorium.lt')
      expect(site.metaTitle).toBe('Podologas Vilniuje | PODOTORIUM - pėdų sanatorija')
      expect(site.metaDescription).toContain('Vilniuje')
      expect(site.mapUrl).not.toBe(profiles.siauliai.site.mapUrl)
      // No Šiauliai leakage in the Vilnius identity.
      expect(site.senderEmail).not.toContain('siauliai')
      expect(site.metaTitle).not.toContain('Venetos')
    })
  })
})
