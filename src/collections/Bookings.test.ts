import { describe, it, expect, beforeAll, afterEach } from 'vitest'
import { getPayload, type Payload } from 'payload'
import configPromise from '@payload-config'
import { getAvailability } from '../lib/availability'
import { cancelBooking, confirmBooking } from '../lib/bookingActions'

/**
 * Manual staff booking (ticket #18 / T7) — integration behaviour.
 *
 * Runs under the DEFAULT profile (no CLINIC_PROFILE → siauliai). This is
 * deliberate: manual booking has NO profile flag, so the staff-source
 * behaviours are the owner-signed-off Šiauliai narrowing — they must be
 * observable on the live Šiauliai config exactly as asserted here.
 *
 * Far-future August Monday to avoid clashing with the other suites' dates.
 */
function nextWeekdayUTC(targetDay: number, fromISO = '2099-08-03'): string {
  const d = new Date(fromISO)
  while (d.getUTCDay() !== targetDay) d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString().split('T')[0]
}

const MON = nextWeekdayUTC(1)
const SVC_SLUG = 'iaugusio-nago-gydymas' // 30-min service

let payload: Payload
let serviceId: number
let adminUserId: number
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let adminUser: any

beforeAll(async () => {
  payload = await getPayload({ config: configPromise })
  const svc = await payload.find({
    collection: 'services',
    where: { slug: { equals: SVC_SLUG } },
    limit: 1,
  })
  serviceId = svc.docs[0].id as number
  const users = await payload.find({ collection: 'users', limit: 1 })
  adminUser = users.docs[0]
  adminUserId = adminUser.id as number
})

afterEach(async () => {
  const bookings = await payload.find({
    collection: 'bookings',
    where: { date: { equals: MON } },
    limit: 200,
  })
  await Promise.all(bookings.docs.map((b) => payload.delete({ collection: 'bookings', id: b.id })))

  const windows = await payload.find({
    collection: 'availability-windows',
    where: { date: { equals: MON } },
    limit: 200,
  })
  await Promise.all(windows.docs.map((w) => payload.delete({ collection: 'availability-windows', id: w.id })))
})

// Simulates the admin create form: a direct payload.create with no `source`
// (the online path is the only one that stamps 'online') and an authenticated
// `user` (so the status field's user-aware default pre-selects `confirmed`,
// exactly as the real admin form seeds it).
async function createStaffBooking(data: Record<string, unknown> = {}) {
  return payload.create({
    collection: 'bookings',
    user: adminUser,
    data: {
      service: serviceId,
      date: MON,
      timeSlot: '09:00',
      patientName: 'Registratūros Pacientas',
      patientPhone: '+37060000088',
      // intentionally omit source, status, gdprConsent — the hooks derive them
      ...data,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any,
  })
}

describe('manual staff booking — source / status / consent', () => {
  it('stamps source=staff, defaults to confirmed, and auto-sets gdprConsent', async () => {
    const booking = await createStaffBooking()
    const found = await payload.findByID({ collection: 'bookings', id: booking.id })

    expect((found as { source?: string }).source).toBe('staff')
    expect(found.status).toBe('confirmed')
    // gdprConsent was omitted entirely — the practitioner attests offline consent.
    expect(found.gdprConsent).toBe(true)
    // endTime computed from the 30-min service.
    expect(found.endTime).toBe('09:30')
  })

  it('is overridable to pending at create', async () => {
    const booking = await createStaffBooking({ status: 'pending' })
    const found = await payload.findByID({ collection: 'bookings', id: booking.id })
    expect(found.status).toBe('pending')
    expect((found as { source?: string }).source).toBe('staff')
  })

  it('applies durationOverride to the computed endTime', async () => {
    const booking = await createStaffBooking({ durationOverride: 45 })
    const found = await payload.findByID({ collection: 'bookings', id: booking.id })
    // 45 min override on a 30-min service → 09:00 + 45 = 09:45
    expect(found.endTime).toBe('09:45')
    expect((found as { durationOverride?: number }).durationOverride).toBe(45)
  })
})

describe('manual staff booking — times already passed', () => {
  it('is accepted: only online booking is limited to upcoming times', async () => {
    const booking = await createStaffBooking({ date: '2020-01-06', timeSlot: '08:00' })
    try {
      const found = await payload.findByID({ collection: 'bookings', id: booking.id })
      expect(found.date).toContain('2020-01-06')
      expect(found.status).toBe('confirmed')
    } finally {
      await payload.delete({ collection: 'bookings', id: booking.id })
    }
  })
})

describe('manual staff booking — occupancy', () => {
  it('a staff booking still blocks the slot for online availability', async () => {
    // Open a window so the slot would otherwise be bookable online.
    await payload.create({
      collection: 'availability-windows',
      data: { date: MON, startTime: '09:00', endTime: '12:00' },
    })

    // Staff books 09:00 (bypassing any availability re-check).
    await createStaffBooking({ timeSlot: '09:00' })

    const availability = await getAvailability(payload, MON, SVC_SLUG)
    expect('error' in availability).toBe(false)
    if ('error' in availability) return

    const slot = availability.slots.find((s) => s.time === '09:00')
    expect(slot?.available).toBe(false)
  })
})

describe('manual staff booking — lifecycle holds', () => {
  it('a confirmed staff booking can still be cancelled through the audited action', async () => {
    const booking = await createStaffBooking() // confirmed by default
    const found = await payload.findByID({ collection: 'bookings', id: booking.id })
    expect(found.status).toBe('confirmed')

    const result = await cancelBooking(payload, booking.id as number, adminUserId, 'Pacientas atšaukė')
    expect('error' in result).toBe(false)
    if ('error' in result) return
    expect(result.booking.status).toBe('cancelled')
  })

  it('a pending staff booking can still be confirmed through the audited action', async () => {
    const booking = await createStaffBooking({ status: 'pending' })
    const result = await confirmBooking(payload, booking.id as number, adminUserId)
    expect('error' in result).toBe(false)
    if ('error' in result) return
    expect(result.booking.status).toBe('confirmed')
  })
})
