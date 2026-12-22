import type { Payload, PayloadRequest } from 'payload'
import { SITE_URL } from './constants'
import { formatOpenDays } from './format'
import {
  VOUCHER_WITHDRAWAL_PATH,
  WITHDRAWAL_DAYS,
  addDays,
  redeemRefusal,
  vilniusDay,
} from './giftVoucherRules'
import { sendEmail } from './notifications/email'
import { resolveProfile } from './profile'

/**
 * Producing the coupon for a paid gift voucher: its PDF, and the email that
 * carries it (spec #61, ticket G4 #65). Who may ask for it, and when, is decided
 * by the callers: `giftVouchers.ts` and the collection's create hook.
 */

// `gift-vouchers` is absent from CollectionSlug until types regenerate as Vilnius.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const VOUCHERS = 'gift-vouchers' as any

export interface CouponRow {
  id: number
  number: string
  status: string
  source?: string | null
  amount: number
  buyerName?: string | null
  buyerEmail?: string | null
  recipientName?: string | null
  orderedAt: string
  validUntil?: string | null
}

export type CouponDelivery = 'sent' | 'failed' | 'no_email'

/** Plain letters only: some mail clients garble others in a file name. */
export const couponFileName = (number: string) => `Dovanu-kuponas-${number}.pdf`

/** The online withdrawal page, with the coupon number filled in (#60). */
export const withdrawalUrl = (number: string) =>
  `${SITE_URL}${VOUCHER_WITHDRAWAL_PATH}?numeris=${encodeURIComponent(number)}`

export async function buildCouponPdf(
  payload: Payload,
  voucher: CouponRow,
  req?: PayloadRequest,
): Promise<Buffer> {
  const { giftCards, site } = resolveProfile()
  if (!giftCards) throw new Error('[giftVouchers] not enabled for this clinic')
  const settings = await payload.findGlobal({ slug: 'clinic-settings', depth: 0, req })

  // Loaded on first use, so the PDF library costs nothing until a coupon is issued.
  const { renderGiftVoucherPdf } = await import('./giftVoucherPdf')
  return renderGiftVoucherPdf({
    number: voucher.number,
    amount: voucher.amount,
    recipientName: voucher.recipientName ?? '',
    covers: giftCards.covers,
    validUntil: vilniusDay(voucher.validUntil!),
    phone: settings.phone,
    address: settings.address,
    openingHours: `${formatOpenDays((settings.openDays ?? []) as string[])} ${settings.workingHoursStart}–${settings.workingHoursEnd}`,
    sellerIdentity: settings.giftVouchers?.sellerIdentity,
    siteUrl: SITE_URL,
    brand: site.wordmark ?? { name: site.brandName, tagline: '' },
  })
}

/**
 * Emails the coupon to the buyer and records when. Never throws: a coupon that
 * is paid for stays valid whatever happens to the email, and `couponSentAt`
 * staying empty is how staff see that it wasn't sent.
 */
export async function deliverCoupon(
  payload: Payload,
  voucher: CouponRow,
  req?: PayloadRequest,
): Promise<CouponDelivery> {
  const to = voucher.buyerEmail?.trim()
  if (!to) return 'no_email'

  let sent = false
  try {
    const pdf = await buildCouponPdf(payload, voucher, req)
    const settings = await payload.findGlobal({ slug: 'clinic-settings', depth: 0, req })
    const lastDay = addDays(vilniusDay(voucher.orderedAt), WITHDRAWAL_DAYS)
    // Only an online order carries the legal right to withdraw, and only for 14 days.
    const canWithdraw = voucher.source === 'online' && vilniusDay(new Date()) <= lastDay
    sent = await sendEmail(
      'gift-voucher-coupon',
      to,
      {
        number: voucher.number,
        amount: voucher.amount,
        buyerName: voucher.buyerName ?? null,
        recipientName: voucher.recipientName ?? '',
        validUntil: vilniusDay(voucher.validUntil!),
        clinicPhone: settings.phone,
        bookingUrl: `${SITE_URL}/rezervacija`,
        withdrawal: canWithdraw ? { url: withdrawalUrl(voucher.number), lastDay } : null,
      },
      [{ name: couponFileName(voucher.number), content: pdf }],
    )
  } catch (err) {
    console.error(`[giftVouchers] could not issue coupon ${voucher.number}:`, err)
  }
  if (!sent) return 'failed'

  await payload.update({
    collection: VOUCHERS,
    id: voucher.id,
    data: { couponSentAt: new Date().toISOString() },
    req,
  })
  return 'sent'
}

/**
 * A coupon staff sell is paid for already, so it goes out as soon as it is saved,
 * if there is an address and it can still be used. Runs inside the create's
 * transaction, so the page staff land on already shows whether it was sent.
 */
export async function deliverStaffSale(voucher: CouponRow, req: PayloadRequest): Promise<void> {
  if (voucher.source !== 'staff' || redeemRefusal(voucher)) return
  await deliverCoupon(req.payload, voucher, req)
}
