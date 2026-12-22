import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { getPayload, type Payload } from 'payload'
import configPromise from '@payload-config'
import { loadGiftVoucherOffer, placeGiftVoucherOrder } from './giftVoucherOrder'
import { addDays, storedDay, vilniusDay } from './giftVoucherRules'
import * as emailMod from './notifications/email'

/** Ordering a gift voucher on the site — spec #61, ticket G3 (#64). */

// `gift-vouchers` is absent from the Šiauliai-generated CollectionSlug type.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const VOUCHERS = 'gift-vouchers' as any
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>

const OPEN = {
  payee: 'Vardenė Pavardenė',
  iban: 'LT121000011101001000', // published example, never a real account
  sellerIdentity: 'Vardenė Pavardenė, pažyma Nr. 000000',
  validUntil: storedDay('2097-06-30'),
  amounts: [{ amount: 40 }, { amount: 60 }],
  alertEmails: [{ email: 'kuponai@example.lt' }, { email: 'antras@example.lt' }],
}
const INPUT = {
  amount: 60,
  buyerName: 'Ieva',
  buyerEmail: 'Ieva@Example.lt',
  recipientName: 'Rūta Žukauskienė',
  acceptTerms: true,
}

let payload: Payload
let before: Row
const clear = () => payload.db.deleteMany({ collection: VOUCHERS, where: {} })
const setSettings = (giftVouchers: Row) =>
  payload.updateGlobal({ slug: 'clinic-settings', data: { giftVouchers } as Row })
const stored = async () => (await payload.find({ collection: VOUCHERS, depth: 0 })).docs as Row[]

beforeAll(async () => {
  payload = await getPayload({ config: configPromise })
  before = ((await payload.findGlobal({ slug: 'clinic-settings' })) as Row).giftVouchers
})
beforeEach(async () => {
  await clear()
  await setSettings(OPEN)
  vi.spyOn(emailMod, 'sendEmail').mockResolvedValue(true)
})
afterEach(() => vi.restoreAllMocks())
afterAll(async () => {
  await clear()
  await setSettings(before)
})

const sent = (template: string) =>
  vi.mocked(emailMod.sendEmail).mock.calls.filter(([t]) => t === template) as unknown as [string, string, Row][]

describe('what is on offer', () => {
  it('comes from the settings, without the bank details', async () => {
    const offer = await loadGiftVoucherOffer(payload)
    expect(offer).toMatchObject({ amounts: [40, 60], covers: expect.stringContaining('Lilijos Piruškos') })
    expect(vilniusDay(offer!.validUntil)).toBe('2097-06-30')
    expect(JSON.stringify(offer)).not.toContain(OPEN.iban)
  })

  it('is nothing while a detail is missing or the date is too close', async () => {
    for (const change of [{ payee: null }, { iban: null }, { sellerIdentity: null }, { validUntil: null },
      { validUntil: storedDay(addDays(vilniusDay(new Date()), 29)) }]) {
      await setSettings({ ...OPEN, ...change })
      expect(await loadGiftVoucherOffer(payload), JSON.stringify(change)).toBeNull()
    }
  })
})

describe('ordering', () => {
  it('stores an unpaid order with its number and dates', async () => {
    const result = await placeGiftVoucherOrder(payload, INPUT)
    const today = vilniusDay(new Date())
    const [v] = await stored()
    expect(v).toMatchObject({
      status: 'awaiting_payment', source: 'online', paymentMethod: 'transfer', amount: 60,
      buyerName: 'Ieva', buyerEmail: 'ieva@example.lt', recipientName: 'Rūta Žukauskienė',
      number: `PD-${today.slice(0, 4)}-001`,
    })
    expect(v.paidAt ?? null).toBeNull()
    expect(vilniusDay(v.paymentDueAt)).toBe(addDays(today, 7))
    expect(vilniusDay(v.validUntil)).toBe('2097-06-30')
    expect(result).toEqual({
      order: {
        number: v.number, amount: 60, buyerEmail: 'ieva@example.lt', recipientName: 'Rūta Žukauskienė',
        payee: OPEN.payee, iban: OPEN.iban, reference: `Dovanų kuponas ${v.number}`,
        paymentDueDate: addDays(today, 7),
      },
    })
  })

  it('allows several orders by one buyer', async () => {
    await placeGiftVoucherOrder(payload, INPUT)
    await placeGiftVoucherOrder(payload, { ...INPUT, amount: 75, recipientName: 'Ona Onaitė' })
    expect((await stored()).map((v) => v.number).sort()).toEqual([
      expect.stringMatching(/-001$/), expect.stringMatching(/-002$/),
    ])
  })

  it('emails the buyer how to pay, with the full terms', async () => {
    await placeGiftVoucherOrder(payload, INPUT)
    const [v] = await stored()
    const calls = sent('gift-voucher-order')
    expect(calls).toHaveLength(1)
    const [, to, data] = calls[0]
    expect(to).toBe('ieva@example.lt')
    expect(data).toMatchObject({
      number: v.number, amount: 60, payee: OPEN.payee, iban: OPEN.iban,
      reference: `Dovanų kuponas ${v.number}`,
      paymentDueDate: addDays(vilniusDay(new Date()), 7),
      withdrawalDate: addDays(vilniusDay(new Date()), 14),
    })
    const headings = data.terms.map((s: Row) => s.heading)
    expect(headings).toContain('Teisė atsisakyti sutarties')
    expect(headings).toContain('Pavyzdinė sutarties atsisakymo forma')
  })

  it('alerts the gift voucher list, not the booking list', async () => {
    await placeGiftVoucherOrder(payload, INPUT)
    const [v] = await stored()
    const calls = sent('gift-voucher-order-alert')
    expect(calls.map(([, to]) => to)).toEqual(['kuponai@example.lt', 'antras@example.lt'])
    expect(calls[0][2]).toMatchObject({
      number: v.number, amount: 60, buyerName: 'Ieva', buyerEmail: 'ieva@example.lt',
      recipientName: 'Rūta Žukauskienė',
      adminUrl: expect.stringMatching(new RegExp(`/admin/collections/gift-vouchers/${v.id}$`)),
    })
  })

  const nothingHappened = async () => {
    expect(await stored()).toHaveLength(0)
    expect(emailMod.sendEmail).not.toHaveBeenCalled()
  }

  it('refuses a wrong field, saying which', async () => {
    expect(await placeGiftVoucherOrder(payload, { ...INPUT, amount: 501, acceptTerms: false })).toMatchObject({
      status: 400,
      fieldErrors: { amount: expect.any(String), acceptTerms: expect.any(String) },
    })
    await nothingHappened()
  })

  it('refuses every order once sales are closed', async () => {
    await setSettings({ ...OPEN, iban: null })
    expect(await placeGiftVoucherOrder(payload, INPUT)).toMatchObject({ status: 404 })
    await nothingHappened()
  })

  it('drops a bot that filled the hidden field', async () => {
    expect(await placeGiftVoucherOrder(payload, { ...INPUT, honeypot: 'x' })).toEqual({ order: null })
    await nothingHappened()
  })
})
