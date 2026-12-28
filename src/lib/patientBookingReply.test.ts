import { describe, it, expect, vi, afterEach } from 'vitest'
import {
  resolvePatientReplyEffect,
  generateActionToken,
  applyPatientReply,
  PATIENT_CANCEL_REASON,
} from './patientBookingReply'
import * as emailMod from './notifications/email'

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
  const created: { collection: string; data: Record<string, unknown> }[] = []
  return {
    updates,
    created,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    findByID: async () => booking as any,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    update: async ({ data }: any) => {
      updates.push(data)
      Object.assign(booking, data)
      return { ...booking }
    },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    create: async ({ collection, data }: any) => {
      created.push({ collection, data })
      return { id: 1, ...data }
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
  it('cancel on a confirmed booking → cancelled + reason + NO audit row + patient & owner emails', async () => {
    const booking = baseBooking()
    const payload = fakePayload(booking)
    const spy = vi.spyOn(emailMod, 'sendEmail').mockResolvedValue(true)

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const result = await applyPatientReply(payload as any, 1, 'cancel')

    expect(result).toEqual({ outcome: 'cancelled', status: 'cancelled' })
    expect(payload.updates[0]).toMatchObject({
      status: 'cancelled',
      cancellationReason: PATIENT_CANCEL_REASON,
    })
    // No AuditLog row — audit-log stays a staff-action log (booking-only).
    expect(payload.created).toHaveLength(0)
    // The owner is notified of the patient-initiated cancel via the alert email.
    expect(spy).toHaveBeenCalledWith('booking-cancelled', 'jonas@example.com', expect.any(Object))
    expect(spy).toHaveBeenCalledWith('booking-cancelled-alert', 'owner@clinic.lt', expect.any(Object))
  })

  it('confirm on a confirmed booking → acknowledged, stamps patientConfirmedAt, no status change, no audit, no email', async () => {
    const booking = baseBooking()
    const payload = fakePayload(booking)
    const spy = vi.spyOn(emailMod, 'sendEmail').mockResolvedValue(true)

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const result = await applyPatientReply(payload as any, 1, 'confirm')

    expect(result).toEqual({ outcome: 'acknowledged', status: 'confirmed' })
    expect(payload.updates[0]).toHaveProperty('patientConfirmedAt')
    expect(payload.updates[0]).not.toHaveProperty('status')
    expect(payload.created).toHaveLength(0)
    expect(spy).not.toHaveBeenCalled()
  })

  it('changes nothing once the visit has started', async () => {
    const payload = fakePayload({ ...baseBooking(), date: '2020-01-15T00:00:00.000Z' })
    const spy = vi.spyOn(emailMod, 'sendEmail').mockResolvedValue(true)

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect((await applyPatientReply(payload as any, 1, 'cancel')).outcome).toBe('noop')
    expect(payload.updates).toHaveLength(0)
    expect(spy).not.toHaveBeenCalled()
  })

  it('no-ops on an already-cancelled booking (no update, no audit, no email)', async () => {
    const booking = { ...baseBooking(), status: 'cancelled' }
    const payload = fakePayload(booking)
    const spy = vi.spyOn(emailMod, 'sendEmail').mockResolvedValue(true)

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const result = await applyPatientReply(payload as any, 1, 'cancel')

    expect(result).toEqual({ outcome: 'noop', status: 'cancelled' })
    expect(payload.updates).toHaveLength(0)
    expect(payload.created).toHaveLength(0)
    expect(spy).not.toHaveBeenCalled()
  })
})
