import type { Payload } from 'payload'
import {
  buildCouponPdf,
  couponFileName,
  deliverCoupon,
  type CouponDelivery,
  type CouponRow,
} from './giftVoucherCoupon'
import { payRefusal, redeemRefusal } from './giftVoucherRules'

/**
 * The gift voucher service — the only code that changes a coupon's status
 * (spec #61 "Coupon service"). Same shape as `bookingActions` and
 * `reviewModeration`: functions over a `Payload` instance returning a result
 * union, so the admin routes stay thin. Writes through the local API, which
 * bypasses the collection's field locks.
 */

// `gift-vouchers` is absent from CollectionSlug until types regenerate as Vilnius.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const VOUCHERS = 'gift-vouchers' as any

type Refusal = { error: string; status: 404 | 409 }

export type GiftVoucherResult = { voucher: { id: number; status: string } } | Refusal

/** `coupon` says what became of the email; the coupon is valid either way. */
export type IssueResult =
  | { voucher: { id: number; status: string }; coupon: CouponDelivery }
  | Refusal

const NOT_FOUND: Refusal = { error: 'Kuponas nerastas.', status: 404 }

async function load(payload: Payload, id: number): Promise<CouponRow | null> {
  return (await payload.findByID({
    collection: VOUCHERS,
    id,
    depth: 0,
    disableErrors: true,
  })) as CouponRow | null
}

/** Pažymėti apmokėtu: the transfer has arrived, so the coupon is valid and goes to the buyer. */
export async function markGiftVoucherPaid(
  payload: Payload,
  id: number,
  userId: number,
): Promise<IssueResult> {
  const voucher = await load(payload, id)
  if (!voucher) return NOT_FOUND
  const refusal = payRefusal(voucher)
  if (refusal) return { error: refusal, status: 409 }

  await payload.update({
    collection: VOUCHERS,
    id,
    data: { status: 'active', paidAt: new Date().toISOString(), paidBy: userId },
  })
  const coupon = await deliverCoupon(payload, { ...voucher, status: 'active' })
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
  const voucher = await load(payload, id)
  if (!voucher) return NOT_FOUND

  const refusal = redeemRefusal(voucher)
  if (refusal) return { error: refusal, status: 409 }

  await payload.update({
    collection: VOUCHERS,
    id,
    data: { status: 'redeemed', redeemedAt: new Date().toISOString(), redeemedBy: userId },
  })
  return { voucher: { id, status: 'redeemed' } }
}
