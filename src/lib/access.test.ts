import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { getPayload, type Access, type CollectionConfig, type Payload } from 'payload'
import configPromise from '@payload-config'
import { AuditLog } from '../collections/AuditLog'
import { AvailabilityWindows } from '../collections/AvailabilityWindows'
import { BlogPosts } from '../collections/BlogPosts'
import { Bookings } from '../collections/Bookings'
import { Clients } from '../collections/Clients'
import { GiftVouchers } from '../collections/GiftVouchers'
import { Media } from '../collections/Media'
import { PractitionerSchedules } from '../collections/PractitionerSchedules'
import { PractitionerTimeOff } from '../collections/PractitionerTimeOff'
import { Practitioners } from '../collections/Practitioners'
import { Reviews } from '../collections/Reviews'
import { Services } from '../collections/Services'
import { Users } from '../collections/Users'
import { GET as getScheduleRoute } from '@/app/(app)/api/admin/schedule/route'
import { GET as searchClientsRoute } from '@/app/(app)/api/admin/clients/search/route'
import { POST as confirmRoute } from '@/app/(app)/api/admin/bookings/[id]/confirm/route'

/** The role table in docs/DECISIONS.md ("Roles"), then the rules end to end. */

const OPERATIONS = { R: 'read', C: 'create', U: 'update', D: 'delete' } as const

// `own` = limited to the user's own record. Vilnius-only collections are listed
// too: they are checked from their config, as this suite runs as Šiauliai.
const TABLE: [CollectionConfig, { admin: string; staff: string; own?: string; anon?: string }][] = [
  [Users, { admin: 'RCUD', staff: '', own: 'RU' }],
  [Bookings, { admin: 'RCUD', staff: '' }],
  [Clients, { admin: 'RCUD', staff: '' }],
  [GiftVouchers, { admin: 'RCU', staff: '' }],
  [AuditLog, { admin: 'R', staff: '' }],
  [Reviews, { admin: 'R', staff: '' }],
  [AvailabilityWindows, { admin: 'RCUD', staff: 'R' }],
  [PractitionerSchedules, { admin: 'RCUD', staff: 'R' }],
  [PractitionerTimeOff, { admin: 'RCUD', staff: 'R' }],
  [Services, { admin: 'RCUD', staff: 'RCU' }],
  [BlogPosts, { admin: 'RCUD', staff: 'RCUD' }],
  [Media, { admin: 'RCUD', staff: 'RCU', anon: 'R' }],
  [Practitioners, { admin: 'RCUD', staff: 'RU' }],
]

const USERS = {
  admin: { id: 1, role: 'admin' },
  staff: { id: 2, role: 'staff' },
  anon: null,
}

/** Operations a role gets: in full, and limited by a query. */
function granted(collection: CollectionConfig, user: unknown) {
  let full = ''
  let own = ''
  for (const [letter, operation] of Object.entries(OPERATIONS)) {
    // Payload's default when a collection defines no rule: any logged-in user.
    const rule = (collection.access?.[operation] ?? (({ req }) => Boolean(req.user))) as Access
    const result = rule({ req: { user } } as never)
    if (result === true) full += letter
    else if (result) own += letter
  }
  return { full, own }
}

describe('role table', () => {
  it.each(TABLE.map(([collection, expected]) => [collection.slug, collection, expected] as const))(
    '%s',
    (_slug, collection, expected) => {
      expect(granted(collection, USERS.admin)).toEqual({ full: expected.admin, own: '' })
      expect(granted(collection, USERS.staff)).toEqual({ full: expected.staff, own: expected.own ?? '' })
      expect(granted(collection, USERS.anon)).toEqual({ full: expected.anon ?? '', own: '' })
    },
  )

  it('covers every registered collection', async () => {
    const { collections } = await configPromise
    const listed = TABLE.map(([c]) => c.slug)
    const registered = collections.map((c) => c.slug as string).filter((slug) => !slug.startsWith('payload-'))
    expect(registered.filter((slug) => !listed.includes(slug))).toEqual([])
  })
})

const TEST_DOMAIN = '@access-test.example'
const PASSWORD = 'TestOnly123!'
const TEST_DATE = '2099-11-23'

describe('roles end to end', () => {
  let payload: Payload
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let admin: any
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let staff: any
  let bookingId: number
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let settings: any

  async function createLogin(role: 'admin' | 'staff') {
    const email = `${role}${TEST_DOMAIN}`
    const doc = await payload.create({
      collection: 'users',
      data: { name: role, email, password: PASSWORD, role },
    })
    const { token } = await payload.login({ collection: 'users', data: { email, password: PASSWORD } })
    return { ...doc, collection: 'users' as const, token }
  }

  const request = (path: string, token: string, method = 'GET') =>
    new NextRequest(`http://localhost${path}`, { method, headers: { Authorization: `JWT ${token}` } })

  async function cleanup() {
    const bookings = await payload.find({
      collection: 'bookings',
      where: { patientEmail: { like: TEST_DOMAIN } },
      depth: 0,
    })
    for (const { id } of bookings.docs) {
      await payload.delete({ collection: 'audit-log', where: { booking: { equals: id } } })
      await payload.delete({ collection: 'bookings', id })
    }
    await payload.delete({ collection: 'users', where: { email: { like: TEST_DOMAIN } } })
  }

  beforeAll(async () => {
    payload = await getPayload({ config: configPromise })
    await cleanup()
    admin = await createLogin('admin')
    staff = await createLogin('staff')
    settings = await payload.findGlobal({ slug: 'clinic-settings', depth: 0 })
    const service = (await payload.find({ collection: 'services', limit: 1 })).docs[0]
    const booking = await payload.create({
      collection: 'bookings',
      data: {
        service: service.id,
        date: TEST_DATE,
        timeSlot: '10:00',
        status: 'pending',
        source: 'online',
        patientName: 'Access Test',
        patientEmail: `patient${TEST_DOMAIN}`,
        gdprConsent: true,
      },
    })
    bookingId = booking.id
  })

  afterEach(() => vi.unstubAllEnvs())

  afterAll(async () => {
    await payload.updateGlobal({
      slug: 'clinic-settings',
      data: { address: settings.address, notificationEmails: settings.notificationEmails },
    })
    await cleanup()
  })

  it('bookings: admin reads, staff does not', async () => {
    const args = { collection: 'bookings', id: bookingId, overrideAccess: false } as const
    expect((await payload.findByID({ ...args, user: admin })).patientName).toBe('Access Test')
    await expect(payload.findByID({ ...args, user: staff })).rejects.toThrow()
  })

  it.each(['reviews', 'audit-log'])('%s: admin reads, staff does not', async (slug) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const args = { collection: slug as any, overrideAccess: false }
    await expect(payload.find({ ...args, user: admin })).resolves.toBeDefined()
    await expect(payload.find({ ...args, user: staff })).rejects.toThrow()
  })

  it('clinic settings: staff edits them, but neither sees nor changes who gets the alerts', async () => {
    const seen = await payload.updateGlobal({
      slug: 'clinic-settings',
      data: { address: 'Testo g. 1', notificationEmails: [{ email: `leak${TEST_DOMAIN}` }] },
      overrideAccess: false,
      user: staff,
    })
    expect(seen.notificationEmails ?? []).toEqual([])

    const after = await payload.findGlobal({ slug: 'clinic-settings', depth: 0 })
    expect(after.address).toBe('Testo g. 1')
    const emails = (list: { email: string }[]) => list.map((r) => r.email)
    expect(emails(after.notificationEmails)).toEqual(emails(settings.notificationEmails))
  })

  it('clinic settings: admin changes who gets the alerts', async () => {
    const after = await payload.updateGlobal({
      slug: 'clinic-settings',
      data: { notificationEmails: [{ email: `owner${TEST_DOMAIN}` }] },
      overrideAccess: false,
      user: admin,
    })
    expect(after.notificationEmails.map((r) => r.email)).toEqual([`owner${TEST_DOMAIN}`])
  })

  it("practitioners: staff edits the card, but not the linked login", async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const PRACTITIONERS = 'practitioners' as any
    const media = (await payload.find({ collection: 'media', limit: 1, depth: 0 })).docs[0]
    const doc = await payload.create({
      collection: PRACTITIONERS,
      data: { name: 'Access Test', photo: media.id, active: false, user: admin.id },
    })
    try {
      await payload.update({
        collection: PRACTITIONERS,
        id: doc.id,
        data: { title: 'Podologė', user: staff.id },
        overrideAccess: false,
        user: staff,
      })
      const after = await payload.findByID({ collection: PRACTITIONERS, id: doc.id, depth: 0 })
      expect(after).toMatchObject({ title: 'Podologė', user: admin.id })
    } finally {
      await payload.delete({ collection: PRACTITIONERS, id: doc.id })
    }
  })

  it('schedule route: 200 for admin, 403 for staff', async () => {
    const path = `/api/admin/schedule?from=${TEST_DATE}`
    expect((await getScheduleRoute(request(path, admin.token))).status).toBe(200)
    expect((await getScheduleRoute(request(path, staff.token))).status).toBe(403)
  })

  it('client search route: 403 for staff', async () => {
    vi.stubEnv('CLINIC_PROFILE', 'vilnius') // the route is a 404 on Šiauliai
    expect((await searchClientsRoute(request('/api/admin/clients/search?q=', staff.token))).status).toBe(403)
  })

  it('booking actions: 403 for staff leaves the booking alone, admin confirms', async () => {
    const confirm = (token: string) =>
      confirmRoute(request(`/api/admin/bookings/${bookingId}/confirm`, token, 'POST'), {
        params: Promise.resolve({ id: String(bookingId) }),
      })
    const status = async () => (await payload.findByID({ collection: 'bookings', id: bookingId })).status

    expect((await confirm(staff.token)).status).toBe(403)
    expect(await status()).toBe('pending')
    expect((await confirm(admin.token)).status).toBe(200)
    expect(await status()).toBe('confirmed')
  })
})
