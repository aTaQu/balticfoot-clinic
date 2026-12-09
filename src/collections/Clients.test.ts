import { describe, it, expect, beforeAll } from 'vitest'
import { getPayload, type Payload } from 'payload'
import configPromise from '@payload-config'
import { profiles } from '../lib/profile'

/**
 * Šiauliai invariant guard (#19 / #24). These tests run under the DEFAULT
 * profile (no CLINIC_PROFILE → siauliai), so the booted config IS the live
 * Šiauliai config. The clients collection must be unregistered and the shared
 * `bookings` collection must carry no `client` field there.
 */

let payload: Payload

beforeAll(async () => {
  payload = await getPayload({ config: configPromise })
})

describe('clients registration — Šiauliai invariant', () => {
  it('runs this suite under the siauliai profile (clients flag off)', () => {
    expect(profiles.siauliai.clients).toBe(false)
  })

  it('does not register the clients collection under siauliai', () => {
    const slugs = payload.config.collections.map((c) => c.slug)
    expect(slugs).not.toContain('clients')
  })

  it('adds no client field to bookings under siauliai', () => {
    const bookings = payload.config.collections.find((c) => c.slug === 'bookings')
    expect(bookings).toBeDefined()
    const fieldNames = bookings!.fields
      .map((f) => ('name' in f ? f.name : undefined))
      .filter(Boolean)
    expect(fieldNames).not.toContain('client')
  })
})

describe('clients registration — Vilnius gate', () => {
  it('vilnius enables the clients flag (which registers the collection + bookings.client)', () => {
    // The registration predicate in payload.config.ts and the Bookings.client
    // field are keyed on this flag. Asserted structurally — a second config
    // under a different env cannot boot in-process (same constraint as #17).
    expect(profiles.vilnius.clients).toBe(true)
  })
})
