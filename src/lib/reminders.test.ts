import { describe, it, expect, beforeAll, afterEach, vi } from 'vitest'
import { getPayload, type Payload } from 'payload'
import configPromise from '@payload-config'
import { sendReminders, selectReminderChannel } from './reminders'
import * as emailMod from './notifications/email'
import { profiles } from './profile'

// The Messente send module is dynamically imported inside sendReminders ONLY on
// the SMS branch (profile.sms true). Mock it so we can assert it is NEVER reached
// on the Šiauliai (email) path — the dead-code-path guarantee.
vi.mock('./notifications/sms', () => ({ sendSms: vi.fn() }))
import { sendSms } from './notifications/sms'

// Far-future date used as "tomorrow" in tests
const TEST_TOMORROW = '2099-11-15'

let payload: Payload
let serviceId: number

beforeAll(async () => {
  payload = await getPayload({ config: configPromise })
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const services = await payload.find({ collection: 'services' as any, where: { active: { equals: true } }, limit: 1 })
  serviceId = services.docs[0].id as number
})

afterEach(async () => {
  vi.restoreAllMocks()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const bookings = await payload.find({
    collection: 'bookings' as any,
    where: { date: { equals: TEST_TOMORROW } },
    limit: 200,
  })
  await Promise.all(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    bookings.docs.map((b) => payload.delete({ collection: 'bookings' as any, id: b.id })),
  )
})

async function createBooking(overrides: Record<string, unknown> = {}) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return payload.create({
    collection: 'bookings' as any,
    data: {
      service: serviceId,
      date: TEST_TOMORROW,
      timeSlot: '10:00',
      status: 'confirmed',
      patientName: 'Test Reminder',
      patientPhone: '+37060000099',
      patientEmail: 'reminder-test@example.com',
      gdprConsent: true,
      reminderSent: false,
      ...overrides,
    },
  })
}

describe('sendReminders', () => {
  it('sends email and sets reminderSent=true for confirmed booking with reminderSent=false', async () => {
    const booking = await createBooking()
    vi.spyOn(emailMod, 'sendEmail').mockResolvedValue(undefined)

    const result = await sendReminders(payload, TEST_TOMORROW)

    expect(result.sent).toBe(1)
    expect(result.failed).toBe(0)
    expect(emailMod.sendEmail).toHaveBeenCalledWith(
      'booking-reminder',
      'reminder-test@example.com',
      expect.objectContaining({ patientName: 'Test Reminder' }),
    )

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const updated = await payload.findByID({ collection: 'bookings' as any, id: booking.id as number })
    expect(updated.reminderSent).toBe(true)
  })

  it('skips booking with reminderSent=true', async () => {
    await createBooking({ reminderSent: true })
    vi.spyOn(emailMod, 'sendEmail').mockResolvedValue(undefined)

    const result = await sendReminders(payload, TEST_TOMORROW)

    expect(result.sent).toBe(0)
    expect(result.failed).toBe(0)
    expect(emailMod.sendEmail).not.toHaveBeenCalled()
  })

  it('skips pending booking for tomorrow', async () => {
    await createBooking({ status: 'pending' })
    vi.spyOn(emailMod, 'sendEmail').mockResolvedValue(undefined)

    const result = await sendReminders(payload, TEST_TOMORROW)

    expect(result.sent).toBe(0)
    expect(emailMod.sendEmail).not.toHaveBeenCalled()
  })

  it('passing the siauliai profile sends the email reminder exactly as the default (invariant)', async () => {
    // siauliai has sms:false, so the ladder is email-only — byte-for-byte today's path.
    const booking = await createBooking()
    vi.spyOn(emailMod, 'sendEmail').mockResolvedValue(undefined)

    const result = await sendReminders(payload, TEST_TOMORROW, profiles.siauliai)

    expect(result).toEqual({ sent: 1, failed: 0 })
    expect(emailMod.sendEmail).toHaveBeenCalledWith(
      'booking-reminder',
      'reminder-test@example.com',
      expect.objectContaining({ patientName: 'Test Reminder' }),
    )
    // Dead-code-path guarantee: the SMS provider module is never reached on the
    // Šiauliai (sms:false) path, even though the booking has a phone number.
    expect(sendSms).not.toHaveBeenCalled()

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const updated = await payload.findByID({ collection: 'bookings' as any, id: booking.id as number })
    expect(updated.reminderSent).toBe(true)
  })
})

describe('selectReminderChannel (ladder step 1)', () => {
  it('Šiauliai (sms:false) always picks email, even with a phone', () => {
    expect(selectReminderChannel(profiles.siauliai, { patientPhone: '+37060000000' })).toBe('email')
    expect(selectReminderChannel(profiles.siauliai, { patientPhone: null })).toBe('email')
  })

  it('Vilnius (sms:true) picks SMS when a phone is present, else email', () => {
    expect(selectReminderChannel(profiles.vilnius, { patientPhone: '+37060000000' })).toBe('sms')
    expect(selectReminderChannel(profiles.vilnius, { patientPhone: '  ' })).toBe('email')
    expect(selectReminderChannel(profiles.vilnius, { patientPhone: null })).toBe('email')
    expect(selectReminderChannel(profiles.vilnius, {})).toBe('email')
  })
})
