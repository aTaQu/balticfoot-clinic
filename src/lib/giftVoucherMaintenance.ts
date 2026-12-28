import type { Payload, Where } from 'payload'
import type { CouponRow } from './giftVoucherCoupon'
import {
  VOUCHER_BLANK_MONTHS,
  VOUCHER_KEEP_YEARS,
  VOUCHER_PERSONAL_FIELDS,
  addMonths,
  closedDay,
  isLapsed,
  isPastValidity,
  storedDay,
  vilniusDay,
} from './giftVoucherRules'
import { changeVoucher } from './giftVouchers'

/**
 * The daily gift voucher clean-up — spec #61, ticket G6 (#67). Run by the
 * retention cron, only where `profile.giftCards` is on. Statuses move first, so
 * a coupon that closed long ago (one entered late, say) is dealt with in one run.
 *
 * Every step asks `closedDay`, which is null while a refund is owed: neither the
 * buyer's details nor the row can go before the money has.
 */

// `gift-vouchers` is absent from CollectionSlug until types regenerate as Vilnius.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const VOUCHERS = 'gift-vouchers' as any

export interface MaintenanceResult {
  lapsed: number
  expired: number
  blanked: number
  deleted: number
}

const CLOSED: Where = { status: { in: ['redeemed', 'expired', 'lapsed', 'withdrawn'] } }

export async function runGiftVoucherMaintenance(
  payload: Payload,
  now: Date = new Date(),
): Promise<MaintenanceResult> {
  const today = vilniusDay(now)
  const find = async (where: Where) =>
    (await payload.find({ collection: VOUCHERS, where, depth: 0, pagination: false })).docs as unknown as CouponRow[]

  /** Checked again under the lock: staff may be marking the coupon paid or used right now. */
  async function change(
    rows: CouponRow[],
    isDue: (v: CouponRow) => boolean,
    data: Record<string, unknown>,
  ): Promise<number> {
    let count = 0
    for (const { id } of rows.filter(isDue)) {
      const result = await changeVoucher(payload, id, (v) => (isDue(v) ? null : 'no longer due'), () => data)
      if ('before' in result) count++
    }
    return count
  }

  const lapsed = await change(
    await find({ status: { equals: 'awaiting_payment' } }),
    (v) => v.status === 'awaiting_payment' && isLapsed(v, now),
    { status: 'lapsed' },
  )
  const expired = await change(
    await find({ status: { equals: 'active' } }),
    (v) => v.status === 'active' && isPastValidity(v, now),
    { status: 'expired' },
  )

  const closedFor = (v: CouponRow, months: number) => {
    const day = closedDay(v)
    return day !== null && today > addMonths(day, months)
  }

  let deleted = 0
  const tenYearsAgo = storedDay(addMonths(today, -VOUCHER_KEEP_YEARS * 12))
  for (const v of await find({ and: [CLOSED, { orderedAt: { less_than: tenYearsAgo } }] })) {
    if (!closedFor(v, VOUCHER_KEEP_YEARS * 12)) continue
    await payload.delete({ collection: VOUCHERS, id: v.id })
    deleted++
  }

  const blanked = await change(
    await find({ and: [CLOSED, { or: VOUCHER_PERSONAL_FIELDS.map((field) => ({ [field]: { exists: true } })) }] }),
    (v) => closedFor(v, VOUCHER_BLANK_MONTHS),
    Object.fromEntries(VOUCHER_PERSONAL_FIELDS.map((field) => [field, null])),
  )

  return { lapsed, expired, blanked, deleted }
}
