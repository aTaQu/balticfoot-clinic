import { parseTimeToMinutes } from './time'

const VILNIUS_CLOCK = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Vilnius',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

/**
 * The clinic's wall clock: civil date (YYYY-MM-DD) and minutes since midnight in
 * Europe/Vilnius. Slots are stored as clinic-local dates and times, so "has this
 * passed?" must never be asked of the server's (UTC) or the visitor's clock.
 */
export function clinicNow(now: Date = new Date()): { date: string; minutes: number } {
  const parts = VILNIUS_CLOCK.formatToParts(now)
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)!.value
  return {
    date: `${get('year')}-${get('month')}-${get('day')}`,
    minutes: Number(get('hour')) * 60 + Number(get('minute')),
  }
}

/**
 * Whether a slot is still ahead: online booking takes today's later times, but
 * not one that has started (at 14:00 the 14:00 slot is gone).
 */
export function isUpcoming(date: string, time: string, now: Date = new Date()): boolean {
  const clinic = clinicNow(now)
  if (date !== clinic.date) return date > clinic.date
  const minutes = parseTimeToMinutes(time)
  return minutes !== null && minutes > clinic.minutes
}
