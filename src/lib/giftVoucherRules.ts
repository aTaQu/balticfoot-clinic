/**
 * Gift voucher rules (Dovanų kuponai) — spec #61, ticket G1 (#62).
 *
 * Pure, so the collection, the coupon service (the authority), the order form
 * and the admin buttons (which only hide what the server would refuse) apply
 * exactly the same rules.
 */

import { formatDateLT } from './format'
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
/** How soon a paid coupon is emailed: the client's promise (2026-12-23), kept by hand. */
export const COUPON_SENT_WITHIN = 'per 2 darbo dienas'

/** Sales stop when the valid-until date is closer than this (#59). */
export const MIN_DAYS_TO_USE = 30

// --- Pages ------------------------------------------------------------------

export const VOUCHER_ORDER_PATH = '/dovanu-kuponai'
export const VOUCHER_TERMS_PATH = '/dovanu-kuponai/taisykles'
export const VOUCHER_WITHDRAWAL_PATH = '/dovanu-kuponai/atsisakyti'

/** The withdrawal page with the coupon number filled in (#60). The number isn't secret; the email is the check. */
export const withdrawalPath = (number: string) => `${VOUCHER_WITHDRAWAL_PATH}?numeris=${encodeURIComponent(number)}`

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

/** `months` calendar months after a day; 31 August plus six is the last day of February. */
export function addMonths(day: string, months: number): string {
  const [y, m, d] = day.split('-').map(Number)
  const lastOfMonth = new Date(Date.UTC(y, m + months, 0)).getUTCDate()
  return new Date(Date.UTC(y, m - 1 + months, Math.min(d, lastOfMonth))).toISOString().slice(0, 10)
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

const tidy = (v: unknown) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : '')

function emailError(email: string): string | undefined {
  if (!email) return 'Įrašykite el. pašto adresą.'
  if (email.length > 254 || !EMAIL.test(email)) return 'Neteisingas el. pašto adresas.'
}

export function validateVoucherOrder(
  input: VoucherOrderInput,
): { ok: true; value: ValidVoucherOrder } | { ok: false; errors: VoucherOrderErrors } {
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
  const buyerEmailError = emailError(buyerEmail)
  if (buyerEmailError) errors.buyerEmail = buyerEmailError
  const recipientError = nameError(recipientName, 'Įrašykite gavėjo vardą ir pavardę.')
  if (recipientError) errors.recipientName = recipientError
  else if (!recipientName.includes(' ')) errors.recipientName = 'Įrašykite ir vardą, ir pavardę.'
  if (input.acceptTerms !== true) errors.acceptTerms = 'Kad galėtumėte užsakyti, susipažinkite su taisyklėmis.'

  if (Object.keys(errors).length > 0) return { ok: false, errors }
  return { ok: true, value: { amount, buyerName, buyerEmail, recipientName } }
}

// --- Paying -----------------------------------------------------------------

/** Past the coupon's last day. The daily clean-up flips the status some hours later. */
export function isPastValidity(voucher: { validUntil?: string | null }, now: Date = new Date()): boolean {
  return Boolean(voucher.validUntil) && vilniusDay(now) > vilniusDay(voucher.validUntil!)
}

/** Past the last day an unpaid order waits for its transfer. */
export function isLapsed(voucher: { orderedAt: string }, now: Date = new Date()): boolean {
  return vilniusDay(now) > addDays(vilniusDay(voucher.orderedAt), LAPSE_DAYS)
}

const PAY_REFUSALS: Record<string, string> = {
  active: 'Kuponas jau apmokėtas.',
  redeemed: 'Kuponas jau panaudotas.',
  expired: 'Kuponas nebegalioja.',
  withdrawn: 'Pirkėjas atsisakė kupono. Jei gavote pavedimą, grąžinkite jį pirkėjui.',
}

/**
 * Why an order can't be marked paid, or null if it can. A transfer that arrives
 * after the order lapsed still counts, unless the coupon would already be out of date.
 */
export function payRefusal(
  voucher: { status: string; validUntil?: string | null; recipientName?: string | null },
  now: Date = new Date(),
): string | null {
  if (voucher.status !== 'awaiting_payment' && voucher.status !== 'lapsed') {
    return PAY_REFUSALS[voucher.status] ?? 'Kupono pažymėti apmokėtu negalima.'
  }
  if (isPastValidity(voucher, now)) {
    return 'Baigėsi kupono galiojimo laikas. Grąžinkite gautą pavedimą pirkėjui.'
  }
  // Six months after lapsing the clean-up removes the names, so there is nobody to issue it to.
  if (voucher.recipientName === null) {
    return 'Užsakymo duomenys jau ištrinti. Sukurkite naują kuponą arba grąžinkite pavedimą pirkėjui.'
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
  if (isPastValidity(voucher, now)) {
    return REDEEM_REFUSALS.expired
  }
  return null
}

// --- Withdrawing (Sutarties atsisakymas, #60) -------------------------------

/** The last day the buyer may withdraw online, as YYYY-MM-DD: open to its end, Vilnius time. */
export const withdrawalLastDay = (orderedAt: string) => addDays(vilniusDay(orderedAt), WITHDRAWAL_DAYS)

/** Paid for, so the full amount goes back. A used coupon counts too: that risk is accepted (#60). */
export const owesRefund = (status: string) => status === 'active' || status === 'redeemed'

const WITHDRAWAL_REFUSALS: Record<string, string> = {
  lapsed: 'Užsakymas neapmokėtas ir nebegalioja. Mokėti nieko nereikia.',
  expired: 'Kuponas nebegalioja.',
  withdrawn: 'Šio kupono sutarties jau atsisakyta.',
}

/** Why a purchase can't be withdrawn from at all, or null if it can. The only limit when staff do it. */
export function withdrawalRefusal(voucher: { status: string }): string | null {
  if (voucher.status === 'awaiting_payment' || owesRefund(voucher.status)) return null
  return WITHDRAWAL_REFUSALS[voucher.status] ?? 'Sutarties atsisakyti negalima.'
}

/** The same for a buyer on the site: only what was bought there, and only for 14 days. */
export function onlineWithdrawalRefusal(
  voucher: { status: string; source?: string | null; orderedAt: string },
  now: Date = new Date(),
): string | null {
  const refusal = withdrawalRefusal(voucher)
  if (refusal) return refusal
  if (voucher.source !== 'online') return 'Šis kuponas pirktas ne svetainėje. Dėl jo kreipkitės į kliniką.'
  const lastDay = withdrawalLastDay(voucher.orderedAt)
  if (vilniusDay(now) > lastDay) return `Sutarties atsisakymo terminas baigėsi ${formatDateLT(lastDay)}`
  return null
}

/** Why a refund can't be marked done, or null if it can. */
export function refundRefusal(voucher: {
  status: string
  refundDueAt?: string | null
  refundedAt?: string | null
}): string | null {
  if (voucher.status !== 'withdrawn' || !voucher.refundDueAt) return 'Už šį kuponą grąžinti nieko nereikia.'
  if (voucher.refundedAt) return 'Pinigai jau grąžinti.'
  return null
}

/** What the withdrawal form sends, before any checks. */
export interface WithdrawalInput {
  name: string
  number: string
  email: string
}

export type WithdrawalErrors = Partial<Record<keyof WithdrawalInput, string>>

export function validateWithdrawal(
  input: WithdrawalInput,
): { ok: true; value: WithdrawalInput } | { ok: false; errors: WithdrawalErrors } {
  const value = {
    name: tidy(input.name),
    number: normaliseVoucherNumber(input.number) ?? '',
    email: tidy(input.email).toLowerCase(),
  }
  const errors: WithdrawalErrors = {}
  const wrongName = nameError(value.name, 'Įrašykite savo vardą.')
  if (wrongName) errors.name = wrongName
  if (!value.number) errors.number = 'Įrašykite kupono numerį.'
  const wrongEmail = emailError(value.email)
  if (wrongEmail) errors.email = wrongEmail
  return Object.keys(errors).length > 0 ? { ok: false, errors } : { ok: true, value }
}

// --- Closing (#56, #60) -----------------------------------------------------

/** How long after closing the personal data goes, and then the row itself (accounting duty). */
export const VOUCHER_BLANK_MONTHS = 6
export const VOUCHER_KEEP_YEARS = 10

/** Blanked some months after a coupon closes. The buyer's first name stays in the accounting trail. */
export const VOUCHER_PERSONAL_FIELDS = ['buyerEmail', 'recipientName', 'withdrawalName'] as const

/** The day a coupon closed (YYYY-MM-DD), or null while it is open or a refund is still owed. */
export function closedDay(voucher: {
  status: string
  orderedAt: string
  validUntil?: string | null
  redeemedAt?: string | null
  withdrawnAt?: string | null
  refundDueAt?: string | null
  refundedAt?: string | null
}): string | null {
  const day = (value?: string | null) => (value ? vilniusDay(value) : null)
  switch (voucher.status) {
    case 'redeemed':
      return day(voucher.redeemedAt)
    case 'expired':
      return day(voucher.validUntil)
    case 'lapsed':
      return addDays(vilniusDay(voucher.orderedAt), LAPSE_DAYS)
    case 'withdrawn':
      return voucher.refundDueAt ? day(voucher.refundedAt) : day(voucher.withdrawnAt)
    default:
      return null
  }
}
