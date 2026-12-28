import { readdirSync } from 'node:fs'
import path from 'node:path'
import { describe, it, expect } from 'vitest'
import type { CollectionConfig } from 'payload'
import configPromise from '@payload-config'

/**
 * Payload serves every collection at `/api/<slug>` from the catch-all
 * `(payload)/api/[...slug]/route.ts`. Next prefers a more specific route file,
 * so one of ours at `/api/<slug>` silently takes the collection's list, create
 * and bulk operations away from the admin: staff could not save a manual
 * booking while the public widget posted to `/api/bookings`.
 *
 * Reads the route files, so a new route is covered without touching this test.
 */

const APP_DIR = path.resolve('src/app')
const COLLECTIONS_DIR = path.resolve('src/collections')

// Payload's own first segments under /api that aren't collections.
const PAYLOAD_SEGMENTS = ['access', 'globals', 'graphql', 'graphql-playground']

// Routes allowed under a collection's URL. Only for a collection that nobody can
// create, update or delete through Payload (asserted below): the admin then has
// no write to send there.
const ALLOWED: Record<string, string[]> = {
  reviews: ['/api/reviews', '/api/reviews/withdraw'],
}

/** `/api/...` URLs of our own route handlers, i.e. all but the `(payload)` group. */
function ownApiRoutes(): string[] {
  return readdirSync(APP_DIR, { recursive: true, encoding: 'utf8' })
    .map((file) => file.split(path.sep))
    .filter((parts) => parts[0] !== '(payload)' && /^route\.[jt]sx?$/.test(parts[parts.length - 1]))
    .map((parts) => '/' + parts.slice(0, -1).filter((part) => !/^\(.*\)$/.test(part)).join('/'))
    .filter((url) => url.startsWith('/api/'))
}

/**
 * Every collection on either clinic. The config registers only the active
 * profile's, so the collection files are read as well.
 */
async function allCollections(): Promise<Map<string, CollectionConfig>> {
  const bySlug = new Map<string, CollectionConfig>()
  for (const file of readdirSync(COLLECTIONS_DIR)) {
    if (!file.endsWith('.ts') || file.endsWith('.test.ts')) continue
    const exported = await import(/* @vite-ignore */ path.join(COLLECTIONS_DIR, file))
    for (const value of Object.values(exported) as CollectionConfig[]) {
      if (typeof value?.slug === 'string' && Array.isArray(value.fields)) bySlug.set(value.slug, value)
    }
  }
  // Payload's internal collections (preferences, locked documents, …).
  for (const collection of (await configPromise).collections) {
    if (!bySlug.has(collection.slug)) bySlug.set(collection.slug, collection as unknown as CollectionConfig)
  }
  return bySlug
}

describe('our API routes do not shadow Payload', () => {
  it('finds the routes and the collections of both clinics', async () => {
    expect(ownApiRoutes()).toContain('/api/booking-requests')
    expect([...(await allCollections()).keys()]).toEqual(
      expect.arrayContaining(['bookings', 'clients', 'practitioner-schedules', 'reviews', 'users']),
    )
  })

  it('has no route under a collection or built-in Payload URL', async () => {
    const reserved = new Set([...(await allCollections()).keys(), ...PAYLOAD_SEGMENTS])
    const shadowing = ownApiRoutes().filter((url) => {
      const segment = url.split('/')[2]
      if (ALLOWED[segment]?.includes(url)) return false
      // A dynamic first segment (`/api/[x]`) would shadow every collection.
      return reserved.has(segment) || segment.startsWith('[')
    })
    expect(shadowing).toEqual([])
  })

  it.each(Object.keys(ALLOWED))('allows routes under /api/%s only while Payload denies every write', async (slug) => {
    const access = (await allCollections()).get(slug)?.access
    const loggedInAdmin = { req: { user: { id: 1, role: 'admin', collection: 'users' } } }
    for (const operation of ['create', 'update', 'delete'] as const) {
      expect(access?.[operation]).toBeTypeOf('function')
      expect(await access![operation]!(loggedInAdmin as never)).toBe(false)
    }
  })
})
