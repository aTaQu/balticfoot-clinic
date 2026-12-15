import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest'
import { getPayload, type Payload } from 'payload'
import configPromise from '@payload-config'
import { REVIEW_PERSONAL_FIELDS, blankReviewContent, blankedPersonalContent } from './reviewErasure'

/**
 * The shared erase helper (spec #43 "Blanking"; R5 #50, reused by R6's purge).
 * Integration against the real in-container Postgres under the default
 * (siauliai) profile, where `reviews` is on.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const REVIEWS = 'reviews' as any
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const PRACTITIONERS = 'practitioners' as any
const TEST_DOMAIN = '@r5-erase-test.example'
const PRACTITIONER_PREFIX = 'R5 Erase Test —'

let payload: Payload
let practitionerId: number
let removerId: number

async function cleanup() {
  // Local API bypasses `access.delete: false` — test cleanup only. Blanked rows
  // have no email any more, so clean up by the throwaway Specialistas instead.
  await payload.delete({ collection: REVIEWS, where: { practitioner: { equals: practitionerId } } })
}

/** A review with every field filled, as if removed by staff with a note. */
async function createFullReview() {
  const doc = await payload.create({
    collection: REVIEWS,
    data: {
      practitioner: practitionerId,
      firstName: 'Rūta',
      surname: 'Žukauskienė',
      email: `ruta${TEST_DOMAIN}`,
      text: 'Labai rūpestinga specialistė, viską aiškiai paaiškino.',
      status: 'removed',
      consentAt: '2026-11-02T10:00:00.000Z',
      consentVersion: 'v-test',
      withdrawalTokenHash: 'a'.repeat(64),
      removedAt: '2026-11-20T08:30:00.000Z',
      removedBy: removerId,
      removalReason: 'spam',
      removalNote: 'Pacientė minėjo grybelį — reklama',
    },
  })
  return doc.id as number
}

async function getReview(id: number) {
  return (await payload.findByID({ collection: REVIEWS, id, depth: 0 })) as Record<string, unknown>
}

beforeAll(async () => {
  payload = await getPayload({ config: configPromise })
  await payload.delete({ collection: 'users', where: { email: { like: TEST_DOMAIN } } })
  const stale = await payload.find({
    collection: PRACTITIONERS,
    where: { name: { like: PRACTITIONER_PREFIX } },
    depth: 0,
  })
  for (const p of stale.docs) {
    await payload.delete({ collection: REVIEWS, where: { practitioner: { equals: p.id } } })
  }
  await payload.delete({ collection: PRACTITIONERS, where: { name: { like: PRACTITIONER_PREFIX } } })

  const media = await payload.find({ collection: 'media', limit: 1, depth: 0 })
  expect(media.totalDocs).toBeGreaterThan(0) // seeded specialist photos
  const practitioner = await payload.create({
    collection: PRACTITIONERS,
    data: { name: `${PRACTITIONER_PREFIX} Veneta`, photo: media.docs[0].id, active: true },
  })
  practitionerId = practitioner.id as number
  const user = await payload.create({
    collection: 'users',
    data: { name: 'R5 remover', email: `remover${TEST_DOMAIN}`, password: 'TestOnly123!', role: 'admin' },
  })
  removerId = user.id as number
})

afterEach(cleanup)

afterAll(async () => {
  await cleanup()
  await payload.delete({ collection: PRACTITIONERS, where: { name: { like: PRACTITIONER_PREFIX } } })
  await payload.delete({ collection: 'users', where: { email: { like: TEST_DOMAIN } } })
})

describe('blankedPersonalContent', () => {
  it('nulls exactly the personal fields named by the spec', () => {
    expect([...REVIEW_PERSONAL_FIELDS].sort()).toEqual(
      ['email', 'firstName', 'removalNote', 'surname', 'text', 'withdrawalTokenHash'].sort(),
    )
    expect(blankedPersonalContent()).toEqual({
      firstName: null,
      surname: null,
      email: null,
      text: null,
      removalNote: null,
      withdrawalTokenHash: null,
    })
  })
})

describe('blankReviewContent', () => {
  it('blanks every personal field and keeps the tombstone fields untouched', async () => {
    const id = await createFullReview()
    const before = await getReview(id)

    const result = await blankReviewContent(payload, id)

    expect(result).toEqual({ id, status: 'removed' })
    const after = await getReview(id)
    for (const field of REVIEW_PERSONAL_FIELDS) expect(after[field] ?? null).toBeNull()
    // Tombstone (R6 purge shape: status stays `removed`).
    expect(after).toMatchObject({
      practitioner: practitionerId,
      status: 'removed',
      removalReason: 'spam',
      removedBy: removerId,
      consentVersion: 'v-test',
    })
    expect(new Date(after.consentAt as string).toISOString()).toBe('2026-11-02T10:00:00.000Z')
    expect(new Date(after.removedAt as string).toISOString()).toBe('2026-11-20T08:30:00.000Z')
    expect(after.createdAt).toBe(before.createdAt)
  })

  it('applies caller-supplied tombstone fields in the same write (withdrawal shape)', async () => {
    const id = await createFullReview()

    const result = await blankReviewContent(payload, id, {
      status: 'erased',
      removedAt: '2026-12-01T12:00:00.000Z',
      removedBy: null,
      removalReason: 'author_withdrawal',
    })

    expect(result).toEqual({ id, status: 'erased' })
    const after = await getReview(id)
    for (const field of REVIEW_PERSONAL_FIELDS) expect(after[field] ?? null).toBeNull()
    expect(after).toMatchObject({
      practitioner: practitionerId,
      status: 'erased',
      removalReason: 'author_withdrawal',
      consentVersion: 'v-test',
    })
    expect(after.removedBy ?? null).toBeNull()
    expect(new Date(after.removedAt as string).toISOString()).toBe('2026-12-01T12:00:00.000Z')
  })

  it('cannot be tricked into keeping a personal field via the tombstone argument', async () => {
    const id = await createFullReview()
    await blankReviewContent(payload, id, { text: 'keep me' } as never)
    expect((await getReview(id)).text ?? null).toBeNull()
  })
})
