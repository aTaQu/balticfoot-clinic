import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { getPayload, type Payload } from 'payload'
import configPromise from '@payload-config'
import { extractText, getDocumentProxy } from 'unpdf'
import { giftVoucherPdf, markGiftVoucherPaid, redeemGiftVoucher, resendGiftVoucher } from './giftVouchers'
import { storedDay, vilniusDay } from './giftVoucherRules'

/** Issuing the coupon once it is paid — spec #61, ticket G4 (#65). */

// `gift-vouchers` is absent from the Šiauliai-generated CollectionSlug type.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const VOUCHERS = 'gift-vouchers' as any
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>

let payload: Payload
let staff: Row
let before: Row
let mails: Row[]
let mailStatus: number

const clear = () => payload.db.deleteMany({ collection: VOUCHERS, where: {} })
const setSettings = (giftVouchers: Row) =>
  payload.updateGlobal({ slug: 'clinic-settings', data: { giftVouchers } as Row })
const read = (id: number): Promise<Row> => payload.findByID({ collection: VOUCHERS, id, depth: 0 }) as Promise<Row>
const create = (data: Row): Promise<Row> => payload.create({ collection: VOUCHERS, data }) as Promise<Row>
/** An unpaid online order. */
const order = (data: Row = {}) =>
  create({ source: 'online', amount: 60, buyerName: 'Ieva', buyerEmail: 'ieva@example.lt', recipientName: 'Rūta Žukauskienė', ...data })
/** What a staff member does in the admin's create form. */
const sell = (data: Row = {}): Promise<Row> =>
  payload.create({
    collection: VOUCHERS, overrideAccess: false, user: staff,
    data: { amount: 60, recipientName: 'Rūta Žukauskienė', paymentMethod: 'cash', ...data },
  }) as Promise<Row>
const setStatus = (id: number, status: string) => payload.update({ collection: VOUCHERS, id, data: { status } as Row })

async function pdfText(bytes: Uint8Array): Promise<string> {
  // drizzle-kit, loaded by the dev schema push only, adds an enumerable
  // `Array.prototype.random`, which this PDF reader refuses to run with.
  if ('random' in Array.prototype) Object.defineProperty(Array.prototype, 'random', { enumerable: false })
  return (await extractText(await getDocumentProxy(new Uint8Array(bytes)), { mergePages: true })).text
}

beforeAll(async () => {
  payload = await getPayload({ config: configPromise })
  staff = (await payload.find({ collection: 'users', limit: 1 })).docs[0]
  before = ((await payload.findGlobal({ slug: 'clinic-settings' })) as Row).giftVouchers
})
beforeEach(async () => {
  await clear()
  await setSettings({ sellerIdentity: 'Vardenė Pavardenė, pažyma Nr. 000000', validUntil: storedDay('2097-06-30') })
  mails = []
  mailStatus = 201
  vi.stubGlobal('fetch', async (_url: string, init: { body: string }) => {
    mails.push(JSON.parse(init.body))
    return new Response('{}', { status: mailStatus })
  })
})
afterEach(() => vi.unstubAllGlobals())
afterAll(async () => {
  await clear()
  await setSettings(before)
})

describe('marking an order paid', () => {
  it.each(['awaiting_payment', 'lapsed'])('from %s: valid, recorded and sent', async (status) => {
    const v = await order()
    await setStatus(v.id, status)
    expect(await markGiftVoucherPaid(payload, v.id, staff.id)).toEqual({
      voucher: { id: v.id, status: 'active' }, coupon: 'sent',
    })
    const paid = await read(v.id)
    expect(paid).toMatchObject({ status: 'active', paidBy: staff.id })
    expect(vilniusDay(paid.paidAt)).toBe(vilniusDay(new Date()))
    expect(paid.couponSentAt).toBeTruthy()
    expect(mails).toHaveLength(1)
  })

  it('emails the buyer a PDF without their details or a withdrawal link on it', async () => {
    const v = await order()
    await markGiftVoucherPaid(payload, v.id, staff.id)
    const [mail] = mails
    expect(mail.to).toEqual([{ email: 'ieva@example.lt' }])
    expect(mail.subject).toBe(`Jūsų dovanų kuponas ${v.number}`)
    expect(mail.htmlContent).toContain(`/dovanu-kuponai/atsisakyti?numeris=${v.number}`)
    expect(mail.attachment).toHaveLength(1)
    expect(mail.attachment[0].name).toBe(`Dovanu-kuponas-${v.number}.pdf`)

    const text = await pdfText(Buffer.from(mail.attachment[0].content, 'base64'))
    for (const part of [v.number, 'Rūta Žukauskienė', '2097 m. birželio 30 d.', 'Lilijos Piruškos']) expect(text).toContain(part)
    expect(text).not.toMatch(/Ieva|ieva@|atsisak/i)
  })

  it('is refused once the coupon would be out of date, or in any other state', async () => {
    const old = await order({ validUntil: storedDay('2020-01-31') })
    expect(await markGiftVoucherPaid(payload, old.id, staff.id)).toMatchObject({ status: 409 })
    expect((await read(old.id)).status).toBe('awaiting_payment')

    for (const status of ['active', 'redeemed', 'expired', 'withdrawn']) {
      const v = await order()
      await setStatus(v.id, status)
      expect(await markGiftVoucherPaid(payload, v.id, staff.id), status).toMatchObject({ status: 409 })
      expect((await read(v.id)).status).toBe(status)
    }
    expect(await markGiftVoucherPaid(payload, 99999999, staff.id)).toMatchObject({ status: 404 })
    expect(mails).toHaveLength(0)
  })

  it('stays valid when the email fails, and says so; sending again then works', async () => {
    mailStatus = 500
    const v = await order()
    expect(await markGiftVoucherPaid(payload, v.id, staff.id)).toMatchObject({ voucher: { status: 'active' }, coupon: 'failed' })
    expect((await read(v.id)).couponSentAt ?? null).toBeNull()

    mailStatus = 201
    expect(await resendGiftVoucher(payload, v.id)).toMatchObject({ coupon: 'sent' })
    expect((await read(v.id)).couponSentAt).toBeTruthy()
  })
})

describe('sending again and downloading', () => {
  it('sends to the address now on the coupon', async () => {
    const v = await order()
    await markGiftVoucherPaid(payload, v.id, staff.id)
    await payload.update({ collection: VOUCHERS, id: v.id, data: { buyerEmail: 'nauja@example.lt' } as Row })
    await resendGiftVoucher(payload, v.id)
    expect(mails.map((m) => m.to[0].email)).toEqual(['ieva@example.lt', 'nauja@example.lt'])
  })

  it('without an address, only the download works', async () => {
    const v = await sell()
    expect(await resendGiftVoucher(payload, v.id)).toMatchObject({ status: 409, error: expect.stringMatching(/el\. pašt/i) })
    const result = await giftVoucherPdf(payload, v.id)
    if ('error' in result) throw new Error(result.error)
    expect(result.name).toBe(`Dovanu-kuponas-${v.number}.pdf`)
    expect(await pdfText(result.pdf)).toContain('Rūta Žukauskienė')
  })

  it('neither works for a coupon that can’t be used', async () => {
    const unpaid = await order()
    const used = await sell({ buyerEmail: 'ona@example.lt' })
    await redeemGiftVoucher(payload, used.id, staff.id)
    mails = []
    for (const { id } of [unpaid, used]) {
      expect(await resendGiftVoucher(payload, id)).toMatchObject({ status: 409 })
      expect(await giftVoucherPdf(payload, id)).toMatchObject({ status: 409 })
    }
    expect(mails).toHaveLength(0)
  })
})

describe('a coupon sold by staff', () => {
  it('is emailed at once when there is an address, without the online withdrawal link', async () => {
    const v = await sell({ buyerEmail: 'ona@example.lt' })
    expect(mails.map((m) => m.to[0].email)).toEqual(['ona@example.lt'])
    expect(mails[0].attachment).toHaveLength(1)
    expect(mails[0].htmlContent).not.toContain('atsisakyti')
    expect((await read(v.id)).couponSentAt).toBeTruthy()
  })

  it('is saved even if that email fails', async () => {
    mailStatus = 500
    const v = await sell({ buyerEmail: 'ona@example.lt' })
    expect(await read(v.id)).toMatchObject({ status: 'active' })
    expect((await read(v.id)).couponSentAt ?? null).toBeNull()
  })

  it('is not emailed without an address, or when it is already out of date', async () => {
    await sell()
    await sell({ buyerEmail: 'ona@example.lt', validUntil: storedDay('2020-01-31') })
    expect(mails).toHaveLength(0)
  })

  it('an online order is not emailed a coupon before it is paid', async () => {
    await order()
    expect(mails).toHaveLength(0)
  })
})
