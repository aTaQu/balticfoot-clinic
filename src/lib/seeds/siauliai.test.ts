import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest'
import { getPayload, type Payload } from 'payload'
import configPromise from '@payload-config'
import { siauliaiSeed, SIAULIAI_SPECIALISTS } from './siauliai'

/**
 * Šiauliai seed — specialists (map #37 / #39, ticket R1 #45).
 *
 * The seed creates Veneta and Lina as `practitioners` rows, keyed by name, each
 * with her photo uploaded into `media` and `user` linked to her login by email.
 * Re-running it (it runs on every boot via onInit) must create no duplicates —
 * neither practitioners nor media.
 *
 * Runs under the default (siauliai) profile, where `practitioners` is registered
 * because `reviews` is on.
 */

// `practitioners` is absent from the generated CollectionSlug until types are
// regenerated under the reviews-enabled siauliai config.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const PRACTITIONERS = 'practitioners' as any

let payload: Payload
const createdUserIds: (number | string)[] = []

async function findPractitioners(name: string) {
  return payload.find({
    collection: PRACTITIONERS,
    where: { name: { equals: name } },
    depth: 0,
    limit: 10,
  })
}

beforeAll(async () => {
  payload = await getPayload({ config: configPromise })

  // The seed only creates logins on an empty users table, so make sure both
  // specialists' logins exist on this DB (the dev/test DB normally has them).
  for (const s of SIAULIAI_SPECIALISTS) {
    const existing = await payload.find({
      collection: 'users',
      where: { email: { equals: s.email } },
      limit: 1,
    })
    if (existing.totalDocs === 0) {
      const user = await payload.create({
        collection: 'users',
        data: { name: s.name, email: s.email, password: 'TestOnly123!', role: 'admin' },
      })
      createdUserIds.push(user.id)
    }
  }

  // Start from a clean slate for the specialist rows so the seed's create path
  // runs (media rows are left alone — the seed must reuse them).
  for (const s of SIAULIAI_SPECIALISTS) {
    await payload.delete({ collection: PRACTITIONERS, where: { name: { equals: s.name } } })
  }
})

afterAll(async () => {
  // Leave the seeded specialists in place (they are the seed's steady state,
  // and onInit would recreate them anyway); only drop logins this suite added.
  for (const id of createdUserIds) {
    await payload.delete({ collection: 'users', id })
  }
})

describe('siauliaiSeed — specialists', () => {
  it('creates Veneta (order 1) and Lina (order 2)', async () => {
    await siauliaiSeed(payload)

    const veneta = await findPractitioners('Veneta Liaudanskienė')
    const lina = await findPractitioners('Lina Bagarauskienė')
    expect(veneta.totalDocs).toBe(1)
    expect(lina.totalDocs).toBe(1)
    expect(veneta.docs[0]).toMatchObject({ order: 1, active: true })
    expect(lina.docs[0]).toMatchObject({ order: 2, active: true })
  })

  it('links each specialist to her login by email', async () => {
    for (const s of SIAULIAI_SPECIALISTS) {
      const user = await payload.find({
        collection: 'users',
        where: { email: { equals: s.email } },
        limit: 1,
      })
      const practitioner = (await findPractitioners(s.name)).docs[0]
      expect(practitioner.user).toBe(user.docs[0].id)
    }
  })

  it('gives each specialist a photo in media', async () => {
    for (const s of SIAULIAI_SPECIALISTS) {
      const practitioner = (await findPractitioners(s.name)).docs[0]
      expect(practitioner.photo).toBeTruthy()
      const media = await payload.findByID({ collection: 'media', id: practitioner.photo })
      expect(media.alt).toBe(s.photoAlt)
      expect(media.filename).toBeTruthy()
    }
  })

  it('is idempotent — re-running creates no duplicate practitioners or media', async () => {
    await siauliaiSeed(payload)
    await siauliaiSeed(payload)

    for (const s of SIAULIAI_SPECIALISTS) {
      expect((await findPractitioners(s.name)).totalDocs).toBe(1)
      const media = await payload.find({
        collection: 'media',
        where: { alt: { equals: s.photoAlt } },
        limit: 10,
      })
      expect(media.totalDocs).toBe(1)
    }
  })

  it('backfills a missing user link on an existing row', async () => {
    const lina = SIAULIAI_SPECIALISTS.find((s) => s.order === 2)!
    const row = (await findPractitioners(lina.name)).docs[0]
    await payload.update({ collection: PRACTITIONERS, id: row.id, data: { user: null } })

    await siauliaiSeed(payload)

    const user = await payload.find({
      collection: 'users',
      where: { email: { equals: lina.email } },
      limit: 1,
    })
    const after = (await findPractitioners(lina.name)).docs[0]
    expect(after.id).toBe(row.id)
    expect(after.user).toBe(user.docs[0].id)
  })

  // The live clinic: its logins exist, so its boot must not need the variables.
  it('needs no seed passwords in production once logins exist', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('SEED_VENETA_PASSWORD', undefined)
    vi.stubEnv('SEED_LINA_PASSWORD', undefined)
    try {
      const before = await payload.count({ collection: 'users' })
      await siauliaiSeed(payload)
      expect(await payload.count({ collection: 'users' })).toEqual(before)
    } finally {
      vi.unstubAllEnvs()
    }
  })
})
