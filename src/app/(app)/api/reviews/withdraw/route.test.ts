import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { NextRequest } from 'next/server'
import { getPayload, type Payload } from 'payload'
import configPromise from '@payload-config'
import * as route from './route'
import { generateWithdrawalToken } from '@/lib/reviews'
import { WITHDRAWAL_NOT_FOUND_MESSAGE } from '@/lib/reviewModeration'

/**
 * `POST /api/reviews/withdraw` (R5 #50). Route handlers are normally left
 * untested (thin); this file exists for one acceptance criterion: **a GET never
 * erases**. The route exports POST only, so Next answers any GET/HEAD (an email
 * client's link preview, a crawler) with 405 before touching the DB; the
 * withdrawal page itself carries the token in the URL fragment, which a GET
 * never sends to the server.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const REVIEWS = 'reviews' as any
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const PRACTITIONERS = 'practitioners' as any
const PRACTITIONER_PREFIX = 'R5 Route Test —'

let payload: Payload
let practitionerId: number

function post(body: unknown) {
  return new NextRequest('http://localhost/api/reviews/withdraw', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}

async function createReview(withdrawalTokenHash: string) {
  const doc = await payload.create({
    collection: REVIEWS,
    data: {
      practitioner: practitionerId,
      firstName: 'Rūta',
      surname: 'Žukauskienė',
      email: 'ruta@r5-route-test.example',
      text: 'Labai rūpestinga specialistė, viską aiškiai paaiškino.',
      status: 'published',
      consentAt: new Date().toISOString(),
      consentVersion: 'test',
      withdrawalTokenHash,
    },
  })
  return doc.id as number
}

beforeAll(async () => {
  payload = await getPayload({ config: configPromise })
  const stale = await payload.find({ collection: PRACTITIONERS, where: { name: { like: PRACTITIONER_PREFIX } } })
  for (const p of stale.docs) {
    await payload.delete({ collection: REVIEWS, where: { practitioner: { equals: p.id } } })
  }
  await payload.delete({ collection: PRACTITIONERS, where: { name: { like: PRACTITIONER_PREFIX } } })
  const media = await payload.find({ collection: 'media', limit: 1, depth: 0 })
  const doc = await payload.create({
    collection: PRACTITIONERS,
    data: { name: `${PRACTITIONER_PREFIX} Lina`, photo: media.docs[0].id, active: true },
  })
  practitionerId = doc.id as number
})

afterAll(async () => {
  await payload.delete({ collection: REVIEWS, where: { practitioner: { equals: practitionerId } } })
  await payload.delete({ collection: PRACTITIONERS, where: { name: { like: PRACTITIONER_PREFIX } } })
})

describe('/api/reviews/withdraw', () => {
  it('exports no GET/HEAD handler — only the confirm POST can erase', () => {
    const handlers = route as Record<string, unknown>
    expect(handlers.GET).toBeUndefined()
    expect(handlers.HEAD).toBeUndefined()
    expect(typeof route.POST).toBe('function')
  })

  it('POST with a valid token erases → 200', async () => {
    const { token, hash } = generateWithdrawalToken()
    const id = await createReview(hash)

    const res = await route.POST(post({ token }))

    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true })
    expect((await payload.findByID({ collection: REVIEWS, id, depth: 0 })).status).toBe('erased')
  })

  it('POST with a used, unknown, missing or malformed token → neutral 404', async () => {
    const { token, hash } = generateWithdrawalToken()
    await createReview(hash)
    await route.POST(post({ token }))

    for (const body of [{ token }, { token: generateWithdrawalToken().token }, {}, { token: 42 }, 'not json']) {
      const res = await route.POST(post(body))
      expect(res.status).toBe(404)
      expect(await res.json()).toEqual({ error: WITHDRAWAL_NOT_FOUND_MESSAGE })
    }
  })
})
