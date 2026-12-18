import type { Payload } from 'payload'
import { isRemovalReason, isWithinRestoreWindow, mayModerateReview } from './reviewRules'
import { blankReviewContent } from './reviewErasure'
import { hashWithdrawalToken } from './reviews'

/**
 * Review moderation — Pašalinimas (remove), Grąžinimas (restore) and Sutikimo
 * atšaukimas (consent withdrawal). Spec #43 "Moderation module", tickets R4
 * (#49) and R5 (#50); decisions #40 in docs/DECISIONS.md.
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

export type WithdrawConsentResult = { ok: true } | { error: string; status: 404 }

/**
 * The one answer for an unknown, malformed or already-used token — the caller
 * learns nothing about whether a review ever existed.
 */
export const WITHDRAWAL_NOT_FOUND_MESSAGE =
  'Ši nuoroda negalioja arba atsiliepimas jau ištrintas.'

/** Tokens are 43 base64url characters; anything far longer is not one of ours. */
const MAX_TOKEN_LENGTH = 200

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
  // Self-exclusion applies to BOTH grounds (#40): "the reviewer asked me" is
  // exactly the claim a specialist could otherwise use on a review of herself.
  const loaded = await loadForModeration(payload, reviewId, userId)
  if ('error' in loaded) return loaded
  const { review } = loaded

  // R6 (#51): a purged or erased review is a tombstone whose removal ground,
  // date and remover are the moderation evidence; no ground — not even author
  // withdrawal — may overwrite them. Checked after self-exclusion (ground → who
  // → state, as in R4), so a self-excluded admin learns nothing about its state.
  if (review.text == null) {
    return { error: 'Atsiliepimo turinys jau ištrintas — jo pašalinti ar ištrinti nebegalima.', status: 409 }
  }

  // Autoriaus atšaukimas = a staff-handled consent withdrawal (an emailed
  // request): erase at once (→ `erased`), not a 30-day hide. Also valid on a
  // review that is already hidden (`removed`) — withdrawal overrides the hide.
  // The note is not kept: blanking clears `removalNote` with the rest.
  if (reason === 'author_withdrawal') {
    if (review.status !== 'published' && review.status !== 'removed') {
      return { error: `Negalima ištrinti atsiliepimo, kurio būsena „${review.status}“.`, status: 409 }
    }
    const erased = await blankReviewContent(payload, reviewId, {
      status: 'erased',
      removedAt: new Date().toISOString(),
      removedBy: userId,
      removalReason: 'author_withdrawal',
    })
    return { review: erased }
  }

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

/**
 * Sutikimo atšaukimas via the reviewer's emailed link (R5 #50; GDPR Art. 17(1)(b)
 * "without undue delay", Art. 7(3) "as easy as giving consent"). Hashes the raw
 * token, finds the review by its stored hash and erases it at once: `erased`,
 * personal content and the token hash blanked (so the link is single-use),
 * `removedBy` null (the reviewer did it, not staff). No self-exclusion — the
 * token proves the reviewer's mailbox, not a staff login — and no email/AuditLog.
 *
 * Works on a `published` or `removed` (hidden) review. A purged or erased review
 * has no hash any more, so its link falls through to the neutral result, the
 * same one an unknown or malformed token gets.
 */
export async function withdrawConsent(payload: Payload, token: unknown): Promise<WithdrawConsentResult> {
  const notFound = { error: WITHDRAWAL_NOT_FOUND_MESSAGE, status: 404 as const }
  if (typeof token !== 'string') return notFound
  const trimmed = token.trim()
  if (trimmed === '' || trimmed.length > MAX_TOKEN_LENGTH) return notFound

  const found = await payload.find({
    collection: REVIEWS,
    where: {
      and: [
        { withdrawalTokenHash: { equals: hashWithdrawalToken(trimmed) } },
        { status: { in: ['published', 'removed'] } },
      ],
    },
    depth: 0,
    limit: 1,
  })
  const review = found.docs[0] as { id: number } | undefined
  if (!review) return notFound

  await blankReviewContent(payload, review.id, {
    status: 'erased',
    removedAt: new Date().toISOString(),
    removedBy: null,
    removalReason: 'author_withdrawal',
  })
  return { ok: true }
}
