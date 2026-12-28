import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { getPayload, type Payload } from 'payload'
import configPromise from '@payload-config'

/**
 * `users` access by role. Asserted with `overrideAccess: false` and a real user,
 * i.e. exactly what the admin UI and REST API enforce.
 */

const TEST_DOMAIN = '@users-access-test.example'
const PASSWORD = 'TestOnly123!'

let payload: Payload
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let admin: any
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let staff: any

async function createUser(local: string, role: 'admin' | 'staff') {
  const doc = await payload.create({
    collection: 'users',
    data: { name: local, email: `${local}${TEST_DOMAIN}`, password: PASSWORD, role },
  })
  return { ...doc, collection: 'users' as const }
}

const cleanup = () => payload.delete({ collection: 'users', where: { email: { like: TEST_DOMAIN } } })

const roleOf = async (id: number) => (await payload.findByID({ collection: 'users', id, depth: 0 })).role

beforeAll(async () => {
  payload = await getPayload({ config: configPromise })
  await cleanup()
  admin = await createUser('admin', 'admin')
  staff = await createUser('staff', 'staff')
})

afterAll(cleanup)

describe('users access — staff', () => {
  it('cannot change their own role', async () => {
    await payload
      .update({ collection: 'users', id: staff.id, data: { role: 'admin' }, overrideAccess: false, user: staff })
      .catch(() => null)
    expect(await roleOf(staff.id)).toBe('staff')
  })

  it("cannot change another user's record", async () => {
    await expect(
      payload.update({ collection: 'users', id: admin.id, data: { name: 'X' }, overrideAccess: false, user: staff }),
    ).rejects.toThrow()
  })

  it('cannot create a user', async () => {
    await expect(
      payload.create({
        collection: 'users',
        data: { name: 'new', email: `new${TEST_DOMAIN}`, password: PASSWORD, role: 'staff' },
        overrideAccess: false,
        user: staff,
      }),
    ).rejects.toThrow()
  })

  it('cannot delete a user, themselves included', async () => {
    const victim = await createUser('victim', 'staff')
    for (const id of [victim.id, staff.id]) {
      await expect(
        payload.delete({ collection: 'users', id, overrideAccess: false, user: staff }),
      ).rejects.toThrow()
    }
  })

  it('sees only their own record', async () => {
    const found = await payload.find({ collection: 'users', overrideAccess: false, user: staff })
    expect(found.docs.map((d) => d.id)).toEqual([staff.id])
  })

  it('cannot unlock an account', async () => {
    await expect(
      payload.unlock({
        collection: 'users',
        data: { email: `admin${TEST_DOMAIN}`, password: PASSWORD },
        overrideAccess: false,
        req: { user: staff },
      }),
    ).rejects.toThrow()
  })

  it('can change their own name and password', async () => {
    const own = await createUser('own', 'staff')
    await payload.update({
      collection: 'users',
      id: own.id,
      data: { name: 'Renamed', password: 'Changed123!' },
      overrideAccess: false,
      user: own,
    })
    const login = await payload.login({
      collection: 'users',
      data: { email: `own${TEST_DOMAIN}`, password: 'Changed123!' },
    })
    expect(login.user?.name).toBe('Renamed')
  })
})

describe('users access — admin', () => {
  it('can create a user, change their role and delete them', async () => {
    const created = await payload.create({
      collection: 'users',
      data: { name: 'made', email: `made${TEST_DOMAIN}`, password: PASSWORD, role: 'staff' },
      overrideAccess: false,
      user: admin,
    })
    await payload.update({
      collection: 'users',
      id: created.id,
      data: { role: 'admin' },
      overrideAccess: false,
      user: admin,
    })
    expect(await roleOf(created.id)).toBe('admin')
    await payload.delete({ collection: 'users', id: created.id, overrideAccess: false, user: admin })
    const left = await payload.count({ collection: 'users', where: { id: { equals: created.id } } })
    expect(left.totalDocs).toBe(0)
  })
})
