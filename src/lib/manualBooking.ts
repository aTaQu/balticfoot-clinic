/**
 * Manual staff booking — backend-derived source, status default, and
 * create-time notification gating (map #14 / ticket #18 / T7).
 *
 * These are pure decision functions, co-located and unit-tested, used by the
 * Bookings collection hooks. Keeping the rules here (rather than inline in the
 * collection config) is the repo convention — the hook stays thin and the
 * behaviour is testable without booting Payload.
 *
 * IMPORTANT — the Šiauliai narrowing (owner-signed-off 2026-12-08): unlike the
 * other Vilnius tickets, manual booking has NO profile flag. `source` is the
 * sole discriminator, so these rules run on BOTH clinics. On Šiauliai too an
 * admin-created booking now defaults confirmed + GDPR auto-set, sends the
 * patient a confirmation when an email is present, and never fires the owner
 * self-alert. The online/widget path (`createBooking`) is unchanged on both
 * clinics: it sets `source: 'online'` and `status: 'pending'` explicitly, so
 * none of the staff branches below apply to it.
 */

export type BookingSource = 'online' | 'staff'
export type BookingStatus = 'pending' | 'confirmed' | 'rejected' | 'cancelled'

/**
 * Backend-derived booking origin. The online `createBooking` path is the ONLY
 * path that sets `source: 'online'` explicitly; every other create (the Payload
 * admin create form) is a manual staff booking. Never user-ticked, never
 * inferred from status.
 */
export function deriveBookingSource(providedSource: unknown): BookingSource {
  return providedSource === 'online' ? 'online' : 'staff'
}

/**
 * Initial status for a staff-created booking.
 *
 * Default is `confirmed` (a booking the practitioner enters herself needs no
 * approval). It is overridable to `pending` at create: the admin create form
 * pre-selects `confirmed` (user-aware `defaultValue`) and a staff member may
 * switch the dropdown to `pending`. We honour an explicit `pending` only when
 * an authenticated user made the choice (`hasUser`); any other value — and any
 * programmatic create without a user — resolves to `confirmed`, so the default
 * is deterministic regardless of how the form seeds its initial value.
 *
 * Post-create status changes are NOT handled here — they go only through the
 * audited confirm/reject/cancel actions (the status field is locked on edit).
 */
export function resolveStaffStatus(
  providedStatus: unknown,
  hasUser: boolean,
): BookingStatus {
  // Admin form (authenticated staff): default confirmed, honour an explicit
  // pending the staff member picked. The create form pre-selects `confirmed`
  // via the field's user-aware defaultValue, so "leave it" → confirmed and
  // switching the dropdown → pending.
  if (hasUser) {
    return providedStatus === 'pending' ? 'pending' : 'confirmed'
  }
  // Programmatic create (seed / local API / future server code, no user):
  // honour an explicitly provided status, default to confirmed when absent.
  // This keeps direct `payload.create({ status: 'pending' })` fixtures pending.
  return (providedStatus as BookingStatus) ?? 'confirmed'
}

/**
 * Whether the afterChange create hook should send the patient a
 * `booking-confirmed` email. Only for a staff create that is confirmed and has
 * a patient email. (The owner self-alert is suppressed for staff bookings by
 * construction — this hook never sends one; the online owner alert stays in
 * `createBooking`.)
 */
export function shouldSendPatientConfirmation(opts: {
  source: unknown
  status: unknown
  patientEmail?: string | null
}): boolean {
  return (
    opts.source === 'staff' &&
    opts.status === 'confirmed' &&
    !!opts.patientEmail?.trim()
  )
}
