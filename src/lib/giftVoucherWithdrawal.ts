import type { Payload } from 'payload'
import { clinicNow } from './clinicTime'
import { SITE_URL } from './constants'
import type { CouponDelivery, CouponRow } from './giftVoucherCoupon'
import {
  REFUND_DAYS,
  addDays,
  onlineWithdrawalRefusal,
  owesRefund,
  refundRefusal,
  storedDay,
  validateWithdrawal,
  withdrawalRefusal,
  type WithdrawalErrors,
  type WithdrawalInput,
} from './giftVoucherRules'
import { changeVoucher, type GiftVoucherResult, type Refusal } from './giftVouchers'
import { sendEmail } from './notifications/email'

/**
 * Withdrawing from a gift voucher purchase (Sutarties atsisakymas) and the
 * refund that follows — spec #61, ticket G5 (#66), decisions on #60. The law
 * asks for two steps on the site: the buyer first sees what they are about to
 * withdraw from, and only the second request carries it out.
 */

// `gift-vouchers` is absent from CollectionSlug until types regenerate as Vilnius.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const VOUCHERS = 'gift-vouchers' as any

export interface WithdrawalPreview {
  number: string
  amount: number
  recipientName: string
  /** Paid already, so the full amount goes back. */
  refund: boolean
}

export interface WithdrawalReceipt {
  number: string
  amount: number
  /** As given in the statement. */
  name: string
  /** When it was received, Vilnius time: YYYY-MM-DD and HH:MM. */
  date: string
  time: string
  /** YYYY-MM-DD, or null when nothing was paid. */
  refundDueDate: string | null
  /** What became of the acknowledgement. The withdrawal stands either way. */
  email: CouponDelivery
}

type Request = WithdrawalInput & { honeypot?: string }
type Problem = { error: string; status: 400 | 404 | 409; fieldErrors?: WithdrawalErrors }

/** One answer whether the number or the email is wrong, so neither can be guessed. */
const NO_MATCH: Problem = {
  error: 'Tokio kupono neradome. Patikrinkite numerį ir el. pašto adresą, kurį nurodėte užsakydami.',
  status: 404,
}

async function match(payload: Payload, input: Request): Promise<{ voucher: CouponRow; name: string } | Problem> {
  const check = validateWithdrawal(input)
  if (!check.ok) return { error: 'Patikrinkite formos laukus.', status: 400, fieldErrors: check.errors }
  const { name, number, email } = check.value

  const { docs } = await payload.find({
    collection: VOUCHERS,
    where: { number: { equals: number } },
    limit: 1,
    depth: 0,
  })
  const voucher = docs[0] as unknown as CouponRow | undefined
  // Compared here, not in the query: staff may have typed the address in capitals.
  if (!voucher || voucher.buyerEmail?.trim().toLowerCase() !== email) return NO_MATCH
  return { voucher, name }
}

/** Step 1: what the buyer would withdraw from. Changes nothing. Null for a dropped (honeypot) request. */
export async function previewWithdrawal(
  payload: Payload,
  input: Request,
): Promise<{ preview: WithdrawalPreview | null } | Problem> {
  if (input.honeypot?.trim()) return { preview: null }
  const found = await match(payload, input)
  if ('error' in found) return found
  const { voucher } = found
  const refusal = onlineWithdrawalRefusal(voucher)
  if (refusal) return { error: refusal, status: 409 }
  return {
    preview: {
      number: voucher.number,
      amount: voucher.amount,
      recipientName: voucher.recipientName ?? '',
      refund: owesRefund(voucher.status),
    },
  }
}

/** Step 2, „Patvirtinti sutarties atsisakymą“: checks everything again, then withdraws. */
export async function confirmWithdrawal(
  payload: Payload,
  input: Request,
): Promise<{ receipt: WithdrawalReceipt | null } | Problem> {
  if (input.honeypot?.trim()) return { receipt: null }
  const found = await match(payload, input)
  if ('error' in found) return found
  return withdraw(payload, found.voucher.id, (v) => onlineWithdrawalRefusal(v), {
    withdrawalName: () => found.name,
    withdrawalChannel: 'online',
  })
}

/** Atsisakyti pirkėjo prašymu: the buyer phoned or wrote. No deadline, and any sale: goodwill counts. */
export async function withdrawForBuyer(
  payload: Payload,
  id: number,
  userId: number,
): Promise<{ receipt: WithdrawalReceipt } | Refusal> {
  return withdraw(payload, id, withdrawalRefusal, {
    withdrawalName: (v) => v.buyerName ?? null,
    withdrawalChannel: 'staff',
    withdrawnBy: userId,
  })
}

async function withdraw(
  payload: Payload,
  id: number,
  refusalFor: (voucher: CouponRow) => string | null,
  by: { withdrawalName: (v: CouponRow) => string | null; withdrawalChannel: 'online' | 'staff'; withdrawnBy?: number },
): Promise<{ receipt: WithdrawalReceipt } | Refusal> {
  const now = new Date()
  const { date, minutes } = clinicNow(now)
  const time = [Math.floor(minutes / 60), minutes % 60].map((n) => String(n).padStart(2, '0')).join(':')
  const dueDate = (v: CouponRow) => (owesRefund(v.status) ? addDays(date, REFUND_DAYS) : null)

  const result = await changeVoucher(payload, id, refusalFor, (v) => {
    const due = dueDate(v)
    return {
      ...by,
      withdrawalName: by.withdrawalName(v),
      status: 'withdrawn',
      withdrawnAt: now.toISOString(),
      refundDueAt: due && storedDay(due),
    }
  })
  if ('error' in result) return result

  const voucher = result.before
  const { number, amount } = voucher
  const name = by.withdrawalName(voucher) ?? ''
  const refundDueDate = dueDate(voucher)
  const byTransfer = voucher.paymentMethod === 'transfer'

  const settings = await payload.findGlobal({ slug: 'clinic-settings', depth: 0 })
  for (const { email } of settings.giftVouchers?.alertEmails ?? []) {
    void sendEmail('gift-voucher-withdrawal-alert', email, {
      number, amount, name, date, time, refundDueDate, byTransfer,
      adminUrl: `${SITE_URL}/admin/collections/gift-vouchers/${id}`,
    })
  }

  // Waited for, unlike the alert: it is the buyer's proof, so they are told if it didn't go out.
  const to = voucher.buyerEmail?.trim()
  const email: CouponDelivery = !to
    ? 'no_email'
    : (await sendEmail('gift-voucher-withdrawal', to, {
          number, amount, name, date, time, refundDueDate, byTransfer,
          recipientName: voucher.recipientName ?? '',
          throughStaff: by.withdrawalChannel === 'staff',
          clinicEmail: settings.email,
        }))
      ? 'sent'
      : 'failed'

  return { receipt: { number, amount, name, date, time, refundDueDate, email } }
}

/** Pažymėti grąžintu: the money has gone back to the buyer. */
export async function markGiftVoucherRefunded(
  payload: Payload,
  id: number,
  userId: number,
): Promise<GiftVoucherResult> {
  const result = await changeVoucher(payload, id, refundRefusal, () => ({
    refundedAt: new Date().toISOString(),
    refundedBy: userId,
  }))
  if ('error' in result) return result
  return { voucher: { id, status: 'withdrawn' } }
}
