import { describe, it, expect, beforeAll } from 'vitest'
import { getPayload, type Payload } from 'payload'
import configPromise from '@payload-config'
import { profiles } from '../lib/profile'

/**
 * Šiauliai invariant for gift vouchers (#61): the default run boots the live
 * Šiauliai config, where the feature is off. The table and columns exist via the
 * shared migration chain but nothing shows them. Behaviour is covered by
 * GiftVouchers.vilnius-db.test.ts.
 */

let payload: Payload

beforeAll(async () => {
  payload = await getPayload({ config: configPromise })
})

describe('gift vouchers — Šiauliai', () => {
  it('is off for Šiauliai and on for Vilnius', () => {
    expect(profiles.siauliai.giftCards).toBe(false)
    expect(profiles.vilnius.giftCards).toEqual({ numberPrefix: 'PD' })
  })

  it('does not register the collection', () => {
    expect(payload.config.collections.map((c) => c.slug)).not.toContain('gift-vouchers')
  })

  it('hides the settings section', () => {
    const settings = payload.config.globals.find((g) => g.slug === 'clinic-settings')!
    const section = settings.fields.find((f) => 'name' in f && f.name === 'giftVouchers')
    expect(section?.admin).toMatchObject({ hidden: true })
  })
})
