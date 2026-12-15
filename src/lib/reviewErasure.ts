import type { Payload } from 'payload'

/**
 * Blanking a review down to its tombstone — spec #43 "Blanking"; decisions #40
 * in docs/DECISIONS.md. One helper shared by every path that erases a review's
 * personal content:
 * - consent withdrawal (R5 #50): the reviewer's emailed link, and staff removal
 *   on the *autoriaus atšaukimas* ground — both erase at once (→ `erased`);
 * - the 30-day purge (R6) of `removed` reviews — the status stays `removed`.
 *
 * What is blanked: the reviewer's name, surname, email, the review text, the
 * staff removal note (staff may have typed personal details into it) and the
 * withdrawal-token hash (so a used link can never match again).
 *
 * What the tombstone keeps: the Specialistas, the dates (`createdAt`,
 * `removedAt`, `restoredAt`), `status`, `removalReason`, `removedBy`,
 * `consentAt` and `consentVersion` — #38's minimal log without the text, the
 * clinic's evidence that moderation is neutral. Tombstones are kept indefinitely.
 */

// `reviews` is absent from CollectionSlug until types regenerate.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const REVIEWS = 'reviews' as any

/** Every column that holds the reviewer's personal content. */
export const REVIEW_PERSONAL_FIELDS = [
  'firstName',
  'surname',
  'email',
  'text',
  'removalNote',
  'withdrawalTokenHash',
] as const

export type ReviewPersonalField = (typeof REVIEW_PERSONAL_FIELDS)[number]

/**
 * Tombstone fields the caller may set in the same write as the blanking (so a
 * review is never left half-erased): e.g. `status: 'erased'` + `removedAt` +
 * `removalReason` for a withdrawal. Personal fields cannot be passed here.
 */
export interface ReviewTombstoneUpdate {
  status?: 'removed' | 'erased'
  removedAt?: string
  removedBy?: number | null
  removalReason?: string
}

/** The data that blanks every personal field (pure — no I/O). */
export function blankedPersonalContent(): Record<ReviewPersonalField, null> {
  return Object.fromEntries(REVIEW_PERSONAL_FIELDS.map((f) => [f, null])) as Record<
    ReviewPersonalField,
    null
  >
}

/**
 * Blanks the review's personal content in ONE local-API write (access bypassed
 * — the collection denies every update through Payload's API), together with
 * any tombstone fields the caller passes. Throws if the review does not exist;
 * callers look the review up first.
 */
export async function blankReviewContent(
  payload: Payload,
  reviewId: number,
  tombstone: ReviewTombstoneUpdate = {},
): Promise<{ id: number; status: string }> {
  const updated = await payload.update({
    collection: REVIEWS,
    id: reviewId,
    overrideAccess: true,
    depth: 0,
    data: { ...tombstone, ...blankedPersonalContent() },
  })
  return { id: updated.id as number, status: updated.status as string }
}
