import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { getPayload, type Payload } from 'payload'
import configPromise from '@payload-config'
import { addDays, storedDay, vilniusDay } from './giftVoucherRules'
import { markGiftVoucherPaid, redeemGiftVoucher } from './giftVouchers'
import {
  confirmWithdrawal,
  markGiftVoucherRefunded,
  previewWithdrawal,
  withdrawForBuyer,
} from './giftVoucherWithdrawal'
import * as emailMod from './notifications/email'

/** Withdrawing from a purchase, and the refund — spec #61, ticket G5 (#66). */

// `gift-vouchers` is absent from the Šiauliai-generated CollectionSlug type.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const VOUCHERS = 'gift-vouchers' as any
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>

let payload: Payload
let staff: Row
let before: Row

const clear = () => payload.db.deleteMany({ collection: VOUCHERS, where: {} })
const setSettings = (giftVouchers: Row) =>
  payload.updateGlobal({ slug: 'clinic-settings', data: { giftVouchers } as Row })
const read = (id: number): Promise<Row> => payload.findByID({ collection: VOUCHERS, id, depth: 0 }) as Promise<Row>
/** A coupon in the given state; an online order unless `data` says otherwise. */
async function voucher(status = 'awaiting_payment', data: Row = {}): Promise<Row> {
  const v = (await payload.create({
    collection: VOUCHERS,
    data: { source: 'online', amount: 60, buyerName: 'Ieva', buyerEmail: 'ieva@example.lt', recipientName: 'Rūta Žukauskienė', ...data },
  })) as Row
  await payload.update({ collection: VOUCHERS, id: v.id, data: { status } as Row })
  vi.mocked(emailMod.sendEmail).mockClear()
  return read(v.id)
}
const request = (v: Row, over: Row = {}) => ({ name: 'Ieva Ievaitė', number: v.number, email: 'ieva@example.lt', ...over })
const sent = (template: string) =>
  vi.mocked(emailMod.sendEmail).mock.calls.filter(([t]) => t === template) as unknown as [string, string, Row][]
const today = () => vilniusDay(new Date())

beforeAll(async () => {
  payload = await getPayload({ config: configPromise })
  staff = (await payload.find({ collection: 'users', limit: 1 })).docs[0]
  before = ((await payload.findGlobal({ slug: 'clinic-settings' })) as Row).giftVouchers
})
beforeEach(async () => {
  vi.spyOn(emailMod, 'sendEmail').mockResolvedValue(true)
  await clear()
  await setSettings({
    sellerIdentity: 'Vardenė Pavardenė, pažyma Nr. 000000',
    validUntil: storedDay('2097-06-30'),
    alertEmails: [{ email: 'kuponai@example.lt' }],
  })
})
afterEach(() => vi.restoreAllMocks())
afterAll(async () => {
  await clear()
  await setSettings(before)
})

describe('checking the details', () => {
  it('shows what would be withdrawn, and changes nothing', async () => {
    const v = await voucher('active')
    expect(await previewWithdrawal(payload, request(v, { number: v.number.toLowerCase(), email: 'IEVA@example.lt' }))).toEqual({
      preview: { number: v.number, amount: 60, recipientName: 'Rūta Žukauskienė', refund: true },
    })
    expect((await read(v.id)).status).toBe('active')
    expect(emailMod.sendEmail).not.toHaveBeenCalled()
  })

  it('answers a wrong number and a wrong email alike', async () => {
    const v = await voucher('active')
    const wrongEmail = await previewWithdrawal(payload, request(v, { email: 'ruta@example.lt' }))
    const wrongNumber = await previewWithdrawal(payload, request(v, { number: 'PD-2026-999' }))
    expect(wrongEmail).toEqual(wrongNumber)
    expect(wrongEmail).toMatchObject({ status: 404 })
    expect(await confirmWithdrawal(payload, request(v, { email: 'ruta@example.lt' }))).toEqual(wrongEmail)
    expect((await read(v.id)).status).toBe('active')
  })

  it('never matches a coupon without an email', async () => {
    const v = await voucher('active', { buyerEmail: null })
    for (const email of ['', 'null', 'ieva@example.lt']) {
      expect(await confirmWithdrawal(payload, request(v, { email }))).toHaveProperty('error')
    }
    expect((await read(v.id)).status).toBe('active')
  })
})

describe('confirming', () => {
  it.each(['active', 'redeemed'])('from %s: the full amount is due back in 14 days', async (status) => {
    const v = await voucher(status)
    const due = addDays(today(), 14)
    const result = await confirmWithdrawal(payload, request(v))
    expect(result).toEqual({
      receipt: {
        number: v.number, amount: 60, name: 'Ieva Ievaitė', date: today(), time: expect.stringMatching(/^\d\d:\d\d$/),
        refundDueDate: due, email: 'sent',
      },
    })
    const after = await read(v.id)
    expect(after).toMatchObject({ status: 'withdrawn', withdrawalName: 'Ieva Ievaitė', withdrawalChannel: 'online' })
    expect(after.withdrawnBy ?? null).toBeNull()
    expect(vilniusDay(after.withdrawnAt)).toBe(today())
    expect(vilniusDay(after.refundDueAt)).toBe(due)

    const { receipt } = result as { receipt: Row }
    const [[, to, statement]] = sent('gift-voucher-withdrawal')
    expect(to).toBe('ieva@example.lt')
    expect(statement).toMatchObject({
      number: v.number, amount: 60, name: 'Ieva Ievaitė', date: receipt.date, time: receipt.time, refundDueDate: due,
    })
    const [[, alertTo, alert]] = sent('gift-voucher-withdrawal-alert')
    expect(alertTo).toBe('kuponai@example.lt')
    expect(alert).toMatchObject({
      number: v.number, amount: 60, refundDueDate: due,
      adminUrl: expect.stringMatching(new RegExp(`/admin/collections/gift-vouchers/${v.id}$`)),
    })
  })

  it('before paying: nothing is owed', async () => {
    const v = await voucher()
    expect(await confirmWithdrawal(payload, request(v))).toMatchObject({ receipt: { refundDueDate: null } })
    const after = await read(v.id)
    expect(after.status).toBe('withdrawn')
    expect(after.refundDueAt ?? null).toBeNull()
    expect(sent('gift-voucher-withdrawal')[0][2].refundDueDate).toBeNull()
    expect(sent('gift-voucher-withdrawal-alert')[0][2].refundDueDate).toBeNull()
  })

  it('is refused after day 14, and a second time', async () => {
    const late = await voucher('active', { orderedAt: storedDay(addDays(today(), -15)) })
    expect(await previewWithdrawal(payload, request(late))).toMatchObject({ status: 409 })
    expect(await confirmWithdrawal(payload, request(late))).toMatchObject({ status: 409 })
    expect((await read(late.id)).status).toBe('active')

    const v = await voucher('active')
    await confirmWithdrawal(payload, request(v))
    const first = await read(v.id)
    vi.mocked(emailMod.sendEmail).mockClear()
    expect(await confirmWithdrawal(payload, request(v, { name: 'Kita' }))).toMatchObject({ status: 409 })
    expect(await read(v.id)).toEqual(first)
    expect(emailMod.sendEmail).not.toHaveBeenCalled()
  })

  it('counts once when the same request arrives twice together', async () => {
    const v = await voucher('active')
    const results = await Promise.all([confirmWithdrawal(payload, request(v)), confirmWithdrawal(payload, request(v))])
    expect(results.filter((r) => 'receipt' in r)).toHaveLength(1)
    expect(sent('gift-voucher-withdrawal')).toHaveLength(1)
  })

  it('stands even if the email fails, and says so', async () => {
    const v = await voucher('active')
    vi.mocked(emailMod.sendEmail).mockResolvedValue(false)
    expect(await confirmWithdrawal(payload, request(v))).toMatchObject({ receipt: { email: 'failed' } })
    expect((await read(v.id)).status).toBe('withdrawn')
  })

  it('says which field is missing, and drops a bot', async () => {
    const v = await voucher('active')
    expect(await confirmWithdrawal(payload, request(v, { name: '' }))).toMatchObject({ status: 400, fieldErrors: { name: expect.any(String) } })
    expect(await confirmWithdrawal(payload, { ...request(v), honeypot: 'x' })).toEqual({ receipt: null })
    expect(await previewWithdrawal(payload, { ...request(v), honeypot: 'x' })).toEqual({ preview: null })
    expect((await read(v.id)).status).toBe('active')
  })
})

describe('through staff', () => {
  it('has the same effect, without a deadline, and records who', async () => {
    const v = await voucher('active', { orderedAt: storedDay(addDays(today(), -20)) })
    expect(await withdrawForBuyer(payload, v.id, staff.id)).toMatchObject({
      receipt: { number: v.number, refundDueDate: addDays(today(), 14), email: 'sent' },
    })
    expect(await read(v.id)).toMatchObject({
      status: 'withdrawn', withdrawalChannel: 'staff', withdrawnBy: staff.id, withdrawalName: 'Ieva',
    })
    expect(sent('gift-voucher-withdrawal')).toHaveLength(1)
    expect(sent('gift-voucher-withdrawal-alert')).toHaveLength(1)
  })

  it('works for a coupon sold at the clinic, with no address to write to', async () => {
    const v = await voucher('active', { source: 'staff', paymentMethod: 'cash', buyerEmail: null, buyerName: null })
    expect(await withdrawForBuyer(payload, v.id, staff.id)).toMatchObject({ receipt: { email: 'no_email' } })
    expect((await read(v.id)).status).toBe('withdrawn')
    expect(sent('gift-voucher-withdrawal')).toHaveLength(0)
  })

  it('is refused for a lapsed, expired or withdrawn coupon', async () => {
    for (const status of ['lapsed', 'expired', 'withdrawn']) {
      const v = await voucher(status)
      expect(await withdrawForBuyer(payload, v.id, staff.id), status).toMatchObject({ status: 409 })
    }
    expect(await withdrawForBuyer(payload, 99999999, staff.id)).toMatchObject({ status: 404 })
  })

  it('a withdrawn coupon can be neither paid nor used', async () => {
    const v = await voucher('active')
    await withdrawForBuyer(payload, v.id, staff.id)
    expect(await markGiftVoucherPaid(payload, v.id, staff.id)).toMatchObject({ status: 409 })
    expect(await redeemGiftVoucher(payload, v.id, staff.id)).toMatchObject({ status: 409 })
    expect((await read(v.id)).status).toBe('withdrawn')
  })
})

describe('the refund', () => {
  it('is marked done once, with who and when', async () => {
    const v = await voucher('active')
    await confirmWithdrawal(payload, request(v))
    expect(await markGiftVoucherRefunded(payload, v.id, staff.id)).toEqual({ voucher: { id: v.id, status: 'withdrawn' } })
    const after = await read(v.id)
    expect(after.refundedBy).toBe(staff.id)
    expect(vilniusDay(after.refundedAt)).toBe(today())
    expect(await markGiftVoucherRefunded(payload, v.id, staff.id)).toMatchObject({ status: 409 })
  })

  it('is refused when nothing is owed', async () => {
    const unpaid = await voucher()
    await confirmWithdrawal(payload, request(unpaid))
    const valid = await voucher('active')
    for (const { id } of [unpaid, valid]) {
      expect(await markGiftVoucherRefunded(payload, id, staff.id)).toMatchObject({ status: 409 })
      expect((await read(id)).refundedAt ?? null).toBeNull()
    }
    expect(await markGiftVoucherRefunded(payload, 99999999, staff.id)).toMatchObject({ status: 404 })
  })
})
