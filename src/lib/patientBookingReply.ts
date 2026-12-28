import { randomBytes } from 'crypto'
import type { Payload } from 'payload'
import type { Booking, Service } from '../../payload-types'
import { formatDateLT } from './format'
import { sendEmail } from './notifications/email'
import { isUpcoming } from './clinicTime'
import { withOptionLabel } from './serviceOptions'

/**
 * Patient self-service confirm/cancel (map #14 / SMS phase, Option A — link-only).
 *
 * The day-before reminder SMS carries a tokenised link to a page with
 * **Patvirtinti / Atšaukti** buttons. There is NO SMS reply path (no TAIP/NE, no
 * inbound webhook) — the link is the only affordance.
 *
 * The reminder targets ALREADY-CONFIRMED bookings (that is what `sendReminders`
 * queries), so:
 *   - **cancel** (Atšaukti) → `confirmed` → `cancelled`, with an automatic
 *     reason, the patient cancellation email, and the owner alert (reusing the
 *     staff cancellation templates). It writes NO AuditLog entry — `audit-log`
 *     stays a staff-action log (`audit-log.user` is required), consistent with
 *     the reviews feature keeping AuditLog booking-only. A patient-initiated
 *     cancel is recorded by the booking's status + cancellationReason +
 *     updatedAt and the owner alert, which is how the owner finds out.
 *   - **confirm** (Patvirtinti) → the booking is already confirmed, so this is a
 *     patient ATTENDANCE acknowledgement: it stamps `patientConfirmedAt`
 *     (surfaced to staff, cuts no-show uncertainty) and changes no status.
 *
 * Everything here is reached only under `profile.sms` (Vilnius). Šiauliai never
 * sends an SMS, so no link is ever issued and this module is never exercised.
 */

export type PatientReplyAction = 'confirm' | 'cancel'

export type PatientReplyOutcome = 'cancelled' | 'acknowledged' | 'noop'

export interface PatientReplyResult {
  outcome: PatientReplyOutcome
  status: string
}

export const PATIENT_CANCEL_REASON = 'Atšaukta paciento per nuorodą'

const BOOKINGS = 'bookings' as const

/**
 * What a tap should do to a booking in a given status. Pure, so the decision is
 * unit-testable without a DB.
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

export function resolveServiceName(booking: Booking): string {
  return typeof booking.service === 'object'
    ? withOptionLabel((booking.service as Service).name, booking.serviceOption)
    : ''
}

/**
 * Apply a patient action (from the link page) to a booking. Idempotent and
 * state-guarded via `resolvePatientReplyEffect`; a no-op returns the unchanged
 * status. Notification failures never throw (fire-and-forget, like the rest of
 * the booking layer).
 */
export async function applyPatientReply(
  payload: Payload,
  bookingId: number,
  action: PatientReplyAction,
): Promise<PatientReplyResult> {
  let booking: Booking
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    booking = await payload.findByID({ collection: BOOKINGS as any, id: bookingId })
  } catch {
    return { outcome: 'noop', status: 'unknown' }
  }
  if (!booking) return { outcome: 'noop', status: 'unknown' }

  // The link outlives the visit: a tap after it started must not cancel a past booking.
  if (!isUpcoming(booking.date.split('T')[0], booking.timeSlot)) {
    return { outcome: 'noop', status: booking.status }
  }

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
  const reason = PATIENT_CANCEL_REASON
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const updated = await payload.update({
    collection: BOOKINGS as any,
    id: bookingId,
    data: { status: 'cancelled', cancellationReason: reason },
  })

  // No AuditLog row: `audit-log` stays a staff-action log (its `user` is
  // required). The owner learns of a patient-initiated cancel through the
  // owner alert below + the booking's status/reason/updatedAt.
  //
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
