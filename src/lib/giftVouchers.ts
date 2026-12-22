import type { Payload } from 'payload'
import { sql } from '@payloadcms/db-postgres'
import {
  buildCouponPdf,
  couponFileName,
  deliverCoupon,
  type CouponDelivery,
  type CouponRow,
} from './giftVoucherCoupon'
import { transactionDb } from './giftVoucherCreate'
import { payRefusal, redeemRefusal } from './giftVoucherRules'

/**
 * The gift voucher service — every status change goes through `changeVoucher`
 * below (spec #61 "Coupon service"); withdrawals are in `giftVoucherWithdrawal.ts`. Same shape as `bookingActions` and
 * `reviewModeration`: functions over a `Payload` instance returning a result
 * union, so the admin routes stay thin. Writes through the local API, which
 * bypasses the collection's field locks.
 */

// `gift-vouchers` is absent from CollectionSlug until types regenerate as Vilnius.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const VOUCHERS = 'gift-vouchers' as any

export type Refusal = { error: string; status: 404 | 409 }

export type GiftVoucherResult = { voucher: { id: number; status: string } } | Refusal

/** `coupon` says what became of the email; the coupon is valid either way. */
export type IssueResult =
  | { voucher: { id: number; status: string }; coupon: CouponDelivery }
  | Refusal

export const NOT_FOUND: Refusal = { error: 'Kuponas nerastas.', status: 404 }

type Req = { transactionID: string | number }

async function load(payload: Payload, id: number, req?: Req): Promise<CouponRow | null> {
  return (await payload.findByID({
    collection: VOUCHERS,
    id,
    depth: 0,
    disableErrors: true,
    req,
  })) as CouponRow | null
}

/**
 * Checks a coupon and changes it as one step. The row stays locked in between,
 * so of two actions at the same moment (paid and withdrawn, say) the second is
 * judged by what the first left behind. Returns the coupon as it was before.
 */
export async function changeVoucher(
  payload: Payload,
  id: number,
  refusalFor: (voucher: CouponRow) => string | null,
  change: (voucher: CouponRow) => Record<string, unknown>,
): Promise<{ before: CouponRow } | Refusal> {
  const transactionID = await payload.db.beginTransaction()
  const db = transactionDb(payload, transactionID)
  const req = { transactionID: transactionID! }
  try {
    await db.execute(sql`SELECT 1 FROM gift_vouchers WHERE id = ${id} FOR UPDATE`)
    const before = await load(payload, id, req)
    const error = before && refusalFor(before)
    if (before && !error) await payload.update({ collection: VOUCHERS, id, data: change(before), req })
    await payload.db.commitTransaction(transactionID!)
    if (!before) return NOT_FOUND
    return error ? { error, status: 409 } : { before }
  } catch (err) {
    await payload.db.rollbackTransaction(transactionID!)
    throw err
  }
}

/** Pažymėti apmokėtu: the transfer has arrived, so the coupon is valid and goes to the buyer. */
export async function markGiftVoucherPaid(
  payload: Payload,
  id: number,
  userId: number,
): Promise<IssueResult> {
  const result = await changeVoucher(payload, id, (v) => payRefusal(v), () => ({
    status: 'active',
    paidAt: new Date().toISOString(),
    paidBy: userId,
  }))
  if ('error' in result) return result
  const coupon = await deliverCoupon(payload, { ...result.before, status: 'active' })
  return { voucher: { id, status: 'active' }, coupon }
}

/** Siųsti kuponą dar kartą: to the buyer's address as it is now, while the coupon can be used. */
export async function resendGiftVoucher(payload: Payload, id: number): Promise<IssueResult> {
  const voucher = await load(payload, id)
  if (!voucher) return NOT_FOUND
  const refusal = redeemRefusal(voucher)
  if (refusal) return { error: refusal, status: 409 }

  const coupon = await deliverCoupon(payload, voucher)
  if (coupon === 'no_email') return { error: 'Neįrašytas pirkėjo el. paštas.', status: 409 }
  return { voucher: { id, status: voucher.status }, coupon }
}

/** Atsisiųsti PDF: to print or hand over, with or without an email address. */
export async function giftVoucherPdf(
  payload: Payload,
  id: number,
): Promise<{ name: string; pdf: Buffer } | Refusal> {
  const voucher = await load(payload, id)
  if (!voucher) return NOT_FOUND
  const refusal = redeemRefusal(voucher)
  if (refusal) return { error: refusal, status: 409 }
  return { name: couponFileName(voucher.number), pdf: await buildCouponPdf(payload, voucher) }
}

/** Panaudoti: the whole amount at once, only while the coupon is valid. */
export async function redeemGiftVoucher(
  payload: Payload,
  id: number,
  userId: number,
): Promise<GiftVoucherResult> {
  const result = await changeVoucher(payload, id, (v) => redeemRefusal(v), () => ({
    status: 'redeemed',
    redeemedAt: new Date().toISOString(),
    redeemedBy: userId,
  }))
  if ('error' in result) return result
  return { voucher: { id, status: 'redeemed' } }
}
