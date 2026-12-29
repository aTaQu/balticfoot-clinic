import type { Payload } from 'payload'
import { formatDateLT } from './format'
import { sendEmail } from './notifications/email'
import type { Service } from '../../payload-types'
import { resolveProfile, type ClinicProfile } from './profile'
import { getTomorrowVilnius } from './time'
import { generateActionToken } from './patientBookingReply'
import { SITE_URL } from './constants'
import { withOptionLabel } from './serviceOptions'

export type RemindersResult = { sent: number; failed: number }

const BOOKINGS = 'bookings' as const

// Re-exported for the cron route and tests that have imported it from here since
// Phase 11 (the implementation moved to time.ts to be shared without a cycle).
export { getTomorrowVilnius, getTodayVilnius } from './time'

/**
 * Choose the reminder channel for a booking — the #21 ladder's first step.
 * Pure, so it is unit-testable without a DB.
 *
 *   profile.sms AND a patient phone → 'sms'   (Vilnius, once the SMS phase is on)
 *   otherwise                       → 'email' (today's path)
 *
 * Under `siauliai` (`profile.sms` false) this ALWAYS returns 'email', so the
 * loop below takes the byte-for-byte unchanged email branch — the Šiauliai
 * invariant, by construction. (The ladder's final "no automated reminder" rung
 * is reached implicitly: a booking with neither a usable phone nor email is a
 * no-op send on the email branch, exactly as before this change.)
 */
export function selectReminderChannel(
  profile: ClinicProfile,
  booking: { patientPhone?: string | null },
): 'sms' | 'email' {
  if (profile.sms && (booking.patientPhone ?? '').trim()) return 'sms'
  return 'email'
}

export async function sendReminders(
  payload: Payload,
  tomorrow?: string,
  // Profile-driven reminder ladder (#21). The SMS rung is gated on `profile.sms`;
  // `siauliai` (sms:false, the default) keeps today's email-only path.
  profile: ClinicProfile = resolveProfile(),
): Promise<RemindersResult> {
  const date = tomorrow ?? getTomorrowVilnius()

  // A range, not equality: online bookings are stored at midnight UTC, but the
  // admin date picker stores noon, so `equals` never found staff bookings.
  const nextDay = new Date(new Date(date).getTime() + 86_400_000).toISOString().split('T')[0]
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { docs: bookings } = await payload.find({
    collection: BOOKINGS as any,
    where: {
      and: [
        { date: { greater_than_equal: date } },
        { date: { less_than: nextDay } },
        { status: { equals: 'confirmed' } },
        { reminderSent: { equals: false } },
      ],
    },
    limit: 1000,
    depth: 1,
  })

  let sent = 0
  let failed = 0

  const settings = await payload.findGlobal({ slug: 'clinic-settings' })

  for (const booking of bookings) {
    const serviceName =
      typeof booking.service === 'object'
        ? withOptionLabel((booking.service as Service).name, booking.serviceOption)
        : ''

    const formattedDate = formatDateLT(booking.date as string)
    const channel = selectReminderChannel(profile, booking)

    try {
      let smsAccepted = false
      if (channel === 'sms') {
        // Ensure the booking has a confirm/cancel link token, then send via
        // Brevo SMS. The provider module is imported dynamically ONLY here, so
        // when `profile.sms` is false it is never loaded — Šiauliai carries no
        // SMS dependency (dead code-path).
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        let token = (booking as any).smsActionToken as string | null | undefined
        if (!token) {
          token = generateActionToken()
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          await payload.update({
            collection: BOOKINGS as any,
            id: booking.id as number,
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            data: { smsActionToken: token } as any,
          })
        }
        const link = `${SITE_URL}/v/${token}`
        const { sendSms } = await import('./notifications/sms')
        const { buildReminderSms } = await import('./notifications/sms-templates')
        smsAccepted = await sendSms(
          booking.patientPhone as string,
          buildReminderSms({
            brandName: profile.site.brandName,
            date,
            time: booking.timeSlot as string,
            link,
          }),
        )
      }

      // The email rung: every booking without a phone (and all of Šiauliai), and
      // an SMS Brevo refused (no credits, sender not approved).
      if (!smsAccepted) {
        if (channel === 'sms' && !booking.patientEmail) {
          throw new Error('SMS not accepted and there is no email to fall back to')
        }
        await sendEmail('booking-reminder', booking.patientEmail as string, {
          patientName: booking.patientName as string,
          serviceName,
          date: formattedDate,
          time: booking.timeSlot as string,
          clinicPhone: settings.phone,
        })
      }

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await payload.update({
        collection: BOOKINGS as any,
        id: booking.id as number,
        data: { reminderSent: true },
      })

      sent++
    } catch (err) {
      console.error(`[reminders] Failed to send reminder for booking ${booking.id}:`, err)
      failed++
    }
  }

  return { sent, failed }
}
