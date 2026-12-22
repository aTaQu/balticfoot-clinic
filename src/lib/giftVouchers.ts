import type { Payload } from 'payload'
import { redeemRefusal } from './giftVoucherRules'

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

export type GiftVoucherResult =
  | { voucher: { id: number; status: string } }
  | { error: string; status: 404 | 409 }

interface VoucherRow {
  id: number
  status: string
  validUntil: string | null
}

async function load(payload: Payload, id: number): Promise<VoucherRow | null> {
  return (await payload.findByID({
    collection: VOUCHERS,
    id,
    depth: 0,
    disableErrors: true,
  })) as VoucherRow | null
}

/** Panaudoti: the whole amount at once, only while the coupon is valid. */
export async function redeemGiftVoucher(
  payload: Payload,
  id: number,
  userId: number,
): Promise<GiftVoucherResult> {
  const voucher = await load(payload, id)
  if (!voucher) return { error: 'Kuponas nerastas.', status: 404 }

  const refusal = redeemRefusal(voucher)
  if (refusal) return { error: refusal, status: 409 }

  await payload.update({
    collection: VOUCHERS,
    id,
    data: { status: 'redeemed', redeemedAt: new Date().toISOString(), redeemedBy: userId },
  })
  return { voucher: { id, status: 'redeemed' } }
}
