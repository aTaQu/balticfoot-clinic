import type { Payload } from 'payload'
import { REVIEW_PERSONAL_FIELDS, blankReviewContent } from './reviewErasure'
import { REVIEW_RESTORE_WINDOW_DAYS } from './reviewRules'

/**
 * The 30-day purge of removed reviews — spec #43 "Purge", ticket R6 (#51);
 * decisions #40 in docs/DECISIONS.md. Run daily by the retention cron.
 *
 * A `removed` review whose `removedAt` is more than 30 days ago has its personal
 * content blanked by the shared `blankReviewContent` (R5's helper, so the field
 * list lives in one place). The row stays `removed` and is kept indefinitely as
 * a tombstone: Specialistas, dates, ground, who removed it, consent log.
 *
 * The cutoff is the restore window itself (`REVIEW_RESTORE_WINDOW_DAYS`), so a
 * review is purged only once it can no longer be restored — the two can't drift.
 */

// `reviews` is absent from CollectionSlug until types regenerate.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const REVIEWS = 'reviews' as any
const DAY_MS = 24 * 60 * 60 * 1000

/** Blanks every review removed more than 30 days before `now`. Returns how many were purged. */
export async function purgeRemovedReviews(payload: Payload, now: Date = new Date()): Promise<number> {
  const cutoff = new Date(now.getTime() - REVIEW_RESTORE_WINDOW_DAYS * DAY_MS).toISOString()

  const due = await payload.find({
    collection: REVIEWS,
    where: {
      and: [
        { status: { equals: 'removed' } },
        { removedAt: { less_than: cutoff } },
        // Only rows that still hold personal content, so a tombstone is counted once.
        { or: REVIEW_PERSONAL_FIELDS.map((field) => ({ [field]: { exists: true } })) },
      ],
    },
    pagination: false,
    depth: 0,
    overrideAccess: true,
  })

  for (const review of due.docs) {
    await blankReviewContent(payload, review.id as number)
  }
  return due.docs.length
}
