import { createHash, randomBytes } from 'node:crypto'
import type { Payload } from 'payload'
import { SITE_URL } from './constants'
import { sendEmail } from './notifications/email'
import {
  REVIEW_CONSENT_VERSION,
  formatReviewerName,
  validateReviewInput,
  type ReviewFieldErrors,
  type ReviewInput,
} from './reviewRules'

/**
 * Review submission (Atsiliepimai) — spec #43 "Review submission module",
 * ticket R2 (#47); decisions #40/#41 in docs/DECISIONS.md.
 *
 * Same shape as `createBooking`: a pure-ish function over a `Payload` instance
 * returning a result union, so the route stays thin and the logic is
 * integration-testable without HTTP. Creates through the local API, which is the
 * ONLY way a review comes into existence (the collection denies create through
 * Payload's access-controlled API).
 */

// `reviews` / `practitioners` are absent from CollectionSlug until types regenerate.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const REVIEWS = 'reviews' as any
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const PRACTITIONERS = 'practitioners' as any

export interface SubmitReviewInput extends ReviewInput {
  /** Hidden form field. Humans leave it empty; a filled one marks a bot. */
  honeypot?: string
}

export type SubmitReviewResult =
  /** `id` is null for a silently dropped (honeypot) submission. */
  | { review: { id: number | string | null } }
  | { error: string; status: 400 | 404 | 409; fieldErrors?: ReviewFieldErrors }

export const DUPLICATE_REVIEW_MESSAGE =
  'Jau palikote atsiliepimą apie šią specialistę. Norėdami jį pakeisti, atšaukite ' +
  'sutikimą (nuoroda el. laiške) ir parašykite naują.'

/** SHA-256 (hex) of a withdrawal token — the only form that is ever stored. */
export function hashWithdrawalToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

/**
 * A random, opaque, single-use withdrawal token (256 bits, URL-safe) and its
 * hash. The raw token goes only into the reviewer's email; the row keeps the
 * hash, so a database leak cannot be turned into withdrawal links.
 */
export function generateWithdrawalToken(): { token: string; hash: string } {
  const token = randomBytes(32).toString('base64url')
  return { token, hash: hashWithdrawalToken(token) }
}

/** Path of the withdrawal page (R5 #50) that the receipt email links to. */
export const WITHDRAWAL_PATH = '/atsiliepimai/atsaukti-sutikima'

/**
 * The reviewer's Sutikimo atšaukimas link. The raw token sits in the URL
 * FRAGMENT: browsers never send it to the server on GET, so it stays out of
 * access logs and Referer headers, and a link-preview fetch cannot act on it.
 * The page reads it client-side and POSTs it to `/api/reviews/withdraw` only
 * when the reviewer confirms.
 */
export function withdrawalUrl(token: string): string {
  return `${SITE_URL}${WITHDRAWAL_PATH}#${token}`
}

/** Practitioner ids are Postgres serials; anything else cannot match. */
function parsePractitionerId(value: string | number): number | null {
  const n = typeof value === 'number' ? value : /^\d+$/.test(value.trim()) ? Number(value) : NaN
  return Number.isSafeInteger(n) && n > 0 && n <= 2_147_483_647 ? n : null
}

export async function submitReview(
  payload: Payload,
  input: SubmitReviewInput,
): Promise<SubmitReviewResult> {
  // 1. Honeypot → look successful to the bot, store and send nothing.
  if (input.honeypot && input.honeypot.trim() !== '') return { review: { id: null } }

  // 2. Input rules (the same module the form uses).
  const validation = validateReviewInput(input)
  if (!validation.ok) {
    return { error: 'Patikrinkite formos laukus.', status: 400, fieldErrors: validation.errors }
  }
  const { firstName, surname, email, text } = validation.value

  // 3. The Specialistas must exist and be active.
  const practitionerId = parsePractitionerId(validation.value.practitioner)
  const notFound = { error: 'Pasirinkta specialistė nerasta.', status: 404 as const }
  if (practitionerId == null) return notFound
  const practitioners = await payload.find({
    collection: PRACTITIONERS,
    where: { and: [{ id: { equals: practitionerId } }, { active: { equals: true } }] },
    depth: 0,
    limit: 1,
  })
  const practitioner = practitioners.docs[0] as { id: number; name: string } | undefined
  if (!practitioner) return notFound

  // 4. One PUBLISHED review per (normalised) email per Specialistas (#41). The
  //    email is stored normalised, so plain equality is case-insensitive. A
  //    removed/erased review does not block a new one.
  const existing = await payload.count({
    collection: REVIEWS,
    where: {
      and: [
        { practitioner: { equals: practitionerId } },
        { status: { equals: 'published' } },
        { email: { equals: email } },
      ],
    },
  })
  if (existing.totalDocs > 0) return { error: DUPLICATE_REVIEW_MESSAGE, status: 409 }

  // 5. Publish immediately (#41: no double opt-in), with the consent record.
  //    Only the token's hash is stored; the raw token goes into the receipt.
  const { token, hash: withdrawalTokenHash } = generateWithdrawalToken()
  const review = await payload.create({
    collection: REVIEWS,
    overrideAccess: true,
    data: {
      practitioner: practitionerId,
      firstName,
      surname,
      email,
      text,
      status: 'published',
      consentAt: new Date().toISOString(),
      consentVersion: REVIEW_CONSENT_VERSION,
      withdrawalTokenHash,
    },
  })

  // 6. Fire-and-forget emails. sendEmail never throws.
  const settings = await payload.findGlobal({ slug: 'clinic-settings' })

  //    Receipt to the reviewer with the single-use withdrawal link (R5 #50).
  void sendEmail('review-published', email, {
    reviewerFirstName: firstName,
    practitionerName: practitioner.name,
    text,
    withdrawalUrl: withdrawalUrl(token),
    clinicEmail: settings.email,
  })

  //    Owner alert (#40).
  for (const recipient of settings.notificationEmails) {
    void sendEmail('new-review-alert', recipient.email, {
      practitionerName: practitioner.name,
      reviewerName: formatReviewerName(firstName, surname),
      text,
      adminUrl: `${SITE_URL}/admin/collections/reviews/${review.id}`,
    })
  }

  return { review: { id: review.id } }
}
