import { describe, it, expect, beforeAll, afterEach, vi } from 'vitest'
import { getPayload, type Payload } from 'payload'
import configPromise from '@payload-config'
import * as emailMod from './notifications/email'
import { submitReview, hashWithdrawalToken, type SubmitReviewInput } from './reviews'
import { REVIEW_CONSENT_VERSION } from './reviewRules'
import { withdrawConsent } from './reviewModeration'

/**
 * `submitReview` (spec #43 "Review submission module", ticket R2 #47) —
 * integration against the real in-container Postgres, under the default
 * (siauliai) profile where `reviews` is on.
 *
 * Fixtures: two throwaway practitioners (one active, one inactive) reusing an
 * existing media row for the required photo; every review uses an
 * `@r2-test.example` email so cleanup is exact.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const REVIEWS = 'reviews' as any
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const PRACTITIONERS = 'practitioners' as any
const TEST_DOMAIN = '@r2-test.example'
const PRACTITIONER_PREFIX = 'R2 Test —'

let payload: Payload
let activeId: number
let otherActiveId: number
let inactiveId: number

function input(overrides: Partial<SubmitReviewInput> = {}): SubmitReviewInput {
  return {
    practitioner: activeId,
    firstName: 'Rūta',
    surname: 'Žukauskienė',
    email: `ruta${TEST_DOMAIN}`,
    text: 'Labai rūpestinga specialistė, viską aiškiai paaiškino.',
    consentPublish: true,
    consentDeclaration: true,
    ...overrides,
  }
}

async function reviewsByEmail(email: string) {
  return payload.find({
    collection: REVIEWS,
    where: { email: { equals: email } },
    depth: 0,
    limit: 50,
  })
}

async function createPractitioner(name: string, active: boolean) {
  const media = await payload.find({ collection: 'media', limit: 1, depth: 0 })
  expect(media.totalDocs).toBeGreaterThan(0) // seeded specialist photos
  const doc = await payload.create({
    collection: PRACTITIONERS,
    data: { name: `${PRACTITIONER_PREFIX} ${name}`, photo: media.docs[0].id, active },
  })
  return doc.id as number
}

beforeAll(async () => {
  payload = await getPayload({ config: configPromise })
  // Leftovers from an aborted run.
  await payload.delete({ collection: REVIEWS, where: { email: { like: TEST_DOMAIN } } })
  await payload.delete({ collection: PRACTITIONERS, where: { name: { like: PRACTITIONER_PREFIX } } })

  activeId = await createPractitioner('Aktyvi', true)
  otherActiveId = await createPractitioner('Kita', true)
  inactiveId = await createPractitioner('Neaktyvi', false)
})

afterEach(async () => {
  vi.restoreAllMocks()
  // Local API bypasses `access.delete: false` — test cleanup only.
  await payload.delete({ collection: REVIEWS, where: { email: { like: TEST_DOMAIN } } })
})

describe('submitReview — valid submission', () => {
  it('stores a published review with consent fields', async () => {
    const before = Date.now()
    const result = await submitReview(payload, input())

    expect('error' in result).toBe(false)
    const { docs } = await reviewsByEmail(`ruta${TEST_DOMAIN}`)
    expect(docs).toHaveLength(1)
    const review = docs[0]
    expect(review).toMatchObject({
      practitioner: activeId,
      firstName: 'Rūta',
      surname: 'Žukauskienė',
      email: `ruta${TEST_DOMAIN}`,
      text: 'Labai rūpestinga specialistė, viską aiškiai paaiškino.',
      status: 'published',
      consentVersion: REVIEW_CONSENT_VERSION,
    })
    const consentAt = new Date(review.consentAt as string).getTime()
    expect(consentAt).toBeGreaterThanOrEqual(before - 1000)
    expect(consentAt).toBeLessThanOrEqual(Date.now() + 1000)
  })

  it('stores only a SHA-256 hash of the withdrawal token, never the raw token', async () => {
    await submitReview(payload, input())
    const { docs } = await reviewsByEmail(`ruta${TEST_DOMAIN}`)
    const review = docs[0] as Record<string, unknown>
    const hash = review.withdrawalTokenHash as string
    expect(hash).toMatch(/^[0-9a-f]{64}$/)

    // If the raw token were stored in any column, hashing that value would
    // reproduce the stored hash.
    for (const value of Object.values(review)) {
      if (typeof value === 'string') expect(hashWithdrawalToken(value)).not.toBe(hash)
    }
  })

  it('returns no token to the caller (the route never sees it)', async () => {
    const result = await submitReview(payload, input())
    expect(JSON.stringify(result)).not.toMatch(/token/i)
  })

  it('stores the email normalised (trimmed, lowercased)', async () => {
    await submitReview(payload, input({ email: `  RUTA${TEST_DOMAIN.toUpperCase()} ` }))
    const { docs } = await reviewsByEmail(`ruta${TEST_DOMAIN}`)
    expect(docs).toHaveLength(1)
  })

  it('is visible in the admin list (authenticated read)', async () => {
    const result = await submitReview(payload, input())
    if ('error' in result) throw new Error(result.error)
    const users = await payload.find({ collection: 'users', limit: 1 })
    const list = await payload.find({
      collection: REVIEWS,
      where: { email: { equals: `ruta${TEST_DOMAIN}` } },
      overrideAccess: false,
      user: users.docs[0],
    })
    expect(list.totalDocs).toBe(1)
  })

  it('emails new-review-alert to every notificationEmails recipient', async () => {
    const spy = vi.spyOn(emailMod, 'sendEmail').mockResolvedValue(undefined)
    const settings = await payload.findGlobal({ slug: 'clinic-settings' })
    const recipients = settings.notificationEmails.map((r) => r.email)
    expect(recipients.length).toBeGreaterThan(0)

    await submitReview(payload, input())

    const alerts = spy.mock.calls.filter(([template]) => template === 'new-review-alert')
    expect(alerts.map(([, to]) => to).sort()).toEqual([...recipients].sort())
    for (const [, , data] of alerts) {
      expect(data).toMatchObject({
        practitionerName: `${PRACTITIONER_PREFIX} Aktyvi`,
        reviewerName: 'Rūta Ž.',
        text: 'Labai rūpestinga specialistė, viską aiškiai paaiškino.',
      })
      expect((data as { adminUrl: string }).adminUrl).toMatch(/\/admin\/collections\/reviews\/\d+$/)
      // The alert carries no private reviewer data.
      expect(JSON.stringify(data)).not.toContain('Žukauskienė')
      expect(JSON.stringify(data)).not.toContain(TEST_DOMAIN)
    }
  })
})

describe('submitReview — receipt email (review-published, R5 #50)', () => {
  it('emails the reviewer a receipt whose withdrawal link carries the token matching the stored hash', async () => {
    const spy = vi.spyOn(emailMod, 'sendEmail').mockResolvedValue(undefined)

    await submitReview(payload, input({ email: `  RUTA${TEST_DOMAIN.toUpperCase()} ` }))

    const receipts = spy.mock.calls.filter(([template]) => template === 'review-published')
    expect(receipts).toHaveLength(1)
    const [, to, data] = receipts[0]
    expect(to).toBe(`ruta${TEST_DOMAIN}`) // the normalised address
    expect(data).toMatchObject({
      reviewerFirstName: 'Rūta',
      practitionerName: `${PRACTITIONER_PREFIX} Aktyvi`,
      text: 'Labai rūpestinga specialistė, viską aiškiai paaiškino.',
    })
    // The receipt is the reviewer's own mail, but carries no surname anyway.
    expect(JSON.stringify(data)).not.toContain('Žukauskienė')

    // The link puts the raw token in the URL fragment (never sent to the server
    // on GET, never in access logs or Referer); its hash is what the row stores.
    const url = new URL((data as { withdrawalUrl: string }).withdrawalUrl)
    expect(url.pathname).toBe('/atsiliepimai/atsaukti-sutikima')
    expect(url.search).toBe('')
    const token = url.hash.slice(1)
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/)
    const { docs } = await reviewsByEmail(`ruta${TEST_DOMAIN}`)
    expect(docs[0].withdrawalTokenHash).toBe(hashWithdrawalToken(token))
  })

  it('the emailed link withdraws the review end-to-end', async () => {
    const spy = vi.spyOn(emailMod, 'sendEmail').mockResolvedValue(undefined)
    await submitReview(payload, input())
    const [, , data] = spy.mock.calls.find(([template]) => template === 'review-published')!
    const token = new URL((data as { withdrawalUrl: string }).withdrawalUrl).hash.slice(1)
    const { docs } = await reviewsByEmail(`ruta${TEST_DOMAIN}`)
    const id = docs[0].id

    expect(await withdrawConsent(payload, token)).toEqual({ ok: true })

    const review = await payload.findByID({ collection: REVIEWS, id, depth: 0 })
    expect(review).toMatchObject({ status: 'erased', practitioner: activeId })
    expect(review.email ?? null).toBeNull()
    // Erased rows have no email: clean up by id.
    await payload.delete({ collection: REVIEWS, id })
  })
})

describe('submitReview — honeypot', () => {
  it('returns a success-shaped result but stores nothing and sends nothing', async () => {
    const spy = vi.spyOn(emailMod, 'sendEmail').mockResolvedValue(undefined)
    const result = await submitReview(payload, input({ honeypot: 'https://spam.example' }))

    expect('error' in result).toBe(false)
    expect((await reviewsByEmail(`ruta${TEST_DOMAIN}`)).totalDocs).toBe(0)
    expect(spy).not.toHaveBeenCalled()
  })

  it('drops a bot even when the rest of the input is invalid', async () => {
    const result = await submitReview(payload, input({ honeypot: 'x', text: 'short' }))
    expect('error' in result).toBe(false)
  })
})

describe('submitReview — specialist', () => {
  it('rejects an inactive specialist', async () => {
    const result = await submitReview(payload, input({ practitioner: inactiveId }))
    expect(result).toMatchObject({ status: 404 })
    expect((await reviewsByEmail(`ruta${TEST_DOMAIN}`)).totalDocs).toBe(0)
  })

  it('rejects an unknown specialist', async () => {
    const result = await submitReview(payload, input({ practitioner: 999_999_999 }))
    expect(result).toMatchObject({ status: 404 })
  })

  it('rejects a non-numeric specialist id without querying', async () => {
    const result = await submitReview(payload, input({ practitioner: 'abc' }))
    expect(result).toMatchObject({ status: 404 })
  })
})

describe('submitReview — one published review per email per specialist', () => {
  it('rejects a second review from the same email for the same specialist (case-insensitive)', async () => {
    await submitReview(payload, input())
    const second = await submitReview(
      payload,
      input({ email: `Ruta${TEST_DOMAIN.toUpperCase()}`, text: 'Dar kartą norėjau padėkoti specialistei.' }),
    )
    expect(second).toMatchObject({ status: 409 })
    if (!('error' in second)) return
    expect(second.error).toMatch(/atšauk/i) // tells them how to withdraw + rewrite
    expect((await reviewsByEmail(`ruta${TEST_DOMAIN}`)).totalDocs).toBe(1)
  })

  it('allows the same email to review a different specialist', async () => {
    await submitReview(payload, input())
    const other = await submitReview(payload, input({ practitioner: otherActiveId }))
    expect('error' in other).toBe(false)
    expect((await reviewsByEmail(`ruta${TEST_DOMAIN}`)).totalDocs).toBe(2)
  })

  it('does not count a review that is no longer published', async () => {
    const first = await submitReview(payload, input())
    if ('error' in first || first.review.id == null) throw new Error('expected a stored review')
    await payload.update({ collection: REVIEWS, id: first.review.id, data: { status: 'removed' } })

    const again = await submitReview(payload, input())
    expect('error' in again).toBe(false)
  })
})

describe('submitReview — input rules', () => {
  it('returns 400 with field errors for invalid input, storing nothing', async () => {
    const result = await submitReview(
      payload,
      input({ text: 'Per trumpas', consentPublish: false }),
    )
    expect(result).toMatchObject({ status: 400 })
    if (!('error' in result)) return
    expect(result.fieldErrors).toMatchObject({
      text: expect.any(String),
      consentPublish: expect.any(String),
    })
    expect((await reviewsByEmail(`ruta${TEST_DOMAIN}`)).totalDocs).toBe(0)
  })
})
