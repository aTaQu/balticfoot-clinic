import { describe, it, expect, beforeAll } from 'vitest'
import { getPayload, type Payload } from 'payload'
import configPromise from '@payload-config'
import { profiles } from '../lib/profile'

/**
 * Šiauliai invariant guard for the two-mode availability engine (#16). These
 * tests run under the DEFAULT profile (no CLINIC_PROFILE → siauliai), so the
 * booted config IS the live Šiauliai config. The grafikas collections must be
 * unregistered and `availability-windows` must carry no `practitioner` field —
 * the shared DB columns exist via the migration but are inert (#15 invariant).
 */

let payload: Payload

beforeAll(async () => {
  payload = await getPayload({ config: configPromise })
})

describe('grafikas scheduling collections — Šiauliai invariant', () => {
  it('runs this suite under the siauliai profile (windows schedule mode)', () => {
    expect(profiles.siauliai.scheduleMode).toBe('windows')
  })

  it('does not register practitioner-schedules under siauliai', () => {
    const slugs = payload.config.collections.map((c) => c.slug)
    expect(slugs).not.toContain('practitioner-schedules')
  })

  it('does not register practitioner-time-off under siauliai', () => {
    const slugs = payload.config.collections.map((c) => c.slug)
    expect(slugs).not.toContain('practitioner-time-off')
  })

  it('adds no practitioner field to availability-windows under siauliai', () => {
    const aw = payload.config.collections.find((c) => c.slug === 'availability-windows')
    expect(aw).toBeDefined()
    const fieldNames = aw!.fields
      .map((f) => ('name' in f ? f.name : undefined))
      .filter(Boolean)
    expect(fieldNames).not.toContain('practitioner')
  })
})

describe('grafikas scheduling collections — Vilnius gate', () => {
  it('vilnius uses the grafikas schedule mode (which registers the collections)', () => {
    // The registration predicate in payload.config.ts keys the two collections
    // (and availability-windows.practitioner) on this flag; booting a second
    // config under a different env in-process is not possible, so this is
    // asserted structurally.
    expect(profiles.vilnius.scheduleMode).toBe('grafikas')
  })
})
