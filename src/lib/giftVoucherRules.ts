/**
 * Gift voucher rules (Dovanų kuponai) — spec #61, ticket G1 (#62).
 *
 * Pure, so the collection, the coupon service (the authority), the order form
 * and the admin buttons (which only hide what the server would refuse) apply
 * exactly the same rules.
 */

import { containsLink } from './reviewRules'

export const GIFT_VOUCHER_STATUSES = [
  { value: 'awaiting_payment', label: 'Laukia apmokėjimo' },
  { value: 'active', label: 'Galioja' },
  { value: 'redeemed', label: 'Panaudotas' },
  { value: 'expired', label: 'Nebegalioja' },
  { value: 'lapsed', label: 'Neapmokėtas' },
  { value: 'withdrawn', label: 'Atsisakyta' },
] as const

export type GiftVoucherStatus = (typeof GIFT_VOUCHER_STATUSES)[number]['value']

export const GIFT_VOUCHER_PAYMENT_METHODS = [
  { value: 'transfer', label: 'Bankinis pavedimas' },
  { value: 'cash', label: 'Grynieji' },
  { value: 'card', label: 'Kortelė' },
] as const

// --- Amounts ----------------------------------------------------------------

/** Amounts on offer online, and the limits for *kita suma* (#57). */
export const ONLINE_AMOUNT_MIN = 20
export const ONLINE_AMOUNT_MAX = 500

export function isWholeEuroAmount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0
}

export function isOnlineAmount(value: unknown): value is number {
  return isWholeEuroAmount(value) && value >= ONLINE_AMOUNT_MIN && value <= ONLINE_AMOUNT_MAX
}

export function formatEuros(amount: number): string {
  return `${amount}\u00a0€`
}

// --- Deadlines, in days from the order (#56, #60) ---------------------------

/** What the buyer is told to pay within. */
export const PAYMENT_DAYS = 7
/** When an unpaid order lapses: later than the deadline, to allow for slow transfers. */
export const LAPSE_DAYS = 14
/** The legal right to withdraw, and the time to refund after a withdrawal. */
export const WITHDRAWAL_DAYS = 14
export const REFUND_DAYS = 14

/** Sales stop when the valid-until date is closer than this (#59). */
export const MIN_DAYS_TO_USE = 30

// --- Pages ------------------------------------------------------------------

export const VOUCHER_ORDER_PATH = '/dovanu-kuponai'
export const VOUCHER_TERMS_PATH = '/dovanu-kuponai/taisykles'
export const VOUCHER_WITHDRAWAL_PATH = '/dovanu-kuponai/atsisakyti'

// --- Numbers: <prefix>-<year>-<NNN> -----------------------------------------

const MIN_DIGITS = 3

function formatVoucherNumber(prefix: string, year: number, sequence: number): string {
  return `${prefix}-${year}-${String(sequence).padStart(MIN_DIGITS, '0')}`
}

/** Null unless the number is exactly how this clinic would write it. */
export function parseVoucherNumber(
  prefix: string,
  value: string,
): { year: number; sequence: number } | null {
  const m = /^([A-Z]+)-(\d{4})-(\d+)$/.exec(value)
  if (!m || m[1] !== prefix) return null
  const year = Number(m[2])
  const sequence = Number(m[3])
  if (sequence < 1 || formatVoucherNumber(prefix, year, sequence) !== value) return null
  return { year, sequence }
}

/** The highest existing number for the year plus one. Compares numerically, so 1000 follows 999. */
export function nextVoucherNumber(prefix: string, year: number, existing: readonly string[]): string {
  let highest = 0
  for (const number of existing) {
    const parsed = parseVoucherNumber(prefix, number)
    if (parsed && parsed.year === year && parsed.sequence > highest) highest = parsed.sequence
  }
  return formatVoucherNumber(prefix, year, highest + 1)
}

/** Trims, upper-cases, and turns typed dashes ("–") into hyphens. Blank → null. */
export function normaliseVoucherNumber(value: unknown): string | null {
  if (typeof value !== 'string') return null
  return value.replace(/\s+/g, '').replace(/[–—]/g, '-').toUpperCase() || null
}

// --- IBAN -------------------------------------------------------------------

const LT_IBAN_LENGTH = 20

export function normaliseIban(value: string): string {
  return value.replace(/\s+/g, '').toUpperCase()
}

/** Shape and ISO 7064 mod-97 checksum; a Lithuanian IBAN must also be 20 characters. */
export function isValidIban(value: string): boolean {
  const iban = normaliseIban(value)
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(iban)) return false
  if (iban.startsWith('LT') && iban.length !== LT_IBAN_LENGTH) return false
  let remainder = 0
  for (const char of iban.slice(4) + iban.slice(0, 4)) {
    // A = 10 … Z = 35
    for (const digit of String(parseInt(char, 36))) remainder = (remainder * 10 + Number(digit)) % 97
  }
  return remainder === 1
}

export function formatIban(value: string): string {
  return normaliseIban(value).replace(/(.{4})(?=.)/g, '$1 ')
}

// --- Days, in the clinic's time zone ----------------------------------------

const VILNIUS_DAY = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Vilnius',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/** The calendar day in Vilnius, as YYYY-MM-DD (which also sorts and compares correctly). */
export function vilniusDay(value: string | Date): string {
  return VILNIUS_DAY.format(new Date(value))
}

/**
 * How a calendar day is stored in a date column: noon UTC, which is the same
 * day in Vilnius all year round (and what Payload's day picker writes).
 */
export function storedDay(day: string): string {
  return `${day}T12:00:00.000Z`
}

/** `days` calendar days after a YYYY-MM-DD day. */
export function addDays(day: string, days: number): string {
  const date = new Date(storedDay(day))
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

// --- Selling online ---------------------------------------------------------

export interface VoucherSaleSettings {
  payee?: string | null
  iban?: string | null
  sellerIdentity?: string | null
  validUntil?: string | null
}

/**
 * Whether the clinic can take an order now: it can say whom to pay and who is
 * selling, and the coupon would be usable for at least 30 more days.
 */
export function salesOpen<T extends VoucherSaleSettings>(
  settings: T | null | undefined,
  now: Date = new Date(),
): settings is T & { payee: string; iban: string; sellerIdentity: string; validUntil: string } {
  if (!settings?.payee?.trim() || !settings.iban?.trim() || !settings.sellerIdentity?.trim()) return false
  if (!settings.validUntil) return false
  return vilniusDay(settings.validUntil) >= addDays(vilniusDay(now), MIN_DAYS_TO_USE)
}

/** What the order form sends, before any checks. */
export interface VoucherOrderInput {
  /** A number, or what the buyer typed under *kita suma*. */
  amount: unknown
  buyerName: string
  buyerEmail: string
  recipientName: string
  acceptTerms: unknown
}

export type VoucherOrderErrors = Partial<Record<keyof VoucherOrderInput, string>>

export interface ValidVoucherOrder {
  amount: number
  buyerName: string
  buyerEmail: string
  recipientName: string
}

const NAME_MAX = 100

/** The same pattern Payload's email field enforces, so the form refuses what the register would. */
const EMAIL =
  /^(?!.*\.\.)[\w!#$%&'*+/=?^`{|}~-](?:[\w!#$%&'*+/=?^`{|}~.-]*[\w!#$%&'*+/=?^`{|}~-])?@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*\.[a-z]{2,}$/i

/** "75", " 75 € " and 75 → 75; anything else that isn't a plain whole number → NaN. */
export function parseAmount(value: unknown): number {
  if (typeof value === 'number') return value
  const digits = typeof value === 'string' ? /^\s*(\d+)\s*€?\s*$/.exec(value) : null
  return digits ? Number(digits[1]) : NaN
}

/** Names go into emails sent to an address nobody has verified, so no links and no essays. */
function nameError(name: string, missing: string): string | undefined {
  if (!name) return missing
  if ([...name].length > NAME_MAX) return `Ne daugiau kaip ${NAME_MAX} simbolių.`
  if (containsLink(name)) return 'Čia negali būti nuorodų ar interneto adresų.'
}

export function validateVoucherOrder(
  input: VoucherOrderInput,
): { ok: true; value: ValidVoucherOrder } | { ok: false; errors: VoucherOrderErrors } {
  const tidy = (v: unknown) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : '')
  const amount = parseAmount(input.amount)
  const buyerName = tidy(input.buyerName)
  const buyerEmail = tidy(input.buyerEmail).toLowerCase()
  const recipientName = tidy(input.recipientName)

  const errors: VoucherOrderErrors = {}
  if (!isOnlineAmount(amount)) {
    errors.amount = `Įrašykite sumą sveikais eurais, nuo ${ONLINE_AMOUNT_MIN} iki ${ONLINE_AMOUNT_MAX} €.`
  }
  const buyerNameError = nameError(buyerName, 'Įrašykite savo vardą.')
  if (buyerNameError) errors.buyerName = buyerNameError
  if (!buyerEmail) errors.buyerEmail = 'Įrašykite el. pašto adresą.'
  else if (buyerEmail.length > 254 || !EMAIL.test(buyerEmail)) errors.buyerEmail = 'Neteisingas el. pašto adresas.'
  const recipientError = nameError(recipientName, 'Įrašykite gavėjo vardą ir pavardę.')
  if (recipientError) errors.recipientName = recipientError
  else if (!recipientName.includes(' ')) errors.recipientName = 'Įrašykite ir vardą, ir pavardę.'
  if (input.acceptTerms !== true) errors.acceptTerms = 'Kad galėtumėte užsakyti, susipažinkite su taisyklėmis.'

  if (Object.keys(errors).length > 0) return { ok: false, errors }
  return { ok: true, value: { amount, buyerName, buyerEmail, recipientName } }
}

// --- Paying -----------------------------------------------------------------

const PAY_REFUSALS: Record<string, string> = {
  active: 'Kuponas jau apmokėtas.',
  redeemed: 'Kuponas jau panaudotas.',
  expired: 'Kuponas nebegalioja.',
  withdrawn: 'Pirkėjas atsisakė kupono.',
}

/**
 * Why an order can't be marked paid, or null if it can. A transfer that arrives
 * after the order lapsed still counts, unless the coupon would already be out of date.
 */
export function payRefusal(
  voucher: { status: string; validUntil?: string | null },
  now: Date = new Date(),
): string | null {
  if (voucher.status !== 'awaiting_payment' && voucher.status !== 'lapsed') {
    return PAY_REFUSALS[voucher.status] ?? 'Kupono pažymėti apmokėtu negalima.'
  }
  if (voucher.validUntil && vilniusDay(now) > vilniusDay(voucher.validUntil)) {
    return 'Baigėsi kupono galiojimo laikas. Grąžinkite gautą pavedimą pirkėjui.'
  }
  return null
}

// --- Using a coupon ---------------------------------------------------------

const REDEEM_REFUSALS: Record<Exclude<GiftVoucherStatus, 'active'>, string> = {
  awaiting_payment: 'Kuponas dar neapmokėtas.',
  lapsed: 'Kuponas neapmokėtas.',
  redeemed: 'Kuponas jau panaudotas.',
  expired: 'Kuponas nebegalioja.',
  withdrawn: 'Pirkėjas atsisakė kupono.',
}

/** Why a coupon can't be used now, or null if it can. Valid through the whole of its last day. */
export function redeemRefusal(
  voucher: { status: string; validUntil?: string | null },
  now: Date = new Date(),
): string | null {
  if (voucher.status !== 'active') {
    return REDEEM_REFUSALS[voucher.status as keyof typeof REDEEM_REFUSALS] ?? 'Kupono panaudoti negalima.'
  }
  // The daily cron flips the status, so a coupon can be past its date for some hours.
  if (voucher.validUntil && vilniusDay(now) > vilniusDay(voucher.validUntil)) {
    return REDEEM_REFUSALS.expired
  }
  return null
}
