import { describe, it, expect, vi, afterEach } from 'vitest'
import {
  parseReply,
  resolvePatientReplyEffect,
  generateActionToken,
  applyPatientReply,
  PATIENT_CANCEL_REASON_SMS,
  PATIENT_CANCEL_REASON_LINK,
} from './patientBookingReply'
import * as emailMod from './notifications/email'

describe('parseReply (strict, no fuzzy)', () => {
  it('maps exact taip/ne (case- and whitespace-insensitive)', () => {
    expect(parseReply('taip')).toBe('confirm')
    expect(parseReply('TAIP')).toBe('confirm')
    expect(parseReply('  Taip ')).toBe('confirm')
    expect(parseReply('ne')).toBe('cancel')
    expect(parseReply('NE')).toBe('cancel')
    expect(parseReply(' ne\n')).toBe('cancel')
  })

  it('ignores anything that is not exactly taip/ne', () => {
    for (const t of ['taip.', 'taip prašom', 'yes', 'no', 'nee', 't', '', '  ', null, undefined]) {
      expect(parseReply(t)).toBeNull()
    }
  })
})

describe('resolvePatientReplyEffect', () => {
  it('acts only on confirmed bookings', () => {
    expect(resolvePatientReplyEffect('confirmed', 'confirm')).toBe('acknowledged')
    expect(resolvePatientReplyEffect('confirmed', 'cancel')).toBe('cancelled')
  })
  it('no-ops on any other status', () => {
    for (const s of ['pending', 'cancelled', 'rejected', 'unknown']) {
      expect(resolvePatientReplyEffect(s, 'confirm')).toBe('noop')
      expect(resolvePatientReplyEffect(s, 'cancel')).toBe('noop')
    }
  })
})

describe('generateActionToken', () => {
  it('is URL-safe, long enough, and unique', () => {
    const a = generateActionToken()
    const b = generateActionToken()
    expect(a).toMatch(/^[A-Za-z0-9_-]+$/)
    expect(a.length).toBeGreaterThanOrEqual(20)
    expect(a).not.toBe(b)
  })
})

// --- applyPatientReply orchestration (fake payload, spied email) -------------

interface FakeBooking {
  id: number
  status: string
  service: { name: string }
  date: string
  timeSlot: string
  patientName: string
  patientEmail?: string | null
  patientPhone?: string | null
  patientConfirmedAt?: string | null
  cancellationReason?: string | null
}

function fakePayload(booking: FakeBooking) {
  const updates: Record<string, unknown>[] = []
  return {
    updates,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    findByID: async () => booking as any,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    update: async ({ data }: any) => {
      updates.push(data)
      Object.assign(booking, data)
      return { ...booking }
    },
    findGlobal: async () => ({
      phone: '+370 600 00000',
      notificationEmails: [{ email: 'owner@clinic.lt' }],
    }),
  }
}

const baseBooking = (): FakeBooking => ({
  id: 1,
  status: 'confirmed',
  service: { name: 'Pedikiūras' },
  date: '2099-01-15',
  timeSlot: '14:00',
  patientName: 'Jonas',
  patientEmail: 'jonas@example.com',
  patientPhone: '+37060000000',
})

afterEach(() => vi.restoreAllMocks())

describe('applyPatientReply', () => {
  it('cancel on a confirmed booking → cancelled + reason + patient & owner emails', async () => {
    const booking = baseBooking()
    const payload = fakePayload(booking)
    const spy = vi.spyOn(emailMod, 'sendEmail').mockResolvedValue(undefined)

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const result = await applyPatientReply(payload as any, 1, 'cancel', 'sms')

    expect(result).toEqual({ outcome: 'cancelled', status: 'cancelled' })
    expect(payload.updates[0]).toMatchObject({
      status: 'cancelled',
      cancellationReason: PATIENT_CANCEL_REASON_SMS,
    })
    expect(spy).toHaveBeenCalledWith('booking-cancelled', 'jonas@example.com', expect.any(Object))
    expect(spy).toHaveBeenCalledWith('booking-cancelled-alert', 'owner@clinic.lt', expect.any(Object))
  })

  it('cancel via link uses the link reason', async () => {
    const booking = baseBooking()
    const payload = fakePayload(booking)
    vi.spyOn(emailMod, 'sendEmail').mockResolvedValue(undefined)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await applyPatientReply(payload as any, 1, 'cancel', 'link')
    expect(payload.updates[0]).toMatchObject({ cancellationReason: PATIENT_CANCEL_REASON_LINK })
  })

  it('confirm on a confirmed booking → acknowledged, stamps patientConfirmedAt, no status change, no email', async () => {
    const booking = baseBooking()
    const payload = fakePayload(booking)
    const spy = vi.spyOn(emailMod, 'sendEmail').mockResolvedValue(undefined)

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const result = await applyPatientReply(payload as any, 1, 'confirm', 'sms')

    expect(result).toEqual({ outcome: 'acknowledged', status: 'confirmed' })
    expect(payload.updates[0]).toHaveProperty('patientConfirmedAt')
    expect(payload.updates[0]).not.toHaveProperty('status')
    expect(spy).not.toHaveBeenCalled()
  })

  it('no-ops on an already-cancelled booking (no update, no email)', async () => {
    const booking = { ...baseBooking(), status: 'cancelled' }
    const payload = fakePayload(booking)
    const spy = vi.spyOn(emailMod, 'sendEmail').mockResolvedValue(undefined)

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const result = await applyPatientReply(payload as any, 1, 'cancel', 'sms')

    expect(result).toEqual({ outcome: 'noop', status: 'cancelled' })
    expect(payload.updates).toHaveLength(0)
    expect(spy).not.toHaveBeenCalled()
  })
})
