import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest'
import { getPayload, type Payload } from 'payload'
import configPromise from '@payload-config'
import {
  getHomepageReviewGroups,
  getReviewPageGroups,
  HOMEPAGE_REVIEWS_PER_SPECIALIST,
  REVIEWS_PER_PAGE,
  type ReviewGroup,
} from './reviewQueries'

/**
 * Review queries (spec #43 "Review queries", ticket R3 #48) — integration
 * against the real in-container Postgres, under the default (siauliai) profile
 * where `reviews` is on.
 *
 * The DB also holds the seeded Veneta + Lina, so every assertion is scoped to
 * this file's fixture Specialistai (name prefix `R3 Test —`):
 *
 *   - "Daug"     order 902, active   — 12 published, 2 removed, 1 erased
 *   - "Tuščia"   order 901, active   — no reviews (created after "Daug", ordered
 *                                      before it: proves `order`, not id)
 *   - "Neaktyvi" order 900, inactive — 2 published (must never surface)
 *
 * Dates are far-future (2099) and explicit, so newest-first is deterministic.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const REVIEWS = 'reviews' as any
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const PRACTITIONERS = 'practitioners' as any
const PREFIX = 'R3 Test —'
const TEST_DOMAIN = '@r3-test.example'

let payload: Payload
let manyId: number
let emptyId: number
let inactiveId: number
/** Published review ids of "Daug", newest first. */
let manyPublishedNewestFirst: number[]

/** 2099-01-01 + `day` days, at noon UTC. */
function at(day: number): string {
  return new Date(Date.UTC(2099, 0, 1 + day, 12)).toISOString()
}

async function createPractitioner(name: string, order: number, active: boolean) {
  const media = await payload.find({ collection: 'media', limit: 1, depth: 0 })
  expect(media.totalDocs).toBeGreaterThan(0) // seeded specialist photos
  const doc = await payload.create({
    collection: PRACTITIONERS,
    data: { name: `${PREFIX} ${name}`, photo: media.docs[0].id, order, active },
  })
  return doc.id as number
}

async function createReview(
  practitioner: number,
  day: number,
  status: 'published' | 'removed' | 'erased' = 'published',
) {
  const erased = status === 'erased'
  const doc = await payload.create({
    collection: REVIEWS,
    data: {
      practitioner,
      firstName: erased ? null : `Vardas${day}`,
      surname: erased ? null : 'Žukauskienė',
      email: erased ? null : `r${practitioner}-${day}${TEST_DOMAIN}`,
      text: erased ? null : `Atsiliepimo tekstas, diena ${day}.`,
      status,
      consentAt: at(day),
      consentVersion: 'test',
      createdAt: at(day),
    },
  })
  return doc.id as number
}

async function cleanup() {
  const fixtures = await payload.find({
    collection: PRACTITIONERS,
    where: { name: { like: PREFIX } },
    depth: 0,
    limit: 50,
  })
  const ids = fixtures.docs.map((d) => d.id)
  if (ids.length > 0) {
    // Local API bypasses `access.delete: false` — test cleanup only.
    await payload.delete({ collection: REVIEWS, where: { practitioner: { in: ids } } })
    await payload.delete({ collection: PRACTITIONERS, where: { id: { in: ids } } })
  }
}

/**
 * Top-level queries against `reviews` / `practitioners` made by `run`. Payload
 * resolves `depth` (the photo) through its own internal `find` on `media`, so
 * that one is not counted — it is a single batched lookup per request anyway.
 */
async function countQueries(run: () => Promise<unknown>): Promise<number> {
  const find = vi.spyOn(payload, 'find')
  const count = vi.spyOn(payload, 'count')
  try {
    await run()
    const calls = [...find.mock.calls, ...count.mock.calls] as [{ collection: string }][]
    return calls.filter(([args]) => [REVIEWS, PRACTITIONERS].includes(args.collection)).length
  } finally {
    find.mockRestore()
    count.mockRestore()
  }
}

function fixtureGroups<T extends ReviewGroup>(groups: T[]): T[] {
  return groups.filter((g) => [manyId, emptyId, inactiveId].includes(g.specialist.id))
}

beforeAll(async () => {
  payload = await getPayload({ config: configPromise })
  await cleanup() // leftovers from an aborted run

  manyId = await createPractitioner('Daug', 902, true)
  emptyId = await createPractitioner('Tuščia', 901, true)
  inactiveId = await createPractitioner('Neaktyvi', 900, false)

  const published: { id: number; day: number }[] = []
  for (let day = 1; day <= 12; day++) {
    published.push({ id: await createReview(manyId, day), day })
  }
  // Newer than every published one: if they leaked, they would top the list.
  await createReview(manyId, 20, 'removed')
  await createReview(manyId, 21, 'removed')
  await createReview(manyId, 22, 'erased')
  await createReview(inactiveId, 30)
  await createReview(inactiveId, 31)

  manyPublishedNewestFirst = published.sort((a, b) => b.day - a.day).map((p) => p.id)
}, 60_000)

afterAll(async () => {
  vi.restoreAllMocks()
  await cleanup()
})

describe('getHomepageReviewGroups', () => {
  it('returns active Specialistai only, ordered by practitioners.order', async () => {
    const groups = fixtureGroups(await getHomepageReviewGroups(payload))
    expect(groups.map((g) => g.specialist.id)).toEqual([emptyId, manyId])
  })

  it('orders the whole list by `order` ascending, unset `order` last', async () => {
    const all = await getHomepageReviewGroups(payload)
    const orders = await payload.find({
      collection: PRACTITIONERS,
      where: { id: { in: all.map((g) => g.specialist.id) } },
      depth: 0,
      limit: 100,
    })
    // Other suites' Specialistai may have no `order`; those sort after every set one.
    const orderOf = new Map(
      orders.docs.map((d) => [d.id, (d as { order?: number | null }).order ?? Infinity]),
    )
    const sequence = all.map((g) => orderOf.get(g.specialist.id) ?? Infinity)
    expect(sequence).toEqual([...sequence].sort((a, b) => a - b))
  })

  it('gives each Specialistas her published count and 3 newest published reviews', async () => {
    const [, many] = fixtureGroups(await getHomepageReviewGroups(payload))
    expect(HOMEPAGE_REVIEWS_PER_SPECIALIST).toBe(3)
    expect(many.count).toBe(12)
    expect(many.reviews.map((r) => r.id)).toEqual(manyPublishedNewestFirst.slice(0, 3))
  })

  it('never returns removed or erased reviews', async () => {
    const [, many] = fixtureGroups(await getHomepageReviewGroups(payload))
    for (const r of many.reviews) expect(r.text).toMatch(/^Atsiliepimo tekstas, diena (1[0-2]|[1-9])\.$/)
  })

  it('exposes only the public shape: "Vardas P.", text and date — no surname or email', async () => {
    const [, many] = fixtureGroups(await getHomepageReviewGroups(payload))
    const newest = many.reviews[0]
    expect(newest).toEqual({
      id: manyPublishedNewestFirst[0],
      reviewerName: 'Vardas12 Ž.',
      text: 'Atsiliepimo tekstas, diena 12.',
      createdAt: at(12),
    })
  })

  it('carries the Specialistas name and photo', async () => {
    const [, many] = fixtureGroups(await getHomepageReviewGroups(payload))
    expect(many.specialist.name).toBe(`${PREFIX} Daug`)
    expect(many.specialist.photo?.url).toEqual(expect.any(String))
  })

  it('keeps a Specialistas with no reviews, with count 0', async () => {
    const [empty] = fixtureGroups(await getHomepageReviewGroups(payload))
    expect(empty).toMatchObject({ count: 0, reviews: [] })
  })

  it('uses a fixed number of queries, however many Specialistai there are', async () => {
    const all = await getHomepageReviewGroups(payload)
    expect(all.length).toBeGreaterThanOrEqual(3) // seeded two + fixtures
    expect(await countQueries(() => getHomepageReviewGroups(payload))).toBeLessThanOrEqual(3)
  })
})

describe('getReviewPageGroups', () => {
  it('returns active Specialistai only, ordered by practitioners.order', async () => {
    const groups = fixtureGroups(await getReviewPageGroups(payload))
    expect(groups.map((g) => g.specialist.id)).toEqual([emptyId, manyId])
  })

  it('page 1 holds the 10 newest published reviews', async () => {
    const [, many] = fixtureGroups(await getReviewPageGroups(payload))
    expect(REVIEWS_PER_PAGE).toBe(10)
    expect(many).toMatchObject({ count: 12, page: 1, totalPages: 2 })
    expect(many.reviews.map((r) => r.id)).toEqual(manyPublishedNewestFirst.slice(0, 10))
  })

  it('page 2 holds the remaining (oldest) published reviews only', async () => {
    const [, many] = fixtureGroups(await getReviewPageGroups(payload, { [manyId]: 2 }))
    expect(many).toMatchObject({ page: 2, totalPages: 2 })
    expect(many.reviews.map((r) => r.id)).toEqual(manyPublishedNewestFirst.slice(10))
  })

  it('clamps an out-of-range page to the nearest real page', async () => {
    const [, past] = fixtureGroups(await getReviewPageGroups(payload, { [manyId]: 99 }))
    expect(past.page).toBe(2)
    expect(past.reviews.map((r) => r.id)).toEqual(manyPublishedNewestFirst.slice(10))
    const [, before] = fixtureGroups(await getReviewPageGroups(payload, { [manyId]: 0 }))
    expect(before.page).toBe(1)
    expect(before.reviews).toHaveLength(10)
  })

  it('pages each Specialistas independently', async () => {
    const [empty, many] = fixtureGroups(await getReviewPageGroups(payload, { [manyId]: 2 }))
    expect(many.page).toBe(2)
    expect(empty).toMatchObject({ page: 1, totalPages: 1, count: 0, reviews: [] })
  })

  it('accepts the requested pages as a function of the active Specialistai', async () => {
    let seen: number[] = []
    const groups = fixtureGroups(
      await getReviewPageGroups(payload, (specialists) => {
        seen = specialists.map((s) => s.id)
        return { [manyId]: 2 }
      }),
    )
    expect(seen).toEqual(expect.arrayContaining([manyId, emptyId]))
    expect(seen).not.toContain(inactiveId)
    expect(groups[1]).toMatchObject({ page: 2 })
  })

  it('uses a fixed number of queries, however many Specialistai there are', async () => {
    expect(
      await countQueries(() => getReviewPageGroups(payload, () => ({ [manyId]: 2 }))),
    ).toBeLessThanOrEqual(3)
  })
})
