import { describe, it, expect, beforeAll } from 'vitest'
import { getPayload, type Payload } from 'payload'
import configPromise from '@payload-config'

/**
 * Media files are shown on the public site (blog featured images, specialist
 * photos), so anonymous visitors must be able to read them. Writes stay
 * admin-only.
 */

let payload: Payload

beforeAll(async () => {
  payload = await getPayload({ config: configPromise })
})

describe('media access', () => {
  it('lets an anonymous visitor read media', async () => {
    await expect(
      payload.find({ collection: 'media', overrideAccess: false, limit: 1 }),
    ).resolves.toHaveProperty('docs')
  })

  it('does not let an anonymous visitor delete media', async () => {
    await expect(
      payload.delete({ collection: 'media', where: {}, overrideAccess: false }),
    ).rejects.toThrow()
  })
})
