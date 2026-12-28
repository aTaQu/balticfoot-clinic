import { describe, it, expect, beforeAll, afterEach } from 'vitest'
import { getPayload, type Payload } from 'payload'
import configPromise from '@payload-config'
import { createBooking } from './bookings'
import { profiles } from './profile'

// Monday in 2099 — guaranteed open day
function nextWeekdayUTC(targetDay: number, fromISO = '2099-06-01'): string {
  const d = new Date(fromISO)
  while (d.getUTCDay() !== targetDay) d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString().split('T')[0]
}

const MON = nextWeekdayUTC(1)
const SVC = 'iaugusio-nago-gydymas'  // 30-min service

const VALID_INPUT = {
  serviceSlug: SVC,
  date: MON,
  timeSlot: '09:00',
  patientName: 'Test Pacientas',
  patientPhone: '+37060000099',
  patientEmail: 'test@example.com',
  gdprConsent: true,
}

let payload: Payload

beforeAll(async () => {
  payload = await getPayload({ config: configPromise })
})

afterEach(async () => {
  // Clean up test bookings and windows for the test date
  const bookings = await payload.find({
    collection: 'bookings',
    where: { date: { equals: MON } },
    limit: 200,
  })
  await Promise.all(
    bookings.docs.map((b) => payload.delete({ collection: 'bookings', id: b.id })),
  )

  const windows = await payload.find({
    collection: 'availability-windows',
    where: { date: { equals: MON } },
    limit: 200,
  })
  await Promise.all(
    windows.docs.map((w) => payload.delete({ collection: 'availability-windows', id: w.id })),
  )
})

// Open a window so the slot is bookable — default-closed means createBooking's
// availability re-check rejects any slot outside a Darbo laikas window.
async function createWindow(startTime = '09:00', endTime = '18:00') {
  return payload.create({
    collection: 'availability-windows',
    data: { date: MON, startTime, endTime },
  })
}

describe('createBooking', () => {
  it('valid input creates a pending booking and returns summary', async () => {
    await createWindow()
    const result = await createBooking(payload, VALID_INPUT)
    expect('error' in result).toBe(false)
    if ('error' in result) return

    expect(result.booking.date).toBe(MON)
    expect(result.booking.timeSlot).toBe('09:00')
    expect(result.booking.serviceName).toBe('Įaugusio nago korekcija')

    // Verify it's actually in the DB with status pending
    const found = await payload.findByID({ collection: 'bookings', id: result.booking.id })
    expect(found.status).toBe('pending')
    expect(found.gdprConsent).toBe(true)
    // Online path is stamped source=online and stays pending (unchanged by T7).
    expect((found as { source?: string }).source).toBe('online')
  })

  it('missing gdprConsent returns 400', async () => {
    const result = await createBooking(payload, { ...VALID_INPUT, gdprConsent: false })
    expect('error' in result).toBe(true)
    if ('error' in result) expect(result.status).toBe(400)
  })

  it('missing patientName returns 400', async () => {
    const result = await createBooking(payload, { ...VALID_INPUT, patientName: '' })
    expect('error' in result).toBe(true)
    if ('error' in result) expect(result.status).toBe(400)
  })

  it('missing both phone and email returns 400', async () => {
    // bookings.ts requires at least one contact method, not both individually.
    const result = await createBooking(payload, { ...VALID_INPUT, patientPhone: '', patientEmail: '' })
    expect('error' in result).toBe(true)
    if ('error' in result) expect(result.status).toBe(400)
  })

  it('unknown service slug returns 404', async () => {
    const result = await createBooking(payload, { ...VALID_INPUT, serviceSlug: 'does-not-exist' })
    expect('error' in result).toBe(true)
    if ('error' in result) expect(result.status).toBe(404)
  })

  it('inactive service returns 404', async () => {
    const svc = await payload.find({ collection: 'services', where: { slug: { equals: SVC } }, limit: 1 })
    const svcId = svc.docs[0].id
    await payload.update({ collection: 'services', id: svcId, data: { active: false } })
    try {
      const result = await createBooking(payload, VALID_INPUT)
      expect('error' in result).toBe(true)
      if ('error' in result) expect(result.status).toBe(404)
    } finally {
      await payload.update({ collection: 'services', id: svcId, data: { active: true } })
    }
  })

  it('race condition: second booking for same slot returns 409', async () => {
    await createWindow()
    // First booking succeeds
    const first = await createBooking(payload, VALID_INPUT)
    expect('error' in first).toBe(false)

    // Second booking for same slot is blocked because first is PENDING
    const second = await createBooking(payload, VALID_INPUT)
    expect('error' in second).toBe(true)
    if ('error' in second) expect(second.status).toBe(409)
  })

  it('passing the siauliai profile creates a pending booking as the default path does (invariant)', async () => {
    await createWindow()
    const result = await createBooking(payload, VALID_INPUT, profiles.siauliai)
    expect('error' in result).toBe(false)
    if ('error' in result) return

    expect(result.booking.serviceName).toBe('Įaugusio nago korekcija')
    const found = await payload.findByID({ collection: 'bookings', id: result.booking.id })
    expect(found.status).toBe('pending')
    expect(found.gdprConsent).toBe(true)
  })

  // Šiauliai invariant for the client directory (#24): under siauliai the
  // clients collection is unregistered and createBooking never runs
  // find-or-create — so no `client` is linked and the patient* snapshot is
  // written verbatim, exactly as before this change.
  it('under siauliai, createBooking links no client and keeps the patient snapshot verbatim', async () => {
    expect(profiles.siauliai.clients).toBe(false)
    expect(payload.config.collections.map((c) => c.slug)).not.toContain('clients')

    await createWindow()
    const result = await createBooking(payload, VALID_INPUT, profiles.siauliai)
    expect('error' in result).toBe(false)
    if ('error' in result) return

    const found = await payload.findByID({ collection: 'bookings', id: result.booking.id })
    // No directory link on a Šiauliai booking.
    expect((found as { client?: unknown }).client ?? null).toBeNull()
    // Patient fields are the frozen snapshot, as entered.
    expect(found.patientName).toBe(VALID_INPUT.patientName)
    expect(found.patientPhone).toBe(VALID_INPUT.patientPhone)
    expect(found.patientEmail).toBe(VALID_INPUT.patientEmail)
  })
})

describe('createBooking: times that have already passed', () => {
  // 2099-06 is summer: Vilnius = UTC+3, so 09:00 UTC is 12:00 at the clinic.
  const NOON = new Date(`${MON}T09:00:00Z`)

  it('refuses a slot that has started today and stores nothing', async () => {
    await createWindow()
    for (const timeSlot of ['09:00', '12:00']) {
      const result = await createBooking(payload, { ...VALID_INPUT, timeSlot }, profiles.siauliai, NOON)
      expect(result).toMatchObject({ status: 409 })
    }
    const stored = await payload.count({ collection: 'bookings', where: { date: { equals: MON } } })
    expect(stored.totalDocs).toBe(0)
  })

  it('accepts a later slot the same day', async () => {
    await createWindow()
    const result = await createBooking(payload, { ...VALID_INPUT, timeSlot: '12:30' }, profiles.siauliai, NOON)
    expect('error' in result).toBe(false)
  })

  it('refuses a past date', async () => {
    await createWindow()
    const nextDay = new Date(NOON.getTime() + 24 * 3600_000)
    expect(await createBooking(payload, VALID_INPUT, profiles.siauliai, nextDay)).toMatchObject({ status: 409 })
  })
})
