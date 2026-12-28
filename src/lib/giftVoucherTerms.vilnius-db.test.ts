import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { getPayload, type Payload } from 'payload'
import configPromise from '@payload-config'
import { loadGiftVoucherTerms } from './giftVoucherTerms'
import { storedDay } from './giftVoucherRules'

/** When the terms are up, and that they read the live settings — ticket G2 (#63). */

let payload: Payload
const set = (giftVouchers: Record<string, unknown>) =>
  payload.updateGlobal({ slug: 'clinic-settings', data: { giftVouchers } as never })

beforeAll(async () => {
  payload = await getPayload({ config: configPromise })
})
afterAll(() => set({ sellerIdentity: null, validUntil: null }))

describe('loading the gift voucher terms (Vilnius)', () => {
  it('finds none until the seller details are filled in', async () => {
    await set({ sellerIdentity: null, validUntil: storedDay('2097-06-30') })
    expect(await loadGiftVoucherTerms(payload)).toBeNull()
    await set({ sellerIdentity: '   ' })
    expect(await loadGiftVoucherTerms(payload)).toBeNull()
  })

  it('fills them from the settings', async () => {
    await set({ sellerIdentity: 'Vardenė Pavardenė, pažyma Nr. 000000', validUntil: storedDay('2097-06-30') })
    const { phone, email, address } = await payload.findGlobal({ slug: 'clinic-settings' })
    const text = JSON.stringify(await loadGiftVoucherTerms(payload))
    for (const value of ['Vardenė Pavardenė, pažyma Nr. 000000', '2097 m. birželio 30 d.', phone, email, address]) {
      expect(text).toContain(value)
    }
  })

  it('keeps them up after sales stop, for coupons already sold', async () => {
    for (const validUntil of [storedDay('2020-01-31'), null]) {
      await set({ sellerIdentity: 'Vardenė Pavardenė', validUntil })
      expect(await loadGiftVoucherTerms(payload)).not.toBeNull()
    }
  })
})
