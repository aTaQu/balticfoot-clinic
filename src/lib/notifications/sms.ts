import { normalizePhone } from '../clients'

/**
 * Brevo transactional SMS send (map #14 / SMS phase, Option A — link-only).
 * Vilnius-only.
 *
 * Mirrors `email.ts`: a thin raw-`fetch` wrapper (no SDK, so no new npm
 * dependency and no devcontainer reinstall), reading its secrets lazily at call
 * time, catching and logging every failure and NEVER rethrowing — a notification
 * failure must not break a booking transaction, and must not derail the reminder
 * loop.
 *
 * This module is only ever reached via a dynamic `import()` inside
 * `sendReminders`, gated on `profile.sms`. Under `siauliai` (`profile.sms`
 * false) it is never imported — the structural guarantee that Šiauliai carries
 * no SMS dependency and stays byte-for-byte on the email path.
 *
 * Auth reuses the same `BREVO_API_KEY` as the transactional email layer (SMS and
 * email run on one Brevo account). The sender is a short alphanumeric/numeric
 * sender ID; what Lithuania actually permits (alphanumeric vs a numeric sender)
 * is a go-live decision, so it is env-driven (`BREVO_SMS_SENDER`) with a safe
 * default. Env (server-only, set on the Vilnius Railway service):
 *   BREVO_API_KEY (shared with email), BREVO_SMS_SENDER (optional, default below)
 */

const BREVO_SMS_URL = 'https://api.brevo.com/v3/transactionalSMS/send'
const DEFAULT_SENDER = 'PODOTORIUM' // letters and digits only, max 11

/** Whether Brevo accepted the message (not whether it was delivered). Never throws. */
export async function sendSms(to: string, text: string): Promise<boolean> {
  try {
    const apiKey = process.env.BREVO_API_KEY
    if (!apiKey) {
      console.error('[notifications] sendSms skipped — BREVO_API_KEY not configured')
      return false
    }

    const normalized = normalizePhone(to)
    if (!normalized) {
      console.error('[notifications] sendSms skipped — empty/invalid recipient')
      return false
    }
    // Brevo expects the number in international format without a leading '+'.
    const recipient = normalized.replace(/^\+/, '')
    const sender = process.env.BREVO_SMS_SENDER || DEFAULT_SENDER

    const res = await fetch(BREVO_SMS_URL, {
      method: 'POST',
      headers: {
        'api-key': apiKey,
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        sender,
        recipient,
        content: text,
        type: 'transactional',
        // Off by default at Brevo; Lithuanian letters need it.
        unicodeEnabled: true,
      }),
      signal: AbortSignal.timeout(15_000),
    })
    if (!res.ok) {
      const body = await res.text()
      throw new Error(`Brevo SMS ${res.status}: ${body}`)
    }
    return true
  } catch (err) {
    // Intentionally not rethrowing — mirrors sendEmail.
    console.error(`[notifications] sendSms failed (to=${to}):`, err)
    return false
  }
}
