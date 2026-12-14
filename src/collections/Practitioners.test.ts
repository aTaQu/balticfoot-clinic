import { describe, it, expect, beforeAll } from 'vitest'
import { getPayload, type Payload } from 'payload'
import configPromise from '@payload-config'
import { profiles } from '../lib/profile'

/**
 * Registration guard for the default (siauliai) profile. These tests run with no
 * CLINIC_PROFILE → siauliai, so the booted config IS the live Šiauliai config.
 *
 * Since reviews (map #37 / #39), `practitioners` is registered on Šiauliai too
 * (gate: `multiPractitioner || reviews`) so a review has a Specialistas to point
 * at. The booking-only parts stay gated on `multiPractitioner`: `bookings` has
 * no `practitioner` field and `excludedServices` is hidden in the admin.
 */

let payload: Payload

beforeAll(async () => {
  payload = await getPayload({ config: configPromise })
})

function fieldByName(slug: string, name: string) {
  const collection = payload.config.collections.find((c) => c.slug === slug)
  expect(collection).toBeDefined()
  return collection!.fields.find((f) => 'name' in f && f.name === name)
}

describe('practitioners registration — Šiauliai (reviews on, multiPractitioner off)', () => {
  it('runs this suite under the siauliai profile', () => {
    expect(profiles.siauliai.multiPractitioner).toBe(false)
    expect(profiles.siauliai.reviews).toBe(true)
  })

  it('registers the practitioners collection, labelled Specialistai', () => {
    // `practitioners` is absent from the generated CollectionSlug until types
    // are regenerated, hence the string comparison.
    const practitioners = payload.config.collections.find((c) => (c.slug as string) === 'practitioners')
    expect(practitioners).toBeDefined()
    expect(practitioners!.labels).toMatchObject({ singular: 'Specialistas', plural: 'Specialistai' })
  })

  it('adds no practitioner field to bookings (bookings stay single-resource)', () => {
    expect(fieldByName('bookings', 'practitioner')).toBeUndefined()
  })

  it('hides excludedServices in the admin (booking-only field)', () => {
    const field = fieldByName('practitioners', 'excludedServices')
    expect(field).toBeDefined()
    const admin = (field as { admin?: { hidden?: boolean } }).admin
    expect(admin?.hidden).toBe(true)
  })

  it('gives active a description that does not mention booking', () => {
    const field = fieldByName('practitioners', 'active')
    const description = (field as { admin?: { description?: unknown } }).admin?.description
    expect(typeof description).toBe('string')
    expect(description as string).not.toMatch(/rezerv/i)
  })
})

describe('practitioners registration — Vilnius gate', () => {
  it('vilnius enables multiPractitioner (which also registers bookings.practitioner)', () => {
    // Booting a second config under a different env in-process is not possible,
    // so the Vilnius side is asserted on the flags; the gate itself is unit-tested
    // via `registersPractitioners` in profile.test.ts.
    expect(profiles.vilnius.multiPractitioner).toBe(true)
  })
})
