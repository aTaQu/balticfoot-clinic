import type { Payload } from 'payload'
import { SITE_URL } from './constants'
import {
  WITHDRAWAL_DAYS,
  addDays,
  salesOpen,
  validateVoucherOrder,
  vilniusDay,
  type VoucherOrderErrors,
  type VoucherOrderInput,
} from './giftVoucherRules'
import { withdrawalUrl } from './giftVoucherCoupon'
import { loadGiftVoucherTerms } from './giftVoucherTerms'
import { sendEmail } from './notifications/email'
import { resolveProfile } from './profile'

/**
 * Selling gift vouchers on the site — spec #61, ticket G3 (#64). The menu,
 * sitemap, order page and order route all ask `loadGiftVoucherOffer`, so they
 * open and close together. Same shape as `submitReview`: functions over a
 * `Payload` instance returning a result union, so the route stays thin.
 */

// `gift-vouchers` is absent from CollectionSlug until types regenerate as Vilnius.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const VOUCHERS = 'gift-vouchers' as any

/** What the order page may show before an order. Never the payee or IBAN. */
export interface GiftVoucherOffer {
  amounts: number[]
  covers: string
  validUntil: string
}

/** Everything the buyer needs in order to pay, on screen and by email. */
export interface GiftVoucherOrder {
  number: string
  amount: number
  buyerEmail: string
  recipientName: string
  payee: string
  iban: string
  reference: string
  /** YYYY-MM-DD */
  paymentDueDate: string
}

export type PlaceOrderResult =
  /** `order` is null for a silently dropped (honeypot) submission. */
  | { order: GiftVoucherOrder | null }
  | { error: string; status: 400 | 404; fieldErrors?: VoucherOrderErrors }

/** The gift voucher settings while sales are open, otherwise null. */
async function openSale(payload: Payload) {
  const { giftCards } = resolveProfile()
  if (!giftCards) return null
  const { giftVouchers } = await payload.findGlobal({ slug: 'clinic-settings', depth: 0 })
  return salesOpen(giftVouchers) ? { ...giftVouchers, covers: giftCards.covers } : null
}

export async function loadGiftVoucherOffer(payload: Payload): Promise<GiftVoucherOffer | null> {
  const sale = await openSale(payload)
  if (!sale) return null
  return {
    amounts: (sale.amounts ?? []).map((a) => a.amount),
    covers: sale.covers,
    validUntil: sale.validUntil,
  }
}

export async function placeGiftVoucherOrder(
  payload: Payload,
  input: VoucherOrderInput & { honeypot?: string },
): Promise<PlaceOrderResult> {
  if (input.honeypot?.trim()) return { order: null }

  const sale = await openSale(payload)
  const terms = await loadGiftVoucherTerms(payload)
  if (!sale || !terms) return { error: 'Šiuo metu dovanų kuponų užsakyti negalima.', status: 404 }

  const check = validateVoucherOrder(input)
  if (!check.ok) {
    return { error: 'Patikrinkite formos laukus.', status: 400, fieldErrors: check.errors }
  }

  // The create hook gives it a number, the unpaid status and the payment deadline.
  const voucher = (await payload.create({
    collection: VOUCHERS,
    data: { ...check.value, source: 'online', paymentMethod: 'transfer', validUntil: sale.validUntil },
  })) as unknown as { id: number; number: string; orderedAt: string; paymentDueAt: string }

  const { amount, buyerName, buyerEmail, recipientName } = check.value
  const order: GiftVoucherOrder = {
    number: voucher.number,
    amount,
    buyerEmail,
    recipientName,
    payee: sale.payee,
    iban: sale.iban,
    reference: `Dovanų kuponas ${voucher.number}`,
    paymentDueDate: vilniusDay(voucher.paymentDueAt),
  }

  // Fire-and-forget: sendEmail never throws, and the screen shows the same details.
  void sendEmail('gift-voucher-order', buyerEmail, {
    ...order,
    withdrawalDate: addDays(vilniusDay(voucher.orderedAt), WITHDRAWAL_DAYS),
    withdrawalUrl: withdrawalUrl(voucher.number),
    covers: sale.covers,
    validUntil: vilniusDay(sale.validUntil),
    terms,
  })
  for (const { email } of sale.alertEmails ?? []) {
    void sendEmail('gift-voucher-order-alert', email, {
      number: voucher.number,
      amount,
      buyerName,
      buyerEmail,
      recipientName,
      adminUrl: `${SITE_URL}/admin/collections/gift-vouchers/${voucher.id}`,
    })
  }

  return { order }
}
