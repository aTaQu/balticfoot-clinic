/**
 * Review input rules (Atsiliepimai) — spec #43 "Review input rules", ticket R2
 * (#47); decisions #41 in docs/DECISIONS.md.
 *
 * Pure and dependency-free, so the public form (client-side hints) and
 * `submitReview` (the authority) apply exactly the same rules. Also home to the
 * consent wording and its version: the form renders these texts verbatim and the
 * stored `consentVersion` names which wording the reviewer agreed to, so the two
 * can never drift apart.
 */

export const REVIEW_TEXT_MIN = 20
export const REVIEW_TEXT_MAX = 1000

/**
 * Version of the consent wording below. **Bump it whenever either text
 * changes** — every stored review records the version its author agreed to
 * (`reviews.consentVersion`), and the tombstone keeps it indefinitely.
 *
 * ⚠️ DRAFT wording — pending the lawyer launch gate (R8, #52).
 */
export const REVIEW_CONSENT_VERSION = '2026-12-15'

export const REVIEW_CONSENT_TEXTS = {
  /** Explicit consent to publishing the review and the health data in it (GDPR Art. 9(2)(a)). */
  consentPublish:
    'Sutinku, kad mano atsiliepimas ir jame esanti informacija apie mano sveikatą būtų ' +
    'paskelbti šioje svetainėje, nurodant tik mano vardą ir pavardės pirmąją raidę ' +
    '(„Vardas P.“). Sutikimą galiu bet kada atšaukti el. laiške gauta nuoroda — tada ' +
    'atsiliepimas iškart ištrinamas.',
  /** Self-declaration: 18+ and treated by this specialist. Not verified (UCPD 23b). */
  consentDeclaration: 'Man 18 ar daugiau metų ir lankiausi pas šią specialistę.',
} as const

/** The six neutral removal grounds (#40). Used by the schema now and by R4's removal action. */
export const REVIEW_REMOVAL_REASONS = [
  { value: 'fake', label: 'Netikras / ne paciento' },
  { value: 'spam', label: 'Šlamštas / reklama' },
  { value: 'offensive', label: 'Įžeidžianti kalba' },
  { value: 'unlawful', label: 'Šmeižtas / neteisėtas turinys' },
  { value: 'third_party_data', label: 'Trečiųjų asmenų duomenys' },
  { value: 'author_withdrawal', label: 'Autoriaus atšaukimas' },
] as const

export type ReviewRemovalReason = (typeof REVIEW_REMOVAL_REASONS)[number]['value']

export function isRemovalReason(value: unknown): value is ReviewRemovalReason {
  return REVIEW_REMOVAL_REASONS.some((r) => r.value === value)
}

// --- Moderation rules (R4 #49; decisions #40) -------------------------------
// Pure, so the moderation module (the authority) and the admin `ReviewActions`
// component (which only hides buttons) apply exactly the same rules.

/** A removed review can be restored (Grąžinti) for this long; R6 purges it after. */
export const REVIEW_RESTORE_WINDOW_DAYS = 30
const RESTORE_WINDOW_MS = REVIEW_RESTORE_WINDOW_DAYS * 24 * 60 * 60 * 1000

/** True while `now` is less than 30 days after `removedAt`. A missing/invalid date is outside. */
export function isWithinRestoreWindow(
  removedAt: string | Date | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!removedAt) return false
  const t = new Date(removedAt).getTime()
  if (Number.isNaN(t)) return false
  return now.getTime() < t + RESTORE_WINDOW_MS
}

/**
 * The self-exclusion rule (#40): any `admin` may remove or restore a review,
 * except one about the Specialistas linked to her own login
 * (`practitioners.user`). Non-admins never may.
 */
export function mayModerateReview(args: {
  role: string | null | undefined
  userId: number | string
  practitionerUserId: number | string | null | undefined
}): boolean {
  if (args.role !== 'admin') return false
  if (args.practitionerUserId == null) return true
  return String(args.practitionerUserId) !== String(args.userId)
}

export const REVIEW_STATUSES = [
  { value: 'published', label: 'Paskelbtas' },
  { value: 'removed', label: 'Pašalintas' },
  { value: 'erased', label: 'Ištrintas' },
] as const

export type ReviewStatus = (typeof REVIEW_STATUSES)[number]['value']

/** What the form submits (and `submitReview` receives), before validation. */
export interface ReviewInput {
  practitioner: string | number | null | undefined
  firstName: string
  surname: string
  email: string
  text: string
  consentPublish: boolean
  consentDeclaration: boolean
}

export type ReviewField = keyof ReviewInput
export type ReviewFieldErrors = Partial<Record<ReviewField, string>>

/** Validated, normalised input: trimmed strings, lowercased email. */
export interface ValidReviewInput {
  practitioner: string | number
  firstName: string
  surname: string
  email: string
  text: string
}

export type ReviewValidationResult =
  | { ok: true; value: ValidReviewInput }
  | { ok: false; errors: ReviewFieldErrors }

/**
 * TLDs that make a bare `label.tld` count as a link. An allow-list (rather than
 * "any letters after a dot") is what keeps ordinary Lithuanian text — a missing
 * space after a full stop ("specialistė.Labai"), abbreviations ("t.y.", "pvz.",
 * "d.d.") — from being flagged. Deliberately excludes TLDs that are common
 * Lithuanian words: `ir` ("and"), `it` ("like"), `pro` ("through").
 */
const LINK_TLDS = [
  'lt', 'lv', 'ee', 'pl', 'ru', 'by', 'ua', 'de', 'uk', 'eu', 'us',
  'com', 'net', 'org', 'info', 'biz', 'io', 'co', 'me', 'app', 'dev',
  'xyz', 'online', 'site', 'shop', 'store', 'top', 'club', 'live', 'link',
]

// `[\p{L}\p{N}-]` instead of `\w`: JS `\b`/`\w` treat ą/č/ž as non-word chars.
const URL_SCHEME = /\b(?:https?|ftp):\/\//i
const WWW = /(?<![\p{L}\p{N}])www\./iu
const BARE_DOMAIN = new RegExp(
  `(?<![\\p{L}\\p{N}-])[\\p{L}\\p{N}-]+(?:\\.[\\p{L}\\p{N}-]+)*\\.(?:${LINK_TLDS.join('|')})(?![\\p{L}\\p{N}])`,
  'iu',
)

/** True when the text holds a URL, a `www.` address or a bare domain (incl. one in an email address). */
export function containsLink(text: string): boolean {
  return URL_SCHEME.test(text) || WWW.test(text) || BARE_DOMAIN.test(text)
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function normaliseReviewEmail(email: string): string {
  return email.trim().toLowerCase()
}

/** Character count in code points, so "ž" counts once. */
function length(s: string): number {
  return [...s].length
}

export function validateReviewInput(input: ReviewInput): ReviewValidationResult {
  const errors: ReviewFieldErrors = {}
  const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '')

  const firstName = str(input.firstName)
  const surname = str(input.surname)
  const email = normaliseReviewEmail(str(input.email))
  const text = str(input.text)
  const practitioner = input.practitioner

  if (practitioner == null || practitioner === '') errors.practitioner = 'Pasirinkite specialistę.'
  if (!firstName) errors.firstName = 'Įrašykite vardą.'
  if (!surname) errors.surname = 'Įrašykite pavardę.'

  if (!email) errors.email = 'Įrašykite el. pašto adresą.'
  else if (!EMAIL.test(email)) errors.email = 'Neteisingas el. pašto adresas.'

  if (!text) errors.text = 'Parašykite atsiliepimą.'
  else if (length(text) < REVIEW_TEXT_MIN)
    errors.text = `Atsiliepimas per trumpas — parašykite bent ${REVIEW_TEXT_MIN} simbolių.`
  else if (length(text) > REVIEW_TEXT_MAX)
    errors.text = `Atsiliepimas per ilgas — ne daugiau kaip ${REVIEW_TEXT_MAX} simbolių.`
  else if (containsLink(text))
    errors.text = 'Atsiliepime negali būti nuorodų ar interneto adresų.'

  if (input.consentPublish !== true)
    errors.consentPublish = 'Be sutikimo atsiliepimo paskelbti negalime.'
  if (input.consentDeclaration !== true)
    errors.consentDeclaration = 'Patvirtinkite, kad jums 18 ar daugiau metų ir lankėtės pas šią specialistę.'

  if (Object.keys(errors).length > 0) return { ok: false, errors }
  return {
    ok: true,
    value: { practitioner: practitioner as string | number, firstName, surname, email, text },
  }
}

/**
 * Public reviewer name: "<FirstName> <S>." (#41 — always first name + surname
 * initial, never the full surname). Shared by the homepage, the reviews page and
 * the alert email. The initial is the first code point, upper-cased with
 * Lithuanian rules ("žukauskas" → "Ž.").
 */
export function formatReviewerName(firstName: string, surname: string | null | undefined): string {
  const first = firstName.trim()
  const initial = [...(surname ?? '').trim()][0]
  return initial ? `${first} ${initial.toLocaleUpperCase('lt')}.` : first
}
