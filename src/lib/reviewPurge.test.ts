import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest'
import { getPayload, type Payload } from 'payload'
import configPromise from '@payload-config'
import { NextRequest } from 'next/server'
import { purgeRemovedReviews } from './reviewPurge'
import { removeReview, restoreReview } from './reviewModeration'
import { REVIEW_RESTORE_WINDOW_DAYS } from './reviewRules'
import { GET as retentionCron } from '@/app/(app)/api/cron/retention/route'

/**
 * The 30-day purge of removed reviews (spec #43 "Purge", ticket R6 #51;
 * decisions #40 in docs/DECISIONS.md). Integration against the real in-container
 * Postgres under the default (siauliai) profile, where `reviews` is on.
 *
 * Fixtures are throwaway and cleaned up by their markers. Purged rows lose their
 * email, so every review is also tracked by id for cleanup.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const REVIEWS = 'reviews' as any
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const PRACTITIONERS = 'practitioners' as any
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const BOOKINGS = 'bookings' as any
const TEST_DOMAIN = '@r6-test.example'
const PRACTITIONER_PREFIX = 'R6 Test —'
const DAY_MS = 24 * 60 * 60 * 1000
const CRON_SECRET = 'r6-test-cron-secret'

let payload: Payload
let adminId: number
let practitionerId: number
const reviewIds = new Set<number>()

async function createReview(local: string) {
  const doc = await payload.create({
    collection: REVIEWS,
    data: {
      practitioner: practitionerId,
      firstName: 'Rūta',
      surname: 'Žukauskienė',
      email: `${local}${TEST_DOMAIN}`,
      text: 'Labai rūpestinga specialistė, viską aiškiai paaiškino.',
      status: 'published',
      consentAt: '2026-10-01T09:00:00.000Z',
      consentVersion: 'test-v1',
      withdrawalTokenHash: `hash-${local}`,
    },
  })
  reviewIds.add(doc.id as number)
  return doc.id as number
}

/** A review removed `daysAgo` days ago on the `spam` ground, with a staff note. */
async function createRemovedReview(local: string, daysAgo: number) {
  const id = await createReview(local)
  await payload.update({
    collection: REVIEWS,
    id,
    data: {
      status: 'removed',
      removedAt: new Date(Date.now() - daysAgo * DAY_MS).toISOString(),
      removedBy: adminId,
      removalReason: 'spam',
      removalNote: 'Paminėjo kito paciento pavardę',
    },
  })
  return id
}

async function getReview(id: number) {
  return (await payload.findByID({ collection: REVIEWS, id, depth: 0 })) as Record<string, unknown>
}

const PERSONAL = ['firstName', 'surname', 'email', 'text', 'removalNote', 'withdrawalTokenHash']

function cronRequest(token: string | null = CRON_SECRET) {
  return new NextRequest('http://localhost/api/cron/retention', {
    headers: token ? { authorization: `Bearer ${token}` } : {},
  })
}

async function cleanup() {
  // Local API bypasses `access.delete: false` — test cleanup only.
  if (reviewIds.size > 0) {
    await payload.delete({ collection: REVIEWS, where: { id: { in: [...reviewIds] } } })
    reviewIds.clear()
  }
}

beforeAll(async () => {
  payload = await getPayload({ config: configPromise })
  await payload.delete({ collection: REVIEWS, where: { email: { like: TEST_DOMAIN } } })
  await payload.delete({ collection: PRACTITIONERS, where: { name: { like: PRACTITIONER_PREFIX } } })
  await payload.delete({ collection: 'users', where: { email: { like: TEST_DOMAIN } } })

  const admin = await payload.create({
    collection: 'users',
    data: { name: 'R6 admin', email: `admin${TEST_DOMAIN}`, password: 'TestOnly123!', role: 'admin' },
  })
  adminId = admin.id as number

  const media = await payload.find({ collection: 'media', limit: 1, depth: 0 })
  expect(media.totalDocs).toBeGreaterThan(0) // seeded specialist photos
  const practitioner = await payload.create({
    collection: PRACTITIONERS,
    data: { name: `${PRACTITIONER_PREFIX} Specialistė`, photo: media.docs[0].id, active: true, user: null },
  })
  practitionerId = practitioner.id as number
})

afterEach(cleanup)

afterAll(async () => {
  await cleanup()
  await payload.delete({ collection: REVIEWS, where: { practitioner: { equals: practitionerId } } })
  await payload.delete({ collection: PRACTITIONERS, where: { name: { like: PRACTITIONER_PREFIX } } })
  await payload.delete({ collection: 'users', where: { email: { like: TEST_DOMAIN } } })
})

describe('purgeRemovedReviews', () => {
  it('blanks the personal content of a review removed more than 30 days ago and keeps the tombstone', async () => {
    const id = await createRemovedReview('old', REVIEW_RESTORE_WINDOW_DAYS + 1)
    const before = await getReview(id)

    const purged = await purgeRemovedReviews(payload)

    expect(purged).toBeGreaterThanOrEqual(1)
    const after = await getReview(id)
    for (const field of PERSONAL) expect(after[field] ?? null, field).toBeNull()
    // Tombstone: Specialistas, dates, status, ground, who removed it, consent log.
    expect(after).toMatchObject({
      practitioner: practitionerId,
      status: 'removed',
      removalReason: 'spam',
      removedBy: adminId,
      consentVersion: 'test-v1',
    })
    expect(after.removedAt).toBe(before.removedAt)
    expect(after.consentAt).toBe(before.consentAt)
    expect(after.createdAt).toBe(before.createdAt)
  })

  it('leaves a review removed less than 30 days ago untouched (still restorable)', async () => {
    const id = await createRemovedReview('young', REVIEW_RESTORE_WINDOW_DAYS - 1)
    const before = await getReview(id)

    await purgeRemovedReviews(payload)

    const after = await getReview(id)
    for (const field of PERSONAL) expect(after[field], field).toBe(before[field])
    expect(after.status).toBe('removed')
  })

  it('leaves a published review untouched, however old', async () => {
    const id = await createReview('published')
    const before = await getReview(id)

    await purgeRemovedReviews(payload)

    const after = await getReview(id)
    for (const field of PERSONAL) expect(after[field], field).toBe(before[field])
    expect(after.status).toBe('published')
  })

  it('counts each tombstone once — a second run does not re-purge it', async () => {
    const id = await createRemovedReview('twice', REVIEW_RESTORE_WINDOW_DAYS + 5)

    await purgeRemovedReviews(payload)
    const second = await purgeRemovedReviews(payload)

    expect(second).toBe(0)
    expect((await getReview(id)).status).toBe('removed')
  })
})

describe('restoreReview after the purge', () => {
  it('refuses to restore a purged review', async () => {
    const id = await createRemovedReview('restore', REVIEW_RESTORE_WINDOW_DAYS + 1)
    await purgeRemovedReviews(payload)

    const result = await restoreReview(payload, id, adminId)

    expect('error' in result && result.status).toBe(409)
    const after = await getReview(id)
    expect(after.status).toBe('removed')
    expect(after.text ?? null).toBeNull()
  })

  it('refuses to restore a blanked review even inside the 30-day window', async () => {
    // Defensive guard: restoring a tombstone would publish an empty review.
    const id = await createRemovedReview('blank-young', 1)
    await payload.update({
      collection: REVIEWS,
      id,
      data: Object.fromEntries(PERSONAL.map((f) => [f, null])),
    })

    const result = await restoreReview(payload, id, adminId)

    expect('error' in result && result.status).toBe(409)
    expect((await getReview(id)).status).toBe('removed')
  })
})

describe('removeReview after the purge', () => {
  it('refuses author withdrawal on a purged tombstone and keeps its removal record', async () => {
    const id = await createRemovedReview('withdraw-purged', REVIEW_RESTORE_WINDOW_DAYS + 1)
    await purgeRemovedReviews(payload)
    const before = await getReview(id)

    const result = await removeReview(payload, id, adminId, 'author_withdrawal')

    expect('error' in result && result.status).toBe(409)
    const after = await getReview(id)
    // The original ground, date and remover are the moderation evidence — never overwritten.
    expect(after).toMatchObject({ status: 'removed', removalReason: 'spam', removedBy: adminId })
    expect(after.removedAt).toBe(before.removedAt)
  })

  it('refuses a neutral ground on a purged tombstone too', async () => {
    const id = await createRemovedReview('remove-purged', REVIEW_RESTORE_WINDOW_DAYS + 1)
    await purgeRemovedReviews(payload)

    const result = await removeReview(payload, id, adminId, 'fake')

    expect('error' in result && result.status).toBe(409)
    expect((await getReview(id)).removalReason).toBe('spam')
  })
})

describe('GET /api/cron/retention', () => {
  let serviceId: number
  let previousSecret: string | undefined

  beforeAll(async () => {
    previousSecret = process.env.CRON_SECRET
    process.env.CRON_SECRET = CRON_SECRET
    const services = await payload.find({ collection: 'services', limit: 1, depth: 0 })
    serviceId = services.docs[0].id as number
  })

  afterAll(() => {
    if (previousSecret === undefined) delete process.env.CRON_SECRET
    else process.env.CRON_SECRET = previousSecret
  })

  it('rejects a request without the cron secret', async () => {
    const res = await retentionCron(cronRequest(null))
    expect(res.status).toBe(401)
    const wrong = await retentionCron(cronRequest('nope'))
    expect(wrong.status).toBe(401)
  })

  it('returns the purged count alongside deleted, and still deletes bookings older than 730 days', async () => {
    const oldDate = new Date(Date.now() - 800 * DAY_MS).toISOString().slice(0, 10)
    const recentDate = new Date(Date.now() - 10 * DAY_MS).toISOString().slice(0, 10)
    const bookingData = {
      service: serviceId,
      timeSlot: '10:00',
      // pending: a no-user staff create stays pending and sends no patient email.
      status: 'pending',
      patientName: 'R6 Retention',
      patientPhone: '+37060000066',
      patientEmail: `booking${TEST_DOMAIN}`,
      gdprConsent: true,
    }
    const oldBooking = await payload.create({ collection: BOOKINGS, data: { ...bookingData, date: oldDate } })
    const recentBooking = await payload.create({ collection: BOOKINGS, data: { ...bookingData, date: recentDate } })
    const reviewId = await createRemovedReview('cron', REVIEW_RESTORE_WINDOW_DAYS + 2)

    try {
      const res = await retentionCron(cronRequest())
      expect(res.status).toBe(200)
      const body = (await res.json()) as { deleted: number; purged: number }

      expect(body.deleted).toBeGreaterThanOrEqual(1)
      expect(body.purged).toBeGreaterThanOrEqual(1)

      // Booking retention unchanged: >730 days deleted, recent kept.
      const remaining = await payload.find({
        collection: BOOKINGS,
        where: { id: { in: [oldBooking.id, recentBooking.id] } },
        depth: 0,
      })
      expect(remaining.docs.map((d) => d.id)).toEqual([recentBooking.id])

      const review = await getReview(reviewId)
      expect(review.text ?? null).toBeNull()
      expect(review.status).toBe('removed')
    } finally {
      await payload.delete({ collection: BOOKINGS, where: { patientEmail: { equals: `booking${TEST_DOMAIN}` } } })
    }
  })
})
