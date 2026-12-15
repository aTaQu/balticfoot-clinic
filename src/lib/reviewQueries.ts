import type { Payload } from 'payload'
import { formatReviewerName } from './reviewRules'

/**
 * Public review queries (Atsiliepimai) — spec #43 "Review queries", ticket R3
 * (#48); display decisions #42 in docs/DECISIONS.md.
 *
 * The only read path the public site uses. Three rules hold for both shapes:
 *
 * - **Published only.** `removed` and `erased` reviews never leave this module.
 * - **Active Specialistai only**, in `practitioners.order` (then id), each kept
 *   even with zero reviews (#42: "never silently absent").
 * - **Newest first, nothing featured.** `createdAt` desc, id desc as a tiebreak.
 *
 * **Batched: a fixed 3 queries however many Specialistai there are.**
 *   1. active practitioners (depth 1, for the photo);
 *   2. a lightweight index of ALL their published reviews — id, practitioner,
 *      createdAt only — from which counts and each Specialistas' page are
 *      computed in memory;
 *   3. the full public fields of just the reviews to show (≤ 3 or ≤ 10 each).
 * Payload has no group-by / per-partition limit, so the index is how counts and
 * top-N come out of one query without pulling every review's text. At a single
 * clinic's scale (hundreds of reviews over years) the index is a few KB.
 *
 * The returned shape is public-safe by construction: name is pre-formatted as
 * "Vardas P." and surname / email / consent / moderation fields are never read.
 */

// `reviews` / `practitioners` are profile-gated slugs; keep the local casts.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const REVIEWS = 'reviews' as any
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const PRACTITIONERS = 'practitioners' as any

export const HOMEPAGE_REVIEWS_PER_SPECIALIST = 3
export const REVIEWS_PER_PAGE = 10

export interface ReviewSpecialist {
  id: number
  name: string
  photo: { url: string; alt: string } | null
}

export interface PublicReview {
  id: number
  /** "Vardas P." */
  reviewerName: string
  text: string
  /** ISO timestamp; display as month + year (`formatMonthYearLT`). */
  createdAt: string
}

export interface ReviewGroup {
  specialist: ReviewSpecialist
  /** Published reviews about her, in total. */
  count: number
  reviews: PublicReview[]
}

export interface ReviewPageGroup extends ReviewGroup {
  /** The page actually shown, clamped to `1..totalPages`. */
  page: number
  /** At least 1, so an empty group still has "page 1 of 1". */
  totalPages: number
}

interface PractitionerDoc {
  id: number
  name: string
  order?: number | null
  photo?: { url?: string | null; alt?: string | null } | number | null
}

interface IndexEntry {
  id: number
  practitioner: number
  createdAt: string
}

interface ReviewDoc {
  id: number
  firstName?: string | null
  surname?: string | null
  text?: string | null
  createdAt: string
}

/** Active Specialistai in display order (`order` asc, unset last, then id). */
async function activeSpecialists(payload: Payload): Promise<ReviewSpecialist[]> {
  const result = await payload.find({
    collection: PRACTITIONERS,
    where: { active: { equals: true } },
    // Only what the group header needs; `select` also keeps depth 1 from
    // populating the `user` relation.
    select: { name: true, order: true, photo: true },
    depth: 1,
    pagination: false,
  })
  const docs = result.docs as unknown as PractitionerDoc[]
  const orderKey = (d: PractitionerDoc) => d.order ?? Number.POSITIVE_INFINITY
  return [...docs]
    .sort((a, b) => orderKey(a) - orderKey(b) || a.id - b.id)
    .map((d) => {
      const photo = typeof d.photo === 'object' && d.photo?.url ? d.photo : null
      return {
        id: d.id,
        name: d.name,
        photo: photo ? { url: photo.url as string, alt: photo.alt || d.name } : null,
      }
    })
}

/** Published reviews of the given Specialistai, grouped by her id, newest first. */
async function publishedIndex(
  payload: Payload,
  specialistIds: number[],
): Promise<Map<number, IndexEntry[]>> {
  const byPractitioner = new Map<number, IndexEntry[]>(specialistIds.map((id) => [id, []]))
  if (specialistIds.length === 0) return byPractitioner

  const result = await payload.find({
    collection: REVIEWS,
    where: {
      and: [{ status: { equals: 'published' } }, { practitioner: { in: specialistIds } }],
    },
    select: { practitioner: true, createdAt: true },
    depth: 0,
    pagination: false,
  })
  const entries = result.docs as unknown as IndexEntry[]
  entries.sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id)
  for (const entry of entries) byPractitioner.get(entry.practitioner)?.push(entry)
  return byPractitioner
}

/** Full public fields for the chosen review ids, keyed by id. */
async function hydrate(payload: Payload, ids: number[]): Promise<Map<number, PublicReview>> {
  if (ids.length === 0) return new Map()
  const result = await payload.find({
    collection: REVIEWS,
    // Re-assert `published`: a review removed between the two reads stays hidden.
    where: { and: [{ id: { in: ids } }, { status: { equals: 'published' } }] },
    select: { firstName: true, surname: true, text: true, createdAt: true },
    depth: 0,
    pagination: false,
  })
  const docs = result.docs as unknown as ReviewDoc[]
  return new Map(
    docs.map((d) => [
      d.id,
      {
        id: d.id,
        reviewerName: formatReviewerName(d.firstName ?? '', d.surname ?? ''),
        text: d.text ?? '',
        createdAt: d.createdAt,
      },
    ]),
  )
}

/** Picks each group's slice from the index, then hydrates all slices in one query. */
async function buildGroups<T>(
  payload: Payload,
  slice: (
    specialist: ReviewSpecialist,
    entries: IndexEntry[],
    specialists: ReviewSpecialist[],
  ) => { entries: IndexEntry[]; extra: T },
): Promise<(ReviewGroup & T)[]> {
  const specialists = await activeSpecialists(payload)
  const index = await publishedIndex(
    payload,
    specialists.map((s) => s.id),
  )
  const picked = specialists.map((specialist) => {
    const all = index.get(specialist.id) ?? []
    return { specialist, count: all.length, ...slice(specialist, all, specialists) }
  })
  const reviews = await hydrate(
    payload,
    picked.flatMap((p) => p.entries.map((e) => e.id)),
  )
  return picked.map(({ specialist, count, entries, extra }) => ({
    specialist,
    count,
    reviews: entries.flatMap((e) => reviews.get(e.id) ?? []),
    ...extra,
  }))
}

/**
 * Homepage groups: every active Specialistas with her published count and her
 * 3 newest published reviews.
 */
export async function getHomepageReviewGroups(payload: Payload): Promise<ReviewGroup[]> {
  return buildGroups(payload, (_, entries) => ({
    entries: entries.slice(0, HOMEPAGE_REVIEWS_PER_SPECIALIST),
    extra: {},
  }))
}

/** Requested page per Specialistas id — or a function deriving it from the Specialistai. */
export type RequestedPages =
  | Record<number, number>
  | ((specialists: ReviewSpecialist[]) => Record<number, number>)

/**
 * `/atsiliepimai` groups: every active Specialistas with one page of 10 of her
 * published reviews. `pages` maps a Specialistas id to the requested page
 * (default 1); each is clamped to `1..totalPages` independently.
 *
 * `pages` may be a function of the active Specialistai: the page's URL params
 * are keyed by name (`?veneta=2`), which is only known once they are loaded,
 * and this keeps it to the same 3 queries.
 */
export async function getReviewPageGroups(
  payload: Payload,
  pages: RequestedPages = {},
): Promise<ReviewPageGroup[]> {
  let requestedPages: Record<number, number> | null = typeof pages === 'function' ? null : pages
  return buildGroups(payload, (specialist, entries, specialists) => {
    requestedPages ??= (pages as (s: ReviewSpecialist[]) => Record<number, number>)(specialists)
    const totalPages = Math.max(1, Math.ceil(entries.length / REVIEWS_PER_PAGE))
    const requested = requestedPages[specialist.id] ?? 1
    const page = Math.min(Math.max(1, Math.trunc(requested) || 1), totalPages)
    const start = (page - 1) * REVIEWS_PER_PAGE
    return {
      entries: entries.slice(start, start + REVIEWS_PER_PAGE),
      extra: { page, totalPages },
    }
  })
}
