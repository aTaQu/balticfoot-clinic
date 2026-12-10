/**
 * SMS message bodies (map #14 / SMS phase). Vilnius-only, Lithuanian.
 *
 * Pure string builders — no env, no I/O — so they are unit-testable and so this
 * module stays a dead code-path on Šiauliai (only reached via the dynamic import
 * in `sendReminders`, gated on `profile.sms`).
 *
 * The sender is a numeric number, so the clinic brand goes in the body. Kept
 * short: Lithuanian diacritics force UCS-2 encoding (70 chars/segment), so the
 * wording aims to stay within ~2 segments. Purely informational (a reminder is a
 * transactional service message, never marketing).
 */

export interface ReminderSmsArgs {
  clinicName: string
  /** Pre-formatted Lithuanian date, e.g. "2026 m. balandžio 15 d." */
  date: string
  /** Start time, e.g. "14:00". */
  time: string
  /** Absolute confirm/cancel link, e.g. "https://www.podologija-vilnius.lt/v/<token>". */
  link: string
}

/**
 * Day-before reminder with the dual confirm/cancel affordance: reply TAIP/NE, or
 * tap the link. Both do the same thing (confirm attendance / cancel the visit).
 */
export function buildReminderSms({ clinicName, date, time, link }: ReminderSmsArgs): string {
  return (
    `${clinicName}: primename apie vizitą ${date} ${time}. ` +
    `Patvirtinkite atsakydami TAIP, atšaukite – NE. ` +
    `Arba: ${link}`
  )
}
