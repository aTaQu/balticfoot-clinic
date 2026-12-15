import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest'
import { getPayload, type Payload } from 'payload'
import configPromise from '@payload-config'
import * as emailMod from './notifications/email'
import { removeReview, restoreReview } from './reviewModeration'
import { REVIEW_RESTORE_WINDOW_DAYS } from './reviewRules'

/**
 * Review moderation — Pašalinimas / Grąžinimas (spec #43 "Moderation module",
 * ticket R4 #49; decisions #40 in docs/DECISIONS.md). Integration against the
 * real in-container Postgres under the default (siauliai) profile, where
 * `reviews` is on.
 *
 * Fixtures (all throwaway, cleaned up exactly by their markers):
 * - `self`  — an admin whose login is linked to the reviewed Specialistas;
 * - `other` — a different admin (may moderate reviews of `self`'s Specialistas);
 * - `staff` — a non-admin login (may not moderate at all);
 * - one Specialistas linked to `self`, plus one with no login link.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const REVIEWS = 'reviews' as any
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const PRACTITIONERS = 'practitioners' as any
const TEST_DOMAIN = '@r4-test.example'
const PRACTITIONER_PREFIX = 'R4 Test —'
const DAY_MS = 24 * 60 * 60 * 1000

let payload: Payload
let selfId: number
let otherId: number
let staffId: number
let ownPractitionerId: number
let unlinkedPractitionerId: number

async function createUser(local: string, role: 'admin' | 'staff') {
  const user = await payload.create({
    collection: 'users',
    data: { name: `R4 ${local}`, email: `${local}${TEST_DOMAIN}`, password: 'TestOnly123!', role },
  })
  return user.id as number
}

async function createPractitioner(name: string, user: number | null) {
  const media = await payload.find({ collection: 'media', limit: 1, depth: 0 })
  expect(media.totalDocs).toBeGreaterThan(0) // seeded specialist photos
  const doc = await payload.create({
    collection: PRACTITIONERS,
    data: { name: `${PRACTITIONER_PREFIX} ${name}`, photo: media.docs[0].id, active: true, user },
  })
  return doc.id as number
}

async function createReview(practitioner: number, local = 'ruta') {
  const doc = await payload.create({
    collection: REVIEWS,
    data: {
      practitioner,
      firstName: 'Rūta',
      surname: 'Žukauskienė',
      email: `${local}${TEST_DOMAIN}`,
      text: 'Labai rūpestinga specialistė, viską aiškiai paaiškino.',
      status: 'published',
      consentAt: new Date().toISOString(),
      consentVersion: 'test',
    },
  })
  return doc.id as number
}

async function getReview(id: number) {
  return (await payload.findByID({ collection: REVIEWS, id, depth: 0 })) as Record<string, unknown>
}

/** Backdates a removal, as if it happened `days` days ago. */
async function backdateRemoval(id: number, days: number) {
  await payload.update({
    collection: REVIEWS,
    id,
    data: { removedAt: new Date(Date.now() - days * DAY_MS).toISOString() },
  })
}

async function auditLogCount() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (await payload.count({ collection: 'audit-log' as any })).totalDocs
}

async function cleanup() {
  // Local API bypasses `access.delete: false` — test cleanup only.
  await payload.delete({ collection: REVIEWS, where: { email: { like: TEST_DOMAIN } } })
}

beforeAll(async () => {
  payload = await getPayload({ config: configPromise })
  // Leftovers from an aborted run.
  await cleanup()
  await payload.delete({ collection: PRACTITIONERS, where: { name: { like: PRACTITIONER_PREFIX } } })
  await payload.delete({ collection: 'users', where: { email: { like: TEST_DOMAIN } } })

  selfId = await createUser('self', 'admin')
  otherId = await createUser('other', 'admin')
  staffId = await createUser('staff', 'staff')
  ownPractitionerId = await createPractitioner('Savo', selfId)
  unlinkedPractitionerId = await createPractitioner('Be paskyros', null)
})

afterEach(async () => {
  vi.restoreAllMocks()
  await cleanup()
})

afterAll(async () => {
  await cleanup()
  await payload.delete({ collection: PRACTITIONERS, where: { name: { like: PRACTITIONER_PREFIX } } })
  await payload.delete({ collection: 'users', where: { email: { like: TEST_DOMAIN } } })
})

describe('removeReview', () => {
  it('moves a published review to removed and records who, when, why', async () => {
    const id = await createReview(ownPractitionerId)
    const before = Date.now()

    const result = await removeReview(payload, id, otherId, 'spam', '  Reklamuoja kitą saloną  ')

    expect(result).toEqual({ review: { id, status: 'removed' } })
    const review = await getReview(id)
    expect(review).toMatchObject({
      status: 'removed',
      removedBy: otherId,
      removalReason: 'spam',
      removalNote: 'Reklamuoja kitą saloną',
    })
    const removedAt = new Date(review.removedAt as string).getTime()
    expect(removedAt).toBeGreaterThanOrEqual(before - 1000)
    expect(removedAt).toBeLessThanOrEqual(Date.now() + 1000)
    // Content is untouched — removal hides, the purge (R6) blanks later.
    expect(review.text).toBe('Labai rūpestinga specialistė, viską aiškiai paaiškino.')
  })

  it('excludes the removed review from public (published-only) queries', async () => {
    const id = await createReview(ownPractitionerId)
    await removeReview(payload, id, otherId, 'offensive')

    const published = await payload.find({
      collection: REVIEWS,
      where: { and: [{ practitioner: { equals: ownPractitionerId } }, { status: { equals: 'published' } }] },
      depth: 0,
    })
    expect(published.docs.map((d) => d.id)).not.toContain(id)
  })

  it('treats the note as optional (blank → none)', async () => {
    const id = await createReview(unlinkedPractitionerId)
    const result = await removeReview(payload, id, selfId, 'fake', '   ')
    expect('error' in result).toBe(false)
    const review = await getReview(id)
    expect(review.removalNote ?? null).toBeNull()
  })

  it('accepts every neutral ground except author withdrawal', async () => {
    for (const reason of ['fake', 'spam', 'offensive', 'unlawful', 'third_party_data']) {
      const id = await createReview(unlinkedPractitionerId, `g-${reason.replace(/_/g, '-')}`)
      const result = await removeReview(payload, id, selfId, reason)
      expect(result).toEqual({ review: { id, status: 'removed' } })
    }
  })

  it('rejects an invalid ground (no "kita") and leaves the review published', async () => {
    const id = await createReview(unlinkedPractitionerId)
    for (const reason of ['kita', 'other', '', 'negative']) {
      const result = await removeReview(payload, id, selfId, reason)
      expect('error' in result && result.status).toBe(400)
    }
    expect((await getReview(id)).status).toBe('published')
  })

  it('refuses author withdrawal here (R5 adds the erase path) and leaves the review published', async () => {
    const id = await createReview(unlinkedPractitionerId)
    const result = await removeReview(payload, id, selfId, 'author_withdrawal')
    expect('error' in result && result.status).toBe(400)
    expect((await getReview(id)).status).toBe('published')
  })

  it('self-exclusion: refuses an admin removing a review about her own Specialistas', async () => {
    const id = await createReview(ownPractitionerId)
    const result = await removeReview(payload, id, selfId, 'spam')
    expect('error' in result && result.status).toBe(403)
    const review = await getReview(id)
    expect(review.status).toBe('published')
    expect(review.removedBy ?? null).toBeNull()
  })

  it('refuses a non-admin (staff) user', async () => {
    const id = await createReview(unlinkedPractitionerId)
    const result = await removeReview(payload, id, staffId, 'spam')
    expect('error' in result && result.status).toBe(403)
    expect((await getReview(id)).status).toBe('published')
  })

  it('returns 409 when the review is not published', async () => {
    const id = await createReview(unlinkedPractitionerId)
    await removeReview(payload, id, selfId, 'spam')
    const again = await removeReview(payload, id, selfId, 'spam')
    expect('error' in again && again.status).toBe(409)
  })

  it('returns 404 for a non-existent review', async () => {
    const result = await removeReview(payload, 999999999, selfId, 'spam')
    expect('error' in result && result.status).toBe(404)
  })
})

describe('restoreReview', () => {
  it('pins the restore window at 30 days', () => {
    expect(REVIEW_RESTORE_WINDOW_DAYS).toBe(30)
  })

  it('restores a removed review within 30 days → published, removal cleared, restore recorded', async () => {
    const id = await createReview(ownPractitionerId)
    await removeReview(payload, id, otherId, 'spam', 'Klaida')
    await backdateRemoval(id, 29)
    const before = Date.now()

    const result = await restoreReview(payload, id, otherId)

    expect(result).toEqual({ review: { id, status: 'published' } })
    const review = await getReview(id)
    expect(review.status).toBe('published')
    expect(review.removedAt ?? null).toBeNull()
    expect(review.removedBy ?? null).toBeNull()
    expect(review.removalReason ?? null).toBeNull()
    expect(review.removalNote ?? null).toBeNull()
    expect(review.restoredBy).toBe(otherId)
    const restoredAt = new Date(review.restoredAt as string).getTime()
    expect(restoredAt).toBeGreaterThanOrEqual(before - 1000)
  })

  it('refuses after 30 days and leaves the review removed', async () => {
    const id = await createReview(unlinkedPractitionerId)
    await removeReview(payload, id, selfId, 'spam')
    await backdateRemoval(id, 31)

    const result = await restoreReview(payload, id, selfId)

    expect('error' in result && result.status).toBe(409)
    const review = await getReview(id)
    expect(review.status).toBe('removed')
    expect(review.restoredAt ?? null).toBeNull()
  })

  it('self-exclusion: refuses an admin restoring a review about her own Specialistas', async () => {
    const id = await createReview(ownPractitionerId)
    await removeReview(payload, id, otherId, 'spam')

    const result = await restoreReview(payload, id, selfId)

    expect('error' in result && result.status).toBe(403)
    expect((await getReview(id)).status).toBe('removed')
  })

  it('refuses a non-admin (staff) user', async () => {
    const id = await createReview(unlinkedPractitionerId)
    await removeReview(payload, id, selfId, 'spam')
    const result = await restoreReview(payload, id, staffId)
    expect('error' in result && result.status).toBe(403)
    expect((await getReview(id)).status).toBe('removed')
  })

  it('returns 409 for a review that is not removed', async () => {
    const id = await createReview(unlinkedPractitionerId)
    const result = await restoreReview(payload, id, selfId)
    expect('error' in result && result.status).toBe(409)
  })

  it('returns 409 for an erased review (consent withdrawn — never restorable)', async () => {
    const id = await createReview(unlinkedPractitionerId)
    await payload.update({
      collection: REVIEWS,
      id,
      data: { status: 'erased', removedAt: new Date().toISOString(), removalReason: 'author_withdrawal' },
    })
    const result = await restoreReview(payload, id, selfId)
    expect('error' in result && result.status).toBe(409)
    expect((await getReview(id)).status).toBe('erased')
  })

  it('returns 404 for a non-existent review', async () => {
    const result = await restoreReview(payload, 999999999, selfId)
    expect('error' in result && result.status).toBe(404)
  })
})

describe('side effects', () => {
  it('remove and restore write no AuditLog rows and send no email', async () => {
    const spy = vi.spyOn(emailMod, 'sendEmail').mockResolvedValue(undefined)
    const id = await createReview(ownPractitionerId)
    const logsBefore = await auditLogCount()

    expect('error' in (await removeReview(payload, id, otherId, 'unlawful', 'Šmeižtas'))).toBe(false)
    expect('error' in (await restoreReview(payload, id, otherId))).toBe(false)

    expect(await auditLogCount()).toBe(logsBefore)
    expect(spy).not.toHaveBeenCalled()
  })
})

describe('admin list', () => {
  it('a logged-in admin can filter reviews by Specialistas and status', async () => {
    const removedId = await createReview(ownPractitionerId, 'list-a')
    const publishedId = await createReview(ownPractitionerId, 'list-b')
    const otherSpecialistId = await createReview(unlinkedPractitionerId, 'list-c')
    await removeReview(payload, removedId, otherId, 'spam')
    const user = await payload.findByID({ collection: 'users', id: otherId })

    const filter = async (practitioner: number, status: string) =>
      (
        await payload.find({
          collection: REVIEWS,
          where: {
            and: [
              { practitioner: { equals: practitioner } },
              { status: { equals: status } },
              { email: { like: TEST_DOMAIN } },
            ],
          },
          overrideAccess: false,
          user,
          depth: 0,
        })
      ).docs.map((d) => d.id)

    expect(await filter(ownPractitionerId, 'removed')).toEqual([removedId])
    expect(await filter(ownPractitionerId, 'published')).toEqual([publishedId])
    expect(await filter(unlinkedPractitionerId, 'published')).toEqual([otherSpecialistId])
  })
})
