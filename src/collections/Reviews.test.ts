import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { getPayload, type Payload } from 'payload'
import configPromise from '@payload-config'
import { profiles } from '../lib/profile'
import { submitReview } from '../lib/reviews'

/**
 * `reviews` collection (Atsiliepimai) + the `practitioners` delete guard
 * (spec #43, ticket R2 #47). Runs under the default (siauliai) profile, where
 * `reviews` is on.
 *
 * The admin acts through Payload's access-controlled API, so "the admin cannot"
 * is asserted with `overrideAccess: false` and a real user; server code (the
 * submission/moderation modules) uses the local API, which bypasses access.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const REVIEWS = 'reviews' as any
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const PRACTITIONERS = 'practitioners' as any
const TEST_DOMAIN = '@r2-coll-test.example'
const PRACTITIONER_PREFIX = 'R2 Coll Test —'

let payload: Payload
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let adminUser: any
let mediaId: number | string

async function createPractitioner(name: string) {
  const doc = await payload.create({
    collection: PRACTITIONERS,
    data: { name: `${PRACTITIONER_PREFIX} ${name}`, photo: mediaId, active: true },
  })
  return doc.id as number
}

async function createReview(practitioner: number) {
  const result = await submitReview(payload, {
    practitioner,
    firstName: 'Aldona',
    surname: 'Kazlauskienė',
    email: `aldona-${practitioner}${TEST_DOMAIN}`,
    text: 'Puiki specialistė, labai rekomenduoju visiems.',
    consentPublish: true,
    consentDeclaration: true,
  })
  if ('error' in result || result.review.id == null) throw new Error('review not created')
  return result.review.id
}

async function cleanup() {
  await payload.delete({ collection: REVIEWS, where: { email: { like: TEST_DOMAIN } } })
  await payload.delete({ collection: PRACTITIONERS, where: { name: { like: PRACTITIONER_PREFIX } } })
}

beforeAll(async () => {
  payload = await getPayload({ config: configPromise })
  const users = await payload.find({ collection: 'users', limit: 1 })
  adminUser = users.docs[0]
  const media = await payload.find({ collection: 'media', limit: 1, depth: 0 })
  mediaId = media.docs[0].id
  await cleanup()
})

afterAll(cleanup)

describe('reviews registration — Šiauliai', () => {
  it('runs this suite under a profile with reviews on', () => {
    expect(profiles.siauliai.reviews).toBe(true)
  })

  it('registers reviews, labelled Atsiliepimai', () => {
    const reviews = payload.config.collections.find((c) => (c.slug as string) === 'reviews')
    expect(reviews).toBeDefined()
    expect(reviews!.labels).toMatchObject({ singular: 'Atsiliepimas', plural: 'Atsiliepimai' })
  })
})

describe('reviews access — the admin', () => {
  it('cannot create a review through Payload (no public/admin create)', async () => {
    const practitioner = await createPractitioner('Create')
    await expect(
      payload.create({
        collection: REVIEWS,
        overrideAccess: false,
        user: adminUser,
        data: {
          practitioner,
          firstName: 'Netikra',
          surname: 'Persona',
          email: `fake${TEST_DOMAIN}`,
          text: 'Darbuotojų sukurtas netikras atsiliepimas.',
          status: 'published',
        },
      }),
    ).rejects.toThrow()
  })

  it('cannot create a review anonymously (no public REST create)', async () => {
    const practitioner = await createPractitioner('Anon')
    await expect(
      payload.create({
        collection: REVIEWS,
        overrideAccess: false,
        data: {
          practitioner,
          firstName: 'Botas',
          surname: 'Botauskas',
          email: `bot${TEST_DOMAIN}`,
          text: 'Automatiškai sukurtas atsiliepimas per REST.',
          status: 'published',
        },
      }),
    ).rejects.toThrow()
  })

  it('cannot read reviews anonymously (private surname/email)', async () => {
    const practitioner = await createPractitioner('Read')
    await createReview(practitioner)
    await expect(
      payload.find({ collection: REVIEWS, overrideAccess: false, where: { email: { like: TEST_DOMAIN } } }),
    ).rejects.toThrow()
  })

  it('cannot edit review content', async () => {
    const practitioner = await createPractitioner('Edit')
    const id = await createReview(practitioner)

    try {
      await payload.update({
        collection: REVIEWS,
        id,
        overrideAccess: false,
        user: adminUser,
        data: {
          firstName: 'Pakeista',
          surname: 'Pakeista',
          email: `changed${TEST_DOMAIN}`,
          text: 'Pakeistas atsiliepimo tekstas, kurio autorius nerašė.',
          status: 'removed',
          consentVersion: 'tampered',
        },
      })
    } catch {
      // Either a rejection or a silent field-level drop is acceptable —
      // what matters is that nothing changed.
    }

    const after = await payload.findByID({ collection: REVIEWS, id, depth: 0 })
    expect(after).toMatchObject({
      firstName: 'Aldona',
      surname: 'Kazlauskienė',
      email: `aldona-${practitioner}${TEST_DOMAIN}`,
      text: 'Puiki specialistė, labai rekomenduoju visiems.',
      status: 'published',
    })
    expect(after.consentVersion).not.toBe('tampered')
  })

  it('cannot delete a review', async () => {
    const practitioner = await createPractitioner('Delete')
    const id = await createReview(practitioner)
    await expect(
      payload.delete({ collection: REVIEWS, id, overrideAccess: false, user: adminUser }),
    ).rejects.toThrow()
    const still = await payload.findByID({ collection: REVIEWS, id, depth: 0 })
    expect(still.id).toBe(id)
  })

  it('never exposes the withdrawal token hash through the API', async () => {
    const practitioner = await createPractitioner('Hash')
    const id = await createReview(practitioner)
    const viaApi = await payload.findByID({
      collection: REVIEWS,
      id,
      overrideAccess: false,
      user: adminUser,
    })
    expect((viaApi as Record<string, unknown>).withdrawalTokenHash).toBeUndefined()
  })
})

describe('practitioners delete guard', () => {
  it('blocks deleting a specialist who has reviews, with a Lithuanian "deactivate instead" message', async () => {
    const practitioner = await createPractitioner('Su atsiliepimais')
    await createReview(practitioner)

    await expect(payload.delete({ collection: PRACTITIONERS, id: practitioner })).rejects.toThrow(
      /neaktyv/i,
    )
    const still = await payload.findByID({ collection: PRACTITIONERS, id: practitioner, depth: 0 })
    expect(still.id).toBe(practitioner)
  })

  it('counts a non-published (removed) review too — reviews are never orphaned', async () => {
    const practitioner = await createPractitioner('Pašalintas')
    const id = await createReview(practitioner)
    await payload.update({ collection: REVIEWS, id, data: { status: 'removed' } })

    await expect(payload.delete({ collection: PRACTITIONERS, id: practitioner })).rejects.toThrow(
      /neaktyv/i,
    )
  })

  it('allows deleting a specialist with no reviews', async () => {
    const practitioner = await createPractitioner('Be atsiliepimų')
    await payload.delete({ collection: PRACTITIONERS, id: practitioner })
    const found = await payload.find({
      collection: PRACTITIONERS,
      where: { id: { equals: practitioner } },
      depth: 0,
    })
    expect(found.totalDocs).toBe(0)
  })
})
