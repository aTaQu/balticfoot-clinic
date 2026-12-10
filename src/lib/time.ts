/**
 * Parse a user-entered clock time to minutes since midnight, tolerant of the
 * formats people actually type for availability windows: "17:00", "17.00",
 * "17,00", "17" (hours only), "1700" (compact). Returns null for anything
 * unparseable or out of range (hours > 23 / minutes > 59).
 */
export function parseTimeToMinutes(time: string): number | null {
  const t = (time ?? '').trim()
  let h: number
  let min: number
  let m = t.match(/^(\d{1,2})[:.,](\d{1,2})$/) // 17:00 / 17.00 / 17,00
  if (m) {
    h = parseInt(m[1], 10)
    min = parseInt(m[2], 10)
  } else if ((m = t.match(/^(\d{1,2})$/))) {
    // 13 → 13:00
    h = parseInt(m[1], 10)
    min = 0
  } else if ((m = t.match(/^(\d{1,2})(\d{2})$/))) {
    // 1700 → 17:00
    h = parseInt(m[1], 10)
    min = parseInt(m[2], 10)
  } else {
    return null
  }
  if (h > 23 || min > 59) return null
  return h * 60 + min
}

/**
 * Returns the date string (YYYY-MM-DD) `offsetDays` from now in the
 * Europe/Vilnius timezone, handling month/year rollover via local Date
 * arithmetic. Lives here (not in reminders.ts) so both the reminder cron and the
 * patient-reply matcher can share it without a circular import.
 */
export function vilniusDate(offsetDays: number): string {
  const now = new Date()
  const formatter = new Intl.DateTimeFormat('lt-LT', {
    timeZone: 'Europe/Vilnius',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
  const parts = formatter.formatToParts(now)
  const y = Number(parts.find((p) => p.type === 'year')!.value)
  const m = Number(parts.find((p) => p.type === 'month')!.value)
  const d = Number(parts.find((p) => p.type === 'day')!.value)

  const target = new Date(y, m - 1, d + offsetDays)
  const ty = target.getFullYear()
  const tm = String(target.getMonth() + 1).padStart(2, '0')
  const td = String(target.getDate()).padStart(2, '0')
  return `${ty}-${tm}-${td}`
}

/** Today's date (YYYY-MM-DD) in Europe/Vilnius. */
export function getTodayVilnius(): string {
  return vilniusDate(0)
}

/** Tomorrow's date (YYYY-MM-DD) in Europe/Vilnius. */
export function getTomorrowVilnius(): string {
  return vilniusDate(1)
}
