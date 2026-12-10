import { normalizePhone } from '../clients'

/**
 * Messente SMS send (map #14 / SMS phase). Vilnius-only.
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
 * no Messente dependency and stays byte-for-byte on the email path.
 *
 * Auth is HTTP Basic (API username + password). The sender is a NUMERIC virtual
 * number (the brand lives in the message body), which is also the inbound number
 * patients reply to — so there is no alphanumeric sender-ID registration
 * dependency. Env (server-only, set on the Vilnius Railway service):
 *   MESSENTE_API_USERNAME, MESSENTE_API_PASSWORD, MESSENTE_SENDER
 */

const OMNIMESSAGE_URL = 'https://api.messente.com/v1/omnimessage'

export async function sendSms(to: string, text: string): Promise<void> {
  try {
    const username = process.env.MESSENTE_API_USERNAME
    const password = process.env.MESSENTE_API_PASSWORD
    const sender = process.env.MESSENTE_SENDER
    if (!username || !password || !sender) {
      console.error('[notifications] sendSms skipped — MESSENTE_* env not configured')
      return
    }

    const recipient = normalizePhone(to)
    if (!recipient) {
      console.error('[notifications] sendSms skipped — empty/invalid recipient')
      return
    }

    const auth = Buffer.from(`${username}:${password}`).toString('base64')
    const res = await fetch(OMNIMESSAGE_URL, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        to: recipient,
        messages: [{ channel: 'sms', sender, text }],
      }),
    })
    if (!res.ok) {
      const body = await res.text()
      throw new Error(`Messente ${res.status}: ${body}`)
    }
  } catch (err) {
    // Intentionally not rethrowing — mirrors sendEmail.
    console.error(`[notifications] sendSms failed (to=${to}):`, err)
  }
}
