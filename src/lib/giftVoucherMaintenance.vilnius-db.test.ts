import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { getPayload, type Payload } from 'payload'
import configPromise from '@payload-config'
import { GET as retentionCron } from '@/app/(app)/api/cron/retention/route'
import { runGiftVoucherMaintenance } from './giftVoucherMaintenance'
import { storedDay } from './giftVoucherRules'

/** The daily clean-up — spec #61, ticket G6 (#67). */

// `gift-vouchers` is absent from the Šiauliai-generated CollectionSlug type.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const VOUCHERS = 'gift-vouchers' as any
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>

let payload: Payload
const clear = () => payload.db.deleteMany({ collection: VOUCHERS, where: {} })
const read = (id: number) =>
  payload.findByID({ collection: VOUCHERS, id, depth: 0, disableErrors: true }) as unknown as Promise<Row | null>
const NOTHING = { lapsed: 0, expired: 0, blanked: 0, deleted: 0 }
/** The first and last minute of a day in Vilnius (winter: UTC+2, summer: UTC+3). */
const run = (at: string) => runGiftVoucherMaintenance(payload, new Date(at))

async function voucher(status: string, data: Row = {}): Promise<number> {
  const { id } = await payload.create({
    collection: VOUCHERS,
    data: {
      source: 'online', amount: 60, buyerName: 'Ieva', buyerEmail: 'ieva@example.lt', recipientName: 'Rūta Žukauskienė',
      orderedAt: '2026-12-22T10:00:00.000Z', validUntil: storedDay('2027-06-30'),
    },
  })
  await payload.update({ collection: VOUCHERS, id, data: { status, ...data } as Row })
  return id as number
}

beforeAll(async () => {
  payload = await getPayload({ config: configPromise })
})
beforeEach(clear)
afterAll(clear)

describe('statuses', () => {
  it('an unpaid order lapses once its 14th day is over', async () => {
    const id = await voucher('awaiting_payment')
    expect(await run('2027-01-05T21:59:00Z')).toEqual(NOTHING)
    expect(await run('2027-01-05T22:00:00Z')).toEqual({ ...NOTHING, lapsed: 1 })
    expect((await read(id))!.status).toBe('lapsed')
  })

  it('a valid coupon expires once its last day is over', async () => {
    const id = await voucher('active')
    expect(await run('2027-06-30T20:59:00Z')).toEqual(NOTHING)
    expect(await run('2027-06-30T21:00:00Z')).toEqual({ ...NOTHING, expired: 1 })
    expect((await read(id))!.status).toBe('expired')
  })
})

describe('personal data', () => {
  const at = '2027-01-31T10:00:00.000Z'
  // Six months on, the day has to be over: 31 July (30 December for a coupon that ran to 30 June).
  it.each([
    ['redeemed', { redeemedAt: at }, '2027-07-31'],
    ['expired', {}, '2027-12-30'],
    ['lapsed', {}, '2027-07-05'],
    ['withdrawn', { withdrawnAt: at, withdrawalName: 'Ieva I.' }, '2027-07-31'],
    ['withdrawn', { withdrawnAt: '2027-01-20T10:00:00.000Z', refundDueAt: storedDay('2027-02-03'), refundedAt: at, withdrawalName: 'Ieva I.' }, '2027-07-31'],
  ])('of a %s coupon goes six months after it closed', async (status, data, lastDay) => {
    const id = await voucher(status, data)
    const next = new Date(`${lastDay}T12:00:00Z`)
    expect(await run(next.toISOString())).toEqual(NOTHING)
    const kept = await read(id)
    next.setUTCDate(next.getUTCDate() + 1)
    expect(await run(next.toISOString())).toEqual({ ...NOTHING, blanked: 1 })
    const after = (await read(id))!
    for (const field of ['buyerEmail', 'recipientName', 'withdrawalName']) expect(after[field] ?? null, field).toBeNull()
    // The accounting trail is as it was.
    const trail = (row: Row) => ({ ...row, buyerEmail: null, recipientName: null, withdrawalName: null, updatedAt: null })
    expect(trail(after)).toEqual(trail(kept!))
    expect(await run(next.toISOString())).toEqual(NOTHING)
  })

  it('stays while a refund is owed, however long', async () => {
    const id = await voucher('withdrawn', { withdrawnAt: at, refundDueAt: storedDay('2027-02-14') })
    expect(await run('2045-01-01T12:00:00Z')).toEqual(NOTHING)
    expect((await read(id))!.buyerEmail).toBe('ieva@example.lt')
  })

  it('stays on open coupons', async () => {
    const id = await voucher('active', { validUntil: storedDay('2040-06-30') })
    expect(await run('2039-01-01T12:00:00Z')).toEqual(NOTHING)
    expect((await read(id))!.recipientName).toBe('Rūta Žukauskienė')
  })
})

it('a coupon is deleted ten years after it closed', async () => {
  const id = await voucher('redeemed', { redeemedAt: '2027-01-31T10:00:00.000Z' })
  expect(await run('2037-01-31T12:00:00Z')).toEqual({ ...NOTHING, blanked: 1 })
  expect(await read(id)).not.toBeNull()
  expect(await run('2037-02-01T12:00:00Z')).toEqual({ ...NOTHING, deleted: 1 })
  expect(await read(id)).toBeNull()
})

it('runs with the daily retention cron, and only with its secret', async () => {
  vi.stubEnv('CRON_SECRET', 'test-secret')
  const call = (token: string) =>
    retentionCron(new NextRequest('http://x/api/cron/retention', { headers: { authorization: `Bearer ${token}` } }))
  const id = await voucher('awaiting_payment', { orderedAt: '2020-01-01T10:00:00.000Z' })
  expect((await call('wrong')).status).toBe(401)
  expect((await read(id))!.status).toBe('awaiting_payment')
  // Lapsed long ago, so its personal data goes in the same run.
  expect(await (await call('test-secret')).json()).toMatchObject({ giftVouchers: { ...NOTHING, lapsed: 1, blanked: 1 } })
  vi.unstubAllEnvs()
})
