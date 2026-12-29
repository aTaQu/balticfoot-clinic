import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { getPayload, type Payload } from 'payload'
import configPromise from '@payload-config'
import { getAvailability } from './availability'
import { confirmBooking } from './bookingActions'
import { createBooking } from './bookings'
import * as emailMod from './notifications/email'
import { applyPriceList } from './seeds/vilnius'
import { UNKNOWN_SERVICE_SLUG } from './serviceOptions'
import { VILNIUS_SERVICES } from './services-catalog.vilnius'

/** Prices and times by nail count, from the seed to a saved booking. */

const SLUG = 'iaugusio-nago-tvarkymas'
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
    serviceOption: '3 ir daugiau nagų',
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
      booking: { serviceName: 'Įaugusių nagų tvarkymas (onichokriptozė), 3 ir daugiau nagų' },
    })
    expect(await saved()).toMatchObject({
      serviceOption: '3 ir daugiau nagų',
      serviceOptionPrice: 'nuo 120 €',
      endTime: '11:30',
    })
    const alert = vi.mocked(emailMod.sendEmail).mock.calls.find(([t]) => t === 'new-booking-alert')
    expect(alert?.[2]).toMatchObject({ serviceName: 'Įaugusių nagų tvarkymas (onichokriptozė), 3 ir daugiau nagų' })
  })

  it('refuses a missing or unknown option, and an option on a service without any', async () => {
    expect(await book({ serviceOption: null })).toMatchObject({ status: 400 })
    expect(await book({ serviceOption: '7 nagai' })).toMatchObject({ status: 400 })
    expect(await book({ serviceSlug: 'konsultacija' })).toMatchObject({ status: 400 })
    expect(await saved()).toBeUndefined()
  })

  it('offers only times the chosen option fits into', async () => {
    await book({ timeSlot: '10:00', serviceOption: '1 nagas' }) // 10:00–10:45
    const free = async (option: string) => {
      const res = await getAvailability(payload, DAY, SLUG, undefined, practitioner, undefined, option)
      if ('error' in res) throw new Error(res.error)
      return res.slots.filter((s) => s.available).map((s) => s.time)
    }
    expect(await free('1 nagas')).toContain('09:00')
    expect(await free('3 ir daugiau nagų')).not.toContain('09:00') // would run to 10:30
    expect(await free('3 ir daugiau nagų')).toContain('08:30')
    expect(await getAvailability(payload, DAY, SLUG, undefined, practitioner, undefined, '7 nagai')).toMatchObject({
      status: 404,
    })
  })
})

describe('a saved booking', () => {
  it('keeps its price and time when the option is edited before it is confirmed', async () => {
    await book()
    await setOptions([{ label: '3 ir daugiau nagų', price: 999, duration: 15 }])
    const admin = (await payload.find({ collection: 'users', limit: 1 })).docs[0]
    const before = await saved()
    expect(await confirmBooking(payload, before.id as number, admin.id as number)).toMatchObject({
      booking: { status: 'confirmed' },
    })
    expect(await saved()).toMatchObject({ serviceOptionPrice: 'nuo 120 €', endTime: '11:30' })
    await payload.delete({ collection: 'audit-log', where: { booking: { equals: before.id } } })
  })

  it('follows a new choice, a new service and staff\'s own duration', async () => {
    await book()
    const { id } = await saved()
    const change = (data: Row) => payload.update({ collection: 'bookings', id, data })
    expect(await change({ serviceOption: '2 nagai' })).toMatchObject({ serviceOptionPrice: 'nuo 90 €', endTime: '11:00' })
    expect(await change({ durationOverride: 30 })).toMatchObject({ endTime: '10:30' })
    const other = await service('higienine-pedu-prieziura')
    expect(await change({ service: other.id, durationOverride: null })).toMatchObject({
      serviceOption: null,
      serviceOptionPrice: null,
      endTime: '11:00',
    })
  })
})

describe('a booking made before a price change', () => {
  it('keeps its length when it is confirmed, moved or edited afterwards', async () => {
    const slug = 'hiperkeratozes-prieziura'
    const svc = await service(slug)
    try {
      await book({ serviceSlug: slug, serviceOption: null })
      expect(await saved()).toMatchObject({ endTime: '11:00' })
      await payload.update({ collection: 'services', id: svc.id, data: { duration: 30 } })

      const { id } = await saved()
      const change = (data: Row) => payload.update({ collection: 'bookings', id, data })
      expect(await change({ status: 'confirmed' })).toMatchObject({ endTime: '11:00' })
      expect(await change({ timeSlot: '12:00' })).toMatchObject({ endTime: '13:00' })
      expect(await change({ durationOverride: 45 })).toMatchObject({ endTime: '12:45' })
      expect(await change({ patientName: 'Kitas Vardas' })).toMatchObject({ endTime: '12:45' })
      expect(await change({ durationOverride: null })).toMatchObject({ endTime: '12:30' })
    } finally {
      await payload.update({ collection: 'services', id: svc.id, data: { duration: svc.duration } })
    }
  })
})

describe('„Nežinau“', () => {
  it('reserves an hour', async () => {
    await book({ serviceSlug: UNKNOWN_SERVICE_SLUG, serviceOption: null })
    expect(await saved()).toMatchObject({ endTime: '11:00' })
  })
})

describe('the price list, applied to a live database', () => {
  it('updates services in place, keeps old bookings, and runs only once', async () => {
    // The state before it: the old slug and price, no headings, no new services.
    await payload.update({ collection: 'services', where: { id: { exists: true } }, data: { category: null } })
    const added = ['itin-sudetinga-probleminiu-pedu-prieziura', UNKNOWN_SERVICE_SLUG]
    await payload.delete({ collection: 'services', where: { slug: { in: added } } })
    const { id: serviceId } = await service()
    await payload.update({
      collection: 'services',
      id: serviceId,
      data: {
        slug: 'iaugusio-nago-gydymas',
        name: 'Įaugusio nago korekcija',
        options: [{ label: '3–4 nagai', price: 120, priceTo: 140, duration: 80 }],
      },
    })
    await book({ serviceSlug: 'iaugusio-nago-gydymas', serviceOption: '3–4 nagai' })
    const before = await saved()

    await applyPriceList(payload)

    const after = await service()
    expect(after).toMatchObject({ id: serviceId, name: CATALOG.name })
    expect(after.options!.map((o) => [o.label, o.price, o.duration])).toEqual(
      CATALOG.options!.map((o) => [o.label, o.price, o.duration]),
    )
    const all = await payload.find({
      collection: 'services',
      where: { slug: { in: VILNIUS_SERVICES.map((s) => s.slug) }, active: { equals: true } },
      sort: 'order',
      limit: 100,
    })
    expect(all.docs.map((s) => s.slug)).toEqual(VILNIUS_SERVICES.map((s) => s.slug))

    // Confirming the old booking keeps the service, option, price and time.
    const confirmed = await payload.update({
      collection: 'bookings', id: before.id, data: { status: 'confirmed' }, depth: 0,
    })
    expect(confirmed).toMatchObject({
      service: serviceId, serviceOption: '3–4 nagai', serviceOptionPrice: 'nuo 120 €', endTime: '11:20',
    })

    // A later admin edit survives the next boot.
    await payload.update({ collection: 'services', id: serviceId, data: { name: 'Pervadinta' } })
    await applyPriceList(payload)
    expect((await service()).name).toBe('Pervadinta')
    await payload.update({ collection: 'services', id: serviceId, data: { name: CATALOG.name } })
  })
})

describe('the seed', () => {
  it('leaves options an admin has edited alone', async () => {
    await setOptions([{ label: '1 nagas', price: 77, duration: 40 }])
    await applyPriceList(payload)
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
