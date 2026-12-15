import type { Payload } from 'payload'
import { isRemovalReason, isWithinRestoreWindow, mayModerateReview } from './reviewRules'

/**
 * Review moderation — Pašalinimas (remove) and Grąžinimas (restore). Spec #43
 * "Moderation module", ticket R4 (#49); decisions #40 in docs/DECISIONS.md.
 *
 * Same shape as `bookingActions`: functions over a `Payload` instance returning a
 * result union, so the admin routes stay thin. Writes through the local API —
 * the `reviews` collection denies every update through Payload's
 * access-controlled API, so these functions are the only way status and the
 * removal/restore fields change (besides R5's withdrawal and R6's purge).
 *
 * Deliberately NO AuditLog rows (AuditLog stays booking-only; the removal
 * metadata on the review row — the future tombstone — is the record) and NO
 * emails (#40: removal and restore are silent).
 */

// `reviews` / `practitioners` are absent from CollectionSlug until types regenerate.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const REVIEWS = 'reviews' as any
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const PRACTITIONERS = 'practitioners' as any

export type ReviewModerationResult =
  | { review: { id: number; status: string } }
  | { error: string; status: 400 | 403 | 404 | 409 }

interface ReviewRow {
  id: number
  status: string
  practitioner: number | { id: number } | null
  removedAt?: string | null
  text?: string | null
}

const relId = (v: unknown): number | null =>
  v == null ? null : typeof v === 'object' ? ((v as { id: number }).id ?? null) : (v as number)

type Loaded = { review: ReviewRow } | { error: string; status: 403 | 404 }

/**
 * Loads the review and enforces who may act on it: the acting user must be an
 * `admin` and must not be the login linked to the reviewed Specialistas.
 */
async function loadForModeration(payload: Payload, reviewId: number, userId: number): Promise<Loaded> {
  let review: ReviewRow | null
  try {
    review = (await payload.findByID({ collection: REVIEWS, id: reviewId, depth: 0 })) as ReviewRow
  } catch {
    return { error: 'Atsiliepimas nerastas', status: 404 }
  }
  if (!review) return { error: 'Atsiliepimas nerastas', status: 404 }

  let role: string | undefined
  try {
    const user = await payload.findByID({ collection: 'users', id: userId, depth: 0 })
    role = (user as { role?: string }).role
  } catch {
    role = undefined
  }

  const practitionerId = relId(review.practitioner)
  let practitionerUserId: number | null = null
  if (practitionerId != null) {
    try {
      const practitioner = await payload.findByID({ collection: PRACTITIONERS, id: practitionerId, depth: 0 })
      practitionerUserId = relId((practitioner as { user?: unknown }).user)
    } catch {
      practitionerUserId = null
    }
  }

  if (!mayModerateReview({ role, userId, practitionerUserId })) {
    return {
      error:
        role === 'admin'
          ? 'Negalite šalinti ar grąžinti atsiliepimų apie save.'
          : 'Atsiliepimus šalinti ar grąžinti gali tik administratorius.',
      status: 403,
    }
  }
  return { review }
}

export async function removeReview(
  payload: Payload,
  reviewId: number,
  userId: number,
  reason: string,
  note?: string | null,
): Promise<ReviewModerationResult> {
  if (!isRemovalReason(reason)) {
    return { error: 'Pasirinkite vieną iš nustatytų pašalinimo pagrindų.', status: 400 }
  }
  // Consent withdrawal erases immediately (→ `erased`); that path arrives with
  // R5 (#50). Until then it is refused rather than mis-handled as a 30-day hide.
  if (reason === 'author_withdrawal') {
    return { error: 'Autoriaus atšaukimas dar nepalaikomas.', status: 400 }
  }

  const loaded = await loadForModeration(payload, reviewId, userId)
  if ('error' in loaded) return loaded
  const { review } = loaded

  if (review.status !== 'published') {
    return { error: `Negalima pašalinti atsiliepimo, kurio būsena „${review.status}“.`, status: 409 }
  }

  const trimmedNote = typeof note === 'string' ? note.trim() : ''
  const updated = await payload.update({
    collection: REVIEWS,
    id: reviewId,
    overrideAccess: true,
    data: {
      status: 'removed',
      removedAt: new Date().toISOString(),
      removedBy: userId,
      removalReason: reason,
      removalNote: trimmedNote || null,
    },
  })

  return { review: { id: updated.id as number, status: updated.status as string } }
}

export async function restoreReview(
  payload: Payload,
  reviewId: number,
  userId: number,
): Promise<ReviewModerationResult> {
  const loaded = await loadForModeration(payload, reviewId, userId)
  if ('error' in loaded) return loaded
  const { review } = loaded

  if (review.status !== 'removed') {
    return { error: `Negalima grąžinti atsiliepimo, kurio būsena „${review.status}“.`, status: 409 }
  }
  // R6 (#51): a purged review is a tombstone with its content blanked; restoring
  // it would publish an empty review. The window check below already refuses it
  // (purge only runs past the window) — this makes it structural.
  if (review.text == null) {
    return { error: 'Atsiliepimo turinys jau ištrintas — jo grąžinti nebegalima.', status: 409 }
  }
  if (!isWithinRestoreWindow(review.removedAt)) {
    return { error: 'Grąžinimo laikotarpis (30 d.) jau baigėsi.', status: 409 }
  }

  // #40: restore clears the removal fields and records the restore.
  const updated = await payload.update({
    collection: REVIEWS,
    id: reviewId,
    overrideAccess: true,
    data: {
      status: 'published',
      removedAt: null,
      removedBy: null,
      removalReason: null,
      removalNote: null,
      restoredAt: new Date().toISOString(),
      restoredBy: userId,
    },
  })

  return { review: { id: updated.id as number, status: updated.status as string } }
}
