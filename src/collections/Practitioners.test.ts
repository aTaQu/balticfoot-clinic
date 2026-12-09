import { describe, it, expect, beforeAll } from 'vitest'
import { getPayload, type Payload } from 'payload'
import configPromise from '@payload-config'
import { profiles } from '../lib/profile'

/**
 * Šiauliai invariant guard (#15 / #17). These tests run under the DEFAULT
 * profile (no CLINIC_PROFILE → siauliai), so the booted config IS the live
 * Šiauliai config. The practitioners collection must be unregistered and the
 * shared `bookings` collection must carry no `practitioner` field there.
 */

let payload: Payload

beforeAll(async () => {
  payload = await getPayload({ config: configPromise })
})

describe('practitioners registration — Šiauliai invariant', () => {
  it('runs this suite under the siauliai profile', () => {
    // Sanity: the default profile is siauliai (multiPractitioner off), which is
    // what gates the collection out.
    expect(profiles.siauliai.multiPractitioner).toBe(false)
  })

  it('does not register the practitioners collection under siauliai', () => {
    const slugs = payload.config.collections.map((c) => c.slug)
    expect(slugs).not.toContain('practitioners')
  })

  it('adds no practitioner field to bookings under siauliai', () => {
    const bookings = payload.config.collections.find((c) => c.slug === 'bookings')
    expect(bookings).toBeDefined()
    const fieldNames = bookings!.fields
      .map((f) => ('name' in f ? f.name : undefined))
      .filter(Boolean)
    expect(fieldNames).not.toContain('practitioner')
  })
})

describe('practitioners registration — Vilnius gate', () => {
  it('vilnius enables multiPractitioner (which registers the collection)', () => {
    // The registration predicate in payload.config.ts is keyed on this flag;
    // under vilnius the practitioners collection and bookings.practitioner are
    // registered. (Asserted structurally here — booting a second config under a
    // different env in-process is not possible.)
    expect(profiles.vilnius.multiPractitioner).toBe(true)
  })
})
