import type { Payload } from 'payload'
import { isUpcoming } from './clinicTime'
import { parseTimeToMinutes } from './time'
import { resolveProfile, type ClinicProfile } from './profile'
import { findServiceOption } from './serviceOptions'

export type Slot = { time: string; available: boolean }
export type AvailabilityOk = { slots: Slot[] }
export type AvailabilityErr = { error: string; status: 400 | 404 }
export type AvailabilityResult = AvailabilityOk | AvailabilityErr

export type AvailableDatesOk = { dates: string[] }
export type AvailableDatesResult = AvailableDatesOk | AvailabilityErr

/** A practitioner id (grafikas mode); null/undefined under windows mode. */
export type PractitionerId = string | number

function minutesToTime(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

function overlaps(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && aEnd > bStart
}

/** Add `days` calendar days to a YYYY-MM-DD string, returning YYYY-MM-DD. */
function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().split('T')[0]
}

/** Normalise a Payload date field (ISO string or Date object) to YYYY-MM-DD. */
function toDateString(value: string | Date): string {
  const s = typeof value === 'string' ? value : value.toISOString()
  return s.split('T')[0]
}

type WindowLike = { startTime?: string | null; endTime?: string | null }

/**
 * Default-closed slot computation for a single day: emit clock-grid slots that
 * fit fully inside an open window, flagging each unavailable if it overlaps a
 * booking. Windows with an unparseable time are skipped. Shared by
 * `getAvailability` (one date) and `getAvailableDates` (range), and by BOTH
 * schedule modes — the two-mode engine differs only in how the open windows
 * for a day are resolved, never in how slots are cut from them.
 *
 * Slots that have already started (clinic time) are left out rather than flagged
 * unavailable, which the wizard would announce as "užimta" (taken).
 */
function computeDaySlots(
  date: string,
  now: Date,
  windows: WindowLike[],
  occupied: [number, number][],
  duration: number,
  slotInterval: number,
): Slot[] {
  const slots: Slot[] = []
  for (const w of windows) {
    const winStart = parseTimeToMinutes(w.startTime ?? '')
    const winEnd = parseTimeToMinutes(w.endTime ?? '')
    if (winStart === null || winEnd === null) continue
    // Snap the first candidate up to the clock grid (multiples of the interval).
    const first = Math.ceil(winStart / slotInterval) * slotInterval
    for (let start = first; start + duration <= winEnd; start += slotInterval) {
      const time = minutesToTime(start)
      if (!isUpcoming(date, time, now)) continue
      const end = start + duration
      const available = !occupied.some(([os, oe]) => overlaps(start, end, os, oe))
      slots.push({ time, available })
    }
  }
  slots.sort((a, b) => a.time.localeCompare(b.time))
  return slots
}

// ===========================================================================
// Grafikas materialisation (Vilnius, map #14 / ticket #16) — PURE helpers.
//
// Vilnius bookable time for a day = (recurring schedule bands for that weekday
// ∪ one-off openings on that date) − time-off punch-outs. These functions do
// the interval arithmetic with no Payload dependency, so the whole weekday-
// expansion/collision model is unit-testable without booting a DB (the booted
// config is always the default `siauliai` profile in-process). `#23`'s
// dashboard reuses `materialiseDayWindows` as the shared expansion primitive.
// ===========================================================================

export type Weekday =
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'friday'
  | 'saturday'
  | 'sunday'

/**
 * The weekday of a YYYY-MM-DD civil date, derived TZ-stably against
 * Europe/Vilnius (the clinic's zone, matching the reminder cron). Noon UTC is
 * used as the instant so the civil date never rolls over when interpreted in
 * Vilnius (UTC+2/+3).
 */
export function weekdayOf(isoDate: string): Weekday {
  const instant = new Date(`${isoDate}T12:00:00Z`)
  const name = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Europe/Vilnius',
    weekday: 'long',
  })
    .format(instant)
    .toLowerCase()
  return name as Weekday
}

type Interval = [number, number]

/** Merge overlapping/touching intervals into a sorted, disjoint set. */
function mergeIntervals(intervals: Interval[]): Interval[] {
  if (intervals.length === 0) return []
  const sorted = [...intervals].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const out: Interval[] = [[sorted[0][0], sorted[0][1]]]
  for (let i = 1; i < sorted.length; i++) {
    const last = out[out.length - 1]
    const [s, e] = sorted[i]
    if (s <= last[1]) last[1] = Math.max(last[1], e)
    else out.push([s, e])
  }
  return out
}

/** Remove `[cutStart, cutEnd)` from each interval, splitting where it bisects. */
function subtractInterval(intervals: Interval[], cutStart: number, cutEnd: number): Interval[] {
  const out: Interval[] = []
  for (const [s, e] of intervals) {
    if (cutEnd <= s || cutStart >= e) {
      out.push([s, e]) // no overlap
      continue
    }
    if (cutStart > s) out.push([s, cutStart])
    if (cutEnd < e) out.push([cutEnd, e])
  }
  return out
}

export interface ScheduleBand {
  days?: (string | null)[] | null
  startTime?: string | null
  endTime?: string | null
}
export interface OneOffWindow {
  date: string | Date
  startTime?: string | null
  endTime?: string | null
}
export interface TimeOffRow {
  startDate: string | Date
  endDate?: string | Date | null
  startTime?: string | null
  endTime?: string | null
}

/**
 * The open windows for one practitioner on one date: union the weekday's
 * schedule bands with the day's one-off openings, then subtract every
 * overlapping punch-out. Collision rule v1 (map #14): the union is computed
 * first and punch-outs are subtracted last, so a punch-out ALWAYS wins — a
 * whole-day block (times empty) clears the day even over an explicit one-off
 * opening. Returns disjoint `{startTime,endTime}` windows ready for
 * `computeDaySlots`.
 */
export function materialiseDayWindows(
  date: string,
  bands: ScheduleBand[],
  oneOffs: OneOffWindow[],
  timeOff: TimeOffRow[],
): WindowLike[] {
  const weekday = weekdayOf(date)
  const open: Interval[] = []

  for (const b of bands) {
    if (!b.days || !b.days.includes(weekday)) continue
    const s = parseTimeToMinutes(b.startTime ?? '')
    const e = parseTimeToMinutes(b.endTime ?? '')
    if (s === null || e === null || e <= s) continue
    open.push([s, e])
  }
  for (const w of oneOffs) {
    if (toDateString(w.date) !== date) continue
    const s = parseTimeToMinutes(w.startTime ?? '')
    const e = parseTimeToMinutes(w.endTime ?? '')
    if (s === null || e === null || e <= s) continue
    open.push([s, e])
  }

  let merged = mergeIntervals(open)

  for (const t of timeOff) {
    const startD = toDateString(t.startDate)
    const endD = t.endDate != null ? toDateString(t.endDate) : startD
    if (date < startD || date > endD) continue
    const ts = parseTimeToMinutes(t.startTime ?? '')
    const te = parseTimeToMinutes(t.endTime ?? '')
    if (ts === null || te === null || te <= ts) {
      // Whole-day block (times empty/invalid) — punch-out wins the whole day.
      merged = []
      break
    }
    merged = subtractInterval(merged, ts, te)
  }

  return merged.map(([s, e]) => ({ startTime: minutesToTime(s), endTime: minutesToTime(e) }))
}

// ===========================================================================
// Resolvers — the two-mode seam (map #14 / ticket #16).
//
// `resolveOpenWindows` branches on `profile.scheduleMode`:
//   - windows  (Šiauliai): today's EXACT `availability-windows` range query,
//              no practitioner filter — byte-for-byte unchanged.
//   - grafikas (Vilnius):  a bounded set of range queries per practitioner,
//              expanded in memory per date via `materialiseDayWindows`.
// Occupancy is resolved the same way — windows counts all bookings (single
// shared resource); grafikas counts that practitioner's bookings only (each
// has their own chair).
// ===========================================================================

function groupByDate<T extends { date: string | Date }>(docs: T[]): Map<string, T[]> {
  const map = new Map<string, T[]>()
  for (const d of docs) {
    const key = toDateString(d.date)
    const arr = map.get(key)
    if (arr) arr.push(d)
    else map.set(key, [d])
  }
  return map
}

async function resolveGrafikasWindows(
  payload: Payload,
  from: string,
  to: string,
  practitionerId: PractitionerId | null,
): Promise<Map<string, WindowLike[]>> {
  const map = new Map<string, WindowLike[]>()
  // No practitioner → nothing to resolve (the picker auto-selects the single
  // launch practitioner; a missing id simply yields no online slots).
  if (practitionerId == null) return map

  const [schedules, timeOff, oneOffs] = await Promise.all([
    payload.find({
      // Vilnius-only collections / fields: the siauliai-built types omit them.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      collection: 'practitioner-schedules' as any,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      where: { practitioner: { equals: practitionerId } } as any,
      limit: 500,
    }),
    payload.find({
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      collection: 'practitioner-time-off' as any,
      where: {
        and: [
          { practitioner: { equals: practitionerId } },
          { startDate: { less_than: to } },
          { endDate: { greater_than_equal: from } },
        ],
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } as any,
      limit: 500,
    }),
    payload.find({
      collection: 'availability-windows',
      where: {
        and: [
          { date: { greater_than_equal: from } },
          { date: { less_than: to } },
          { practitioner: { equals: practitionerId } },
        ],
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } as any,
      limit: 1000,
    }),
  ])

  const bands = schedules.docs as ScheduleBand[]
  const timeOffRows = timeOff.docs as TimeOffRow[]
  const oneOffRows = oneOffs.docs as OneOffWindow[]

  for (let d = from; d < to; d = addDays(d, 1)) {
    map.set(d, materialiseDayWindows(d, bands, oneOffRows, timeOffRows))
  }
  return map
}

async function resolveOpenWindows(
  payload: Payload,
  from: string,
  to: string,
  practitionerId: PractitionerId | null,
  profile: ClinicProfile,
  limit: number,
): Promise<Map<string, WindowLike[]>> {
  if (profile.scheduleMode === 'grafikas') {
    return resolveGrafikasWindows(payload, from, to, practitionerId)
  }
  // windows mode (Šiauliai): today's exact availability-windows range query.
  const res = await payload.find({
    collection: 'availability-windows',
    where: { and: [{ date: { greater_than_equal: from } }, { date: { less_than: to } }] },
    limit,
  })
  return groupByDate(res.docs) as Map<string, WindowLike[]>
}

async function resolveOccupied(
  payload: Payload,
  from: string,
  to: string,
  practitionerId: PractitionerId | null,
  profile: ClinicProfile,
  limit: number,
): Promise<Map<string, [number, number][]>> {
  const perPractitioner =
    profile.scheduleMode === 'grafikas' && practitionerId != null
      ? [{ practitioner: { equals: practitionerId } }]
      : []
  const res = await payload.find({
    collection: 'bookings',
    where: {
      and: [
        { date: { greater_than_equal: from } },
        { date: { less_than: to } },
        { status: { in: ['pending', 'confirmed'] } },
        ...perPractitioner,
      ],
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any,
    limit,
  })
  const map = new Map<string, [number, number][]>()
  for (const b of res.docs) {
    const s = parseTimeToMinutes(b.timeSlot ?? '')
    const e = parseTimeToMinutes(b.endTime ?? '')
    if (s === null || e === null) continue
    const key = toDateString(b.date)
    const entry: [number, number] = [s, e]
    const arr = map.get(key)
    if (arr) arr.push(entry)
    else map.set(key, [entry])
  }
  return map
}

export async function getAvailability(
  payload: Payload,
  date: string,
  serviceSlug: string,
  // Profile-driven availability engine (map #14 / ticket #16). `windows`
  // (siauliai, the default) is byte-for-byte today's path; `grafikas` (vilnius)
  // materialises per practitioner. `practitionerId` applies only to grafikas.
  profile: ClinicProfile = resolveProfile(),
  practitionerId: PractitionerId | null = null,
  now: Date = new Date(),
  // The chosen service option, by label; null uses the service's own duration.
  optionLabel: string | null = null,
): Promise<AvailabilityResult> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(new Date(date).getTime())) {
    return { error: 'Invalid date format. Use YYYY-MM-DD.', status: 400 }
  }

  const [serviceResult, settings] = await Promise.all([
    payload.find({
      collection: 'services',
      where: { slug: { equals: serviceSlug }, active: { equals: true } },
      limit: 1,
    }),
    payload.findGlobal({ slug: 'clinic-settings' }),
  ])

  if (serviceResult.totalDocs === 0) {
    return { error: 'Service not found', status: 404 }
  }

  const service = serviceResult.docs[0]
  const option = findServiceOption(service, optionLabel)
  if (optionLabel && !option) return { error: 'Service option not found', status: 404 }
  const duration = option?.duration ?? service.duration
  const slotInterval = parseInt(settings.slotIntervalMinutes ?? '30', 10)

  // Bookable slots come only from open windows (resolved per mode). Query a
  // [day, day+1) UTC range rather than `equals`: the admin day-picker can store
  // a date at a non-midnight timestamp, which `equals` misses but the range
  // catches. For bookings this also guards against a missed row silently
  // allowing a double-book.
  const dayAfter = addDays(date, 1)
  const [windowsByDate, occupiedByDate] = await Promise.all([
    resolveOpenWindows(payload, date, dayAfter, practitionerId, profile, 200),
    resolveOccupied(payload, date, dayAfter, practitionerId, profile, 200),
  ])

  const windows = windowsByDate.get(date) ?? []
  const occupied = occupiedByDate.get(date) ?? []
  return { slots: computeDaySlots(date, now, windows, occupied, duration, slotInterval) }
}

/**
 * Which dates in `[from, from + days)` have at least one *free* slot for the
 * service — i.e. an open window with a slot that hasn't started yet and that no
 * booking has taken. Powers the
 * booking calendar (enable/accent only bookable days). Batches the whole range
 * into a bounded set of queries and computes per date in memory (two queries in
 * windows mode; ~four range queries in grafikas mode).
 */
export async function getAvailableDates(
  payload: Payload,
  from: string,
  days: number,
  serviceSlug: string,
  profile: ClinicProfile = resolveProfile(),
  practitionerId: PractitionerId | null = null,
  now: Date = new Date(),
  // The chosen service option, by label; null uses the service's own duration.
  optionLabel: string | null = null,
): Promise<AvailableDatesResult> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || isNaN(new Date(from).getTime())) {
    return { error: 'Invalid date format. Use YYYY-MM-DD.', status: 400 }
  }

  const [serviceResult, settings] = await Promise.all([
    payload.find({
      collection: 'services',
      where: { slug: { equals: serviceSlug }, active: { equals: true } },
      limit: 1,
    }),
    payload.findGlobal({ slug: 'clinic-settings' }),
  ])

  if (serviceResult.totalDocs === 0) {
    return { error: 'Service not found', status: 404 }
  }

  const service = serviceResult.docs[0]
  const option = findServiceOption(service, optionLabel)
  if (optionLabel && !option) return { error: 'Service option not found', status: 404 }
  const duration = option?.duration ?? service.duration
  const slotInterval = parseInt(settings.slotIntervalMinutes ?? '30', 10)
  const to = addDays(from, days)

  const [windowsByDate, occupiedByDate] = await Promise.all([
    resolveOpenWindows(payload, from, to, practitionerId, profile, 1000),
    resolveOccupied(payload, from, to, practitionerId, profile, 1000),
  ])

  const dates: string[] = []
  for (const [date, windows] of windowsByDate) {
    const occupied = occupiedByDate.get(date) ?? []
    if (computeDaySlots(date, now, windows, occupied, duration, slotInterval).some((s) => s.available)) {
      dates.push(date)
    }
  }
  dates.sort()
  return { dates }
}
