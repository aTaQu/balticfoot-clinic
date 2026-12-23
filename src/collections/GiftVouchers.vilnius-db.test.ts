import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { getPayload, type Payload } from 'payload'
import configPromise from '@payload-config'
import { markGiftVoucherPaid, redeemGiftVoucher } from '../lib/giftVouchers'
import { storedDay, vilniusDay } from '../lib/giftVoucherRules'
import { vilniusSeed } from '../lib/seeds/vilnius'

/**
 * Gift voucher register (Dovanų kuponai) — spec #61, ticket G1 (#62).
 *
 * Runs as the Vilnius clinic against its own database (`npm run test:vilnius`).
 * Staff act through Payload's access-controlled API, so what the admin can and
 * cannot do is asserted with `overrideAccess: false` and a real user.
 */

// `gift-vouchers` is absent from the Šiauliai-generated CollectionSlug type.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const VOUCHERS = 'gift-vouchers' as any
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>

const VALID_UNTIL = '2097-06-30'

let payload: Payload
let staff: Row

/** Empties the register. The collection refuses deletes, so this goes to the adapter. */
const clear = () => payload.db.deleteMany({ collection: VOUCHERS, where: {} })

const setSettings = (giftVouchers: Row) =>
  payload.updateGlobal({ slug: 'clinic-settings', data: { giftVouchers } as Row })

/** What a staff member does in the admin's create form. */
const sell = (data: Row = {}): Promise<Row> =>
  payload.create({
    collection: VOUCHERS,
    overrideAccess: false,
    user: staff,
    data: { amount: 60, recipientName: 'Rūta Žukauskienė', paymentMethod: 'cash', orderedAt: storedDay('2096-05-04'), ...data },
  }) as Promise<Row>

const edit = (id: number, data: Row): Promise<Row> =>
  payload.update({ collection: VOUCHERS, id, overrideAccess: false, user: staff, data }) as Promise<Row>

const read = (id: number): Promise<Row> =>
  payload.findByID({ collection: VOUCHERS, id, depth: 0 }) as Promise<Row>

/** An unpaid online order, as the order module will create it. */
const order = (data: Row = {}): Promise<Row> =>
  payload.create({
    collection: VOUCHERS,
    data: { source: 'online', amount: 60, buyerName: 'Ieva', buyerEmail: 'ieva@example.lt', recipientName: 'Rūta Žukauskienė', orderedAt: storedDay('2096-05-04'), ...data },
  }) as Promise<Row>

beforeAll(async () => {
  payload = await getPayload({ config: configPromise })
  staff = (await payload.find({ collection: 'users', limit: 1 })).docs[0]
})

beforeEach(async () => {
  await clear()
  await setSettings({ validUntil: storedDay(VALID_UNTIL) })
})

afterAll(clear)

describe('selling a coupon in the admin', () => {
  it('is valid at once, dated from the settings, and records who took the payment', async () => {
    const v = await sell()
    expect(v).toMatchObject({ number: 'PD-2096-001', status: 'active', source: 'staff', amount: 60, paymentMethod: 'cash' })
    expect(vilniusDay(v.validUntil)).toBe(VALID_UNTIL)
    expect(vilniusDay(v.paidAt)).toBe('2096-05-04')
    expect((await read(v.id)).paidBy).toBe(staff.id)
  })

  it('needs an amount in whole euros, a recipient and a payment method', async () => {
    await expect(sell({ amount: undefined })).rejects.toThrow()
    await expect(sell({ amount: 40.5 })).rejects.toThrow()
    await expect(sell({ amount: 0 })).rejects.toThrow()
    await expect(sell({ recipientName: '  ' })).rejects.toThrow()
    await expect(sell({ paymentMethod: null })).rejects.toThrow()
  })

  it('needs a valid-until date from the form or the settings', async () => {
    await setSettings({ validUntil: null })
    await expect(sell()).rejects.toThrow()
    expect(vilniusDay((await sell({ validUntil: storedDay('2097-01-31') })).validUntil)).toBe('2097-01-31')
  })

  it('ignores a status or origin sent by the browser', async () => {
    const v = await sell({ status: 'redeemed', source: 'online', redeemedAt: new Date().toISOString() })
    expect(v).toMatchObject({ status: 'active', source: 'staff' })
    expect(v.redeemedAt ?? null).toBeNull()
  })
})

describe('numbers', () => {
  it('continue from a coupon entered with its original number', async () => {
    const existing = await sell({ number: ' pd-2096-007 ', validUntil: storedDay('2097-01-31') })
    expect(existing.number).toBe('PD-2096-007')
    expect(vilniusDay(existing.validUntil)).toBe('2097-01-31')
    expect((await sell()).number).toBe('PD-2096-008')
  })

  it('follow the year of the sale', async () => {
    await sell()
    expect((await sell({ orderedAt: storedDay('2097-01-02') })).number).toBe('PD-2097-001')
  })

  it('are shared by staff sales and online orders', async () => {
    await sell()
    expect((await order()).number).toBe('PD-2096-002')
  })

  it('refuse a malformed or already used number', async () => {
    await expect(sell({ number: 'KUPONAS-5' })).rejects.toThrow()
    await sell({ number: 'PD-2096-003' })
    await expect(sell({ number: 'PD-2096-003' })).rejects.toThrow()
  })

  it('never clash when coupons are created at the same moment', async () => {
    const created = await Promise.all(Array.from({ length: 6 }, () => sell()))
    expect(created.map((v) => v.number).sort()).toEqual(
      [1, 2, 3, 4, 5, 6].map((n) => `PD-2096-00${n}`),
    )
  })
})

describe('changing a coupon in the admin', () => {
  it('allows the amount and recipient to be fixed while the order is unpaid', async () => {
    const v = await order()
    expect(v.status).toBe('awaiting_payment')
    await edit(v.id, { amount: 85, recipientName: 'Rūta Kazlauskienė' })
    expect(await read(v.id)).toMatchObject({ amount: 85, recipientName: 'Rūta Kazlauskienė' })
  })

  it('does not allow the recipient to be emptied while the order is unpaid', async () => {
    const v = await order()
    await expect(edit(v.id, { recipientName: '' })).rejects.toThrow()
  })

  it('allows a mistake in a coupon staff entered to be fixed until it is used', async () => {
    const v = await sell()
    await edit(v.id, { amount: 85, recipientName: 'Rūta Kazlauskienė' })
    expect(await read(v.id)).toMatchObject({ status: 'active', amount: 85, recipientName: 'Rūta Kazlauskienė' })
    await expect(edit(v.id, { recipientName: '' })).rejects.toThrow()

    await redeemGiftVoucher(payload, v.id, staff.id)
    await edit(v.id, { amount: 500, recipientName: 'Kita Gavėja' }).catch(() => undefined)
    expect(await read(v.id)).toMatchObject({ amount: 85, recipientName: 'Rūta Kazlauskienė' })
  })

  it('keeps the amount of a paid online order, but lets the recipient be fixed', async () => {
    const v = await order({ buyerEmail: null })
    await markGiftVoucherPaid(payload, v.id, staff.id)
    await edit(v.id, { amount: 500, recipientName: 'Rūta Kazlauskienė' })
    expect(await read(v.id)).toMatchObject({ status: 'active', amount: 60, recipientName: 'Rūta Kazlauskienė' })
  })

  it('allows the buyer to be fixed until the coupon is closed', async () => {
    const v = await sell()
    await edit(v.id, { buyerName: 'Ieva', buyerEmail: 'ieva@example.lt' })
    expect(await read(v.id)).toMatchObject({ buyerName: 'Ieva', buyerEmail: 'ieva@example.lt' })

    await redeemGiftVoucher(payload, v.id, staff.id)
    await edit(v.id, { buyerName: 'Kita', buyerEmail: 'kita@example.lt' }).catch(() => undefined)
    expect(await read(v.id)).toMatchObject({ buyerName: 'Ieva', buyerEmail: 'ieva@example.lt' })
  })

  it('never allows the status, number, dates or who-did-what to be edited', async () => {
    const v = await order()
    const before = await read(v.id)
    await edit(v.id, {
      status: 'active', number: 'PD-2096-099', validUntil: storedDay('2099-01-01'), source: 'staff',
      paidAt: new Date().toISOString(), paidBy: staff.id, redeemedAt: new Date().toISOString(),
    }).catch(() => undefined)
    const after = await read(v.id)
    for (const f of ['status', 'number', 'validUntil', 'source', 'paidAt', 'paidBy', 'redeemedAt']) {
      expect(after[f] ?? null, f).toEqual(before[f] ?? null)
    }
  })

  it('never allows deleting', async () => {
    const v = await sell()
    await expect(
      payload.delete({ collection: VOUCHERS, id: v.id, overrideAccess: false, user: staff }),
    ).rejects.toThrow()
  })

  it('is closed to visitors', async () => {
    await sell()
    await expect(payload.find({ collection: VOUCHERS, overrideAccess: false })).rejects.toThrow()
    await expect(
      payload.create({ collection: VOUCHERS, overrideAccess: false, data: { amount: 60, recipientName: 'X' } }),
    ).rejects.toThrow()
  })
})

describe('using a coupon (Panaudoti)', () => {
  it('marks it used once, with who and when', async () => {
    const v = await sell()
    expect(await redeemGiftVoucher(payload, v.id, staff.id)).toMatchObject({ voucher: { id: v.id, status: 'redeemed' } })
    const used = await read(v.id)
    expect(used).toMatchObject({ status: 'redeemed', redeemedBy: staff.id })
    expect(used.redeemedAt).toBeTruthy()

    expect(await redeemGiftVoucher(payload, v.id, staff.id)).toMatchObject({ status: 409, error: expect.stringMatching(/jau panaudotas/i) })
    expect((await read(v.id)).redeemedAt).toBe(used.redeemedAt)
  })

  it('refuses an unpaid, an out-of-date and an unknown coupon', async () => {
    const unpaid = await order()
    expect(await redeemGiftVoucher(payload, unpaid.id, staff.id)).toMatchObject({ status: 409 })
    expect((await read(unpaid.id)).status).toBe('awaiting_payment')

    const old = await sell({ validUntil: storedDay('2020-01-31') })
    expect(await redeemGiftVoucher(payload, old.id, staff.id)).toMatchObject({ status: 409, error: expect.stringMatching(/nebegalioja/i) })

    expect(await redeemGiftVoucher(payload, 99999999, staff.id)).toMatchObject({ status: 404 })
  })
})

describe('settings', () => {
  it('refuses a mistyped IBAN and stores a valid one without spaces', async () => {
    await expect(setSettings({ iban: 'LT12 1000 0111 0100 1001' })).rejects.toThrow()
    await setSettings({ iban: 'lt12 1000 0111 0100 1000' })
    const s = (await payload.findGlobal({ slug: 'clinic-settings' })) as Row
    expect(s.giftVouchers.iban).toBe('LT121000011101001000')
  })

  it('refuses an amount on offer outside 20–500 whole euros', async () => {
    for (const amount of [19, 501, 40.5]) {
      await expect(setSettings({ amounts: [{ amount }] }), String(amount)).rejects.toThrow()
    }
  })

  it('changing the date leaves coupons already sold alone', async () => {
    const v = await sell()
    await setSettings({ validUntil: storedDay('2098-12-31') })
    expect(vilniusDay((await read(v.id)).validUntil)).toBe(VALID_UNTIL)
  })

  it('the seed fills the amounts and alert list only while empty, and nothing else', async () => {
    await setSettings({ amounts: [], alertEmails: [], payee: 'Test Payee', iban: null, sellerIdentity: null, validUntil: null })
    await vilniusSeed(payload)
    let g = ((await payload.findGlobal({ slug: 'clinic-settings' })) as Row).giftVouchers
    expect(g.amounts.map((a: Row) => a.amount)).toEqual([40, 60, 85])
    expect(g.alertEmails.map((a: Row) => a.email)).toEqual(['info@balticfoot.lt'])
    expect(g).toMatchObject({ payee: 'Test Payee' })
    for (const f of ['iban', 'sellerIdentity', 'validUntil']) expect(g[f] ?? null, f).toBeNull()

    await setSettings({ amounts: [{ amount: 50 }], alertEmails: [{ email: 'kita@example.lt' }] })
    await vilniusSeed(payload)
    g = ((await payload.findGlobal({ slug: 'clinic-settings' })) as Row).giftVouchers
    expect(g.amounts.map((a: Row) => a.amount)).toEqual([50])
    expect(g.alertEmails.map((a: Row) => a.email)).toEqual(['kita@example.lt'])
  })
})

describe('clinic settings', () => {
  it('the bank account buyers pay into belongs to the admin, not to a content editor', async () => {
    const save = (role: string, iban: string) =>
      payload.updateGlobal({
        slug: 'clinic-settings',
        data: { giftVouchers: { iban } } as Row,
        overrideAccess: false,
        user: { ...staff, role },
      }) as Promise<Row>
    const stored = async () => ((await payload.findGlobal({ slug: 'clinic-settings' })) as Row).giftVouchers.iban

    const original = await stored()
    try {
      await save('admin', 'LT121000011101001000')
      expect(await stored()).toBe('LT121000011101001000')
      const seen = await save('staff', '')
      expect(await stored()).toBe('LT121000011101001000')
      expect(seen.giftVouchers?.iban).toBeUndefined()
    } finally {
      await payload.updateGlobal({ slug: 'clinic-settings', data: { giftVouchers: { iban: original } } as Row })
    }
  })
})
