import { randomBytes } from 'crypto'
import type { Payload } from 'payload'
import type { Booking, Service } from '../../payload-types'
import { formatDateLT } from './format'
import { sendEmail } from './notifications/email'
import { normalizePhone } from './clients'
import { getTodayVilnius } from './time'

/**
 * Patient self-service confirm/cancel (map #14 / SMS phase, Option B hybrid).
 *
 * The day-before reminder SMS lets a patient respond two equivalent ways:
 *   - reply **TAIP** (confirm) or **NE** (cancel) to the numeric sender, OR
 *   - tap a tokenised link to a page with **Patvirtinti / Atšaukti** buttons.
 * Both paths funnel through `applyPatientReply` so the behaviour is identical.
 *
 * The reminder targets ALREADY-CONFIRMED bookings (that is what `sendReminders`
 * queries), so:
 *   - **cancel** (NE / Atšaukti) → `confirmed` → `cancelled`, with an automatic
 *     reason, the patient cancellation email, and the owner alert (mirrors the
 *     staff `cancelBooking` notifications) — but NO AuditLog entry: the audit log
 *     stays a staff-action log (its `user` is required and a patient has none),
 *     and the cancellation is recorded by the booking's status + reason +
 *     `updatedAt` + the owner alert. This keeps the Šiauliai audit path untouched.
 *   - **confirm** (TAIP / Patvirtinti) → the booking is already confirmed, so this
 *     is a patient ATTENDANCE acknowledgement: it stamps `patientConfirmedAt`
 *     (surfaced to staff, cuts no-show uncertainty) and changes no status.
 *
 * Everything here is reached only under `profile.sms` (Vilnius). Šiauliai never
 * sends an SMS, so no reply/link ever arrives and this module is never exercised.
 */

export type PatientReplyAction = 'confirm' | 'cancel'

export type PatientReplyOutcome = 'cancelled' | 'acknowledged' | 'noop'

export interface PatientReplyResult {
  outcome: PatientReplyOutcome
  status: string
}

export const PATIENT_CANCEL_REASON_SMS = 'Atšaukta paciento SMS žinute'
export const PATIENT_CANCEL_REASON_LINK = 'Atšaukta paciento per nuorodą'

const BOOKINGS = 'bookings' as const

/**
 * Strict reply parsing — no fuzzy interpretation (locked spec). Trim, lowercase,
 * exact `taip` → confirm, `ne` → cancel, anything else → null (ignored, no-op).
 */
export function parseReply(text: string | null | undefined): PatientReplyAction | null {
  const t = (text ?? '').trim().toLowerCase()
  if (t === 'taip') return 'confirm'
  if (t === 'ne') return 'cancel'
  return null
}

/**
 * What a reply/tap should do to a booking in a given status. Pure, so the
 * decision is unit-testable without a DB.
 *  - a `confirmed` booking: confirm → acknowledge, cancel → cancel.
 *  - anything else (already cancelled/rejected, or an unexpected pending): no-op.
 *    The reminder only goes to confirmed bookings, so other states are defensive.
 */
export function resolvePatientReplyEffect(
  status: string,
  action: PatientReplyAction,
): PatientReplyOutcome {
  if (status !== 'confirmed') return 'noop'
  return action === 'confirm' ? 'acknowledged' : 'cancelled'
}

/** An unguessable token for the confirm/cancel link (URL-safe, ~24 chars). */
export function generateActionToken(): string {
  return randomBytes(18).toString('base64url')
}

function resolveServiceName(booking: Booking): string {
  return typeof booking.service === 'object' ? (booking.service as Service).name : ''
}

/**
 * Apply a patient reply (from SMS or the link page) to a booking. Idempotent and
 * state-guarded via `resolvePatientReplyEffect`; a no-op returns the unchanged
 * status. Notification failures never throw (fire-and-forget, like the rest of
 * the booking layer).
 */
export async function applyPatientReply(
  payload: Payload,
  bookingId: number,
  action: PatientReplyAction,
  source: 'sms' | 'link',
): Promise<PatientReplyResult> {
  let booking: Booking
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    booking = await payload.findByID({ collection: BOOKINGS as any, id: bookingId })
  } catch {
    return { outcome: 'noop', status: 'unknown' }
  }
  if (!booking) return { outcome: 'noop', status: 'unknown' }

  const effect = resolvePatientReplyEffect(booking.status, action)
  if (effect === 'noop') return { outcome: 'noop', status: booking.status }

  if (effect === 'acknowledged') {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await payload.update({
      collection: BOOKINGS as any,
      id: bookingId,
      // patientConfirmedAt is a profile.sms-gated field; cast around the
      // generated type built under the siauliai profile.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      data: { patientConfirmedAt: new Date().toISOString() } as any,
    })
    return { outcome: 'acknowledged', status: 'confirmed' }
  }

  // effect === 'cancelled'
  const reason = source === 'sms' ? PATIENT_CANCEL_REASON_SMS : PATIENT_CANCEL_REASON_LINK
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const updated = await payload.update({
    collection: BOOKINGS as any,
    id: bookingId,
    data: { status: 'cancelled', cancellationReason: reason },
  })

  // Fire-and-forget notifications: patient cancellation notice + owner alert,
  // mirroring the staff cancelBooking path (reusing the same templates).
  try {
    const settings = await payload.findGlobal({ slug: 'clinic-settings' })
    const serviceName = resolveServiceName(booking)
    const formattedDate = formatDateLT(booking.date)

    if (booking.patientEmail) {
      void sendEmail('booking-cancelled', booking.patientEmail, {
        patientName: booking.patientName ?? '',
        serviceName,
        date: formattedDate,
        time: booking.timeSlot,
        clinicPhone: settings.phone,
        cancellationReason: reason,
      })
    }
    for (const recipient of settings.notificationEmails) {
      void sendEmail('booking-cancelled-alert', recipient.email, {
        patientName: booking.patientName,
        serviceName,
        date: formattedDate,
        time: booking.timeSlot,
        cancellationReason: reason,
      })
    }
  } catch {
    // Notification set-up failed — must never break the cancellation write.
  }

  return { outcome: 'cancelled', status: updated.status }
}

/** Find a booking by its SMS action token (for the link page / action route). */
export async function findBookingByToken(
  payload: Payload,
  token: string,
): Promise<Booking | null> {
  const t = (token ?? '').trim()
  if (!t) return null
  const { docs } = await payload.find({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    collection: BOOKINGS as any,
    // smsActionToken is a profile.sms-gated field.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    where: { smsActionToken: { equals: t } } as any,
    limit: 1,
    depth: 1,
  })
  return (docs[0] as Booking) ?? null
}

/**
 * Resolve which booking an inbound SMS reply refers to. The reply carries only
 * the sender's phone number, so match the normalised phone against upcoming
 * confirmed bookings that were reminded, preferring the soonest. Returns null if
 * no plausible booking is found (the webhook then no-ops).
 */
export async function findBookingByInboundSender(
  payload: Payload,
  sender: string,
): Promise<Booking | null> {
  const normalized = normalizePhone(sender)
  if (!normalized) return null

  const today = getTodayVilnius()
  const { docs } = await payload.find({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    collection: BOOKINGS as any,
    where: {
      and: [
        { status: { equals: 'confirmed' } },
        { reminderSent: { equals: true } },
        { date: { greater_than_equal: today } },
      ],
    },
    limit: 100,
    depth: 1,
    sort: 'date',
  })

  const match = (docs as Booking[]).find(
    (b) => normalizePhone(b.patientPhone) === normalized,
  )
  return match ?? null
}
