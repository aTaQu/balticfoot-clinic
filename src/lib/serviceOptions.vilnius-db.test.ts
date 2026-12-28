import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { getPayload, type Payload } from 'payload'
import configPromise from '@payload-config'
import { getAvailability } from './availability'
import { confirmBooking } from './bookingActions'
import { createBooking } from './bookings'
import * as emailMod from './notifications/email'
import { seedServiceOptions } from './seeds/vilnius'
import { VILNIUS_SERVICES } from './services-catalog.vilnius'

/** Prices and times by nail count, from the seed to a saved booking. */

const SLUG = 'iaugusio-nago-gydymas'
const DAY = '2099-06-01' // a Monday
const CATALOG = VILNIUS_SERVICES.find((s) => s.slug === SLUG)!
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>

let payload: Payload
let practitioner: number

const service = async (slug = SLUG) =>
  (await payload.find({ collection: 'services', where: { slug: { equals: slug } } })).docs[0]
const clearBookings = () => payload.delete({ collection: 'bookings', where: { date: { equals: DAY } } })
const setOptions = (options: Row[]) =>
  payload.update({ collection: 'services', where: { slug: { equals: SLUG } }, data: { options } as Row })
const book = (over: Row = {}) =>
  createBooking(payload, {
    serviceSlug: SLUG,
    serviceOption: '3–4 nagai',
    date: DAY,
    timeSlot: '10:00',
    patientName: 'Testas Variantas',
    patientPhone: '+37060000123',
    patientEmail: 'variantas@example.lt',
    gdprConsent: true,
    practitioner,
    ...over,
  })
const saved = async () =>
  (await payload.find({ collection: 'bookings', where: { date: { equals: DAY } }, depth: 0 })).docs[0]

beforeAll(async () => {
  payload = await getPayload({ config: configPromise })
  // The boot seed's own work on a database that had no options yet.
  await seedServiceOptions(payload)
  await setOptions(CATALOG.options!)
  const found = await payload.find({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    collection: 'practitioners' as any,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    where: { active: { equals: true } } as any,
  })
  practitioner = found.docs[0].id as number
})
beforeEach(async () => {
  await clearBookings()
  vi.spyOn(emailMod, 'sendEmail').mockResolvedValue(true)
})
afterEach(async () => {
  vi.restoreAllMocks()
  await setOptions(CATALOG.options!)
})
afterAll(async () => {
  await clearBookings()
})

describe('online booking', () => {
  it('reserves the upper time of the chosen option and keeps its label and price', async () => {
    expect(await book()).toMatchObject({
      booking: { serviceName: 'Įaugusio nago korekcija, 3–4 nagai' },
    })
    expect(await saved()).toMatchObject({
      serviceOption: '3–4 nagai',
      serviceOptionPrice: 'nuo 120 €',
      endTime: '11:20',
    })
    const alert = vi.mocked(emailMod.sendEmail).mock.calls.find(([t]) => t === 'new-booking-alert')
    expect(alert?.[2]).toMatchObject({ serviceName: 'Įaugusio nago korekcija, 3–4 nagai' })
  })

  it('refuses a missing or unknown option, and an option on a service without any', async () => {
    expect(await book({ serviceOption: null })).toMatchObject({ status: 400 })
    expect(await book({ serviceOption: '7 nagai' })).toMatchObject({ status: 400 })
    expect(await book({ serviceSlug: 'konsultacija' })).toMatchObject({ status: 400 })
    expect(await saved()).toBeUndefined()
  })

  it('offers only times the chosen option fits into', async () => {
    await book({ timeSlot: '10:00', serviceOption: '1 nagas' }) // 10:00–10:40
    const free = async (option: string) => {
      const res = await getAvailability(payload, DAY, SLUG, undefined, practitioner, undefined, option)
      if ('error' in res) throw new Error(res.error)
      return res.slots.filter((s) => s.available).map((s) => s.time)
    }
    expect(await free('1 nagas')).toContain('09:00')
    expect(await free('3–4 nagai')).not.toContain('09:00') // would run to 10:20
    expect(await free('3–4 nagai')).toContain('08:30')
    expect(await getAvailability(payload, DAY, SLUG, undefined, practitioner, undefined, '7 nagai')).toMatchObject({
      status: 404,
    })
  })
})

describe('a saved booking', () => {
  it('keeps its price and time when the option is edited before it is confirmed', async () => {
    await book()
    await setOptions([{ label: '3–4 nagai', price: 999, duration: 15 }])
    const admin = (await payload.find({ collection: 'users', limit: 1 })).docs[0]
    const before = await saved()
    expect(await confirmBooking(payload, before.id as number, admin.id as number)).toMatchObject({
      booking: { status: 'confirmed' },
    })
    expect(await saved()).toMatchObject({ serviceOptionPrice: 'nuo 120 €', endTime: '11:20' })
    await payload.delete({ collection: 'audit-log', where: { booking: { equals: before.id } } })
  })

  it('follows a new choice, a new service and staff\'s own duration', async () => {
    await book()
    const { id } = await saved()
    const change = (data: Row) => payload.update({ collection: 'bookings', id, data })
    expect(await change({ serviceOption: '2 nagai' })).toMatchObject({ serviceOptionPrice: '100 €', endTime: '10:50' })
    expect(await change({ durationOverride: 30 })).toMatchObject({ endTime: '10:30' })
    const other = await service('karpu-prieziura')
    expect(await change({ service: other.id, durationOverride: null })).toMatchObject({
      serviceOption: null,
      serviceOptionPrice: null,
      endTime: '11:00',
    })
  })
})

describe('the seed', () => {
  it('leaves options an admin has edited alone', async () => {
    await setOptions([{ label: '1 nagas', price: 77, duration: 40 }])
    await seedServiceOptions(payload)
    expect((await service()).options).toMatchObject([{ label: '1 nagas', price: 77 }])
  })

  it('refuses two options with the same label', async () => {
    const { id } = await service()
    await expect(
      payload.update({
        collection: 'services',
        id,
        data: { options: [{ label: '1 nagas', price: 1, duration: 30 }, { label: '1 Nagas', price: 2, duration: 30 }] },
      }),
    ).rejects.toThrow()
  })
})
