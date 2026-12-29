/**
 * SMS message bodies (map #14 / SMS phase). Vilnius-only, Lithuanian.
 *
 * Pure string builders — no env, no I/O — so they are unit-testable and so this
 * module stays a dead code-path on Šiauliai (only reached via the dynamic import
 * in `sendReminders`, gated on `profile.sms`).
 *
 * The clinic brand goes in the body. Kept short: Lithuanian diacritics force
 * UCS-2 encoding, where two billed segments hold 134 characters; a test keeps
 * the message within that. Purely informational (a reminder is a transactional service message,
 * never marketing).
 */

export interface ReminderSmsArgs {
  brandName: string
  /** Short date, e.g. "2026-04-15" (the long form costs a third segment). */
  date: string
  /** Start time, e.g. "14:00". */
  time: string
  /** Absolute confirm/cancel link, e.g. "https://www.podotorium.lt/v/<token>". */
  link: string
}

/**
 * Day-before reminder with a single confirm/cancel affordance: tap the link to a
 * page with Patvirtinti / Atšaukti buttons (Option A — link-only, no SMS reply).
 */
export function buildReminderSms({ brandName, date, time, link }: ReminderSmsArgs): string {
  return (
    `${brandName}: primename apie vizitą ${date} ${time}. ` +
    `Patvirtinkite arba atšaukite: ${link}`
  )
}
