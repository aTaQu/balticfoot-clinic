import type { Payload } from 'payload'
import type { Booking, Service, AvailabilityWindow } from '../../payload-types'
import { resolveProfile, type ClinicProfile } from './profile'
import { weekdayOf } from './availability'
import { parseTimeToMinutes } from './time'
import { relationshipId, type RelationshipValue } from './practitioners'
import { withOptionLabel } from './serviceOptions'

export interface ScheduledBooking {
  id: number
  patientName: string
  serviceName: string
  timeSlot: string
  endTime: string | null
  status: 'pending' | 'confirmed'
}

export interface ScheduledWindow {
  id: number
  startTime: string
  endTime: string
  note: string | null
}

export interface ScheduleDay {
  date: string
  bookings: ScheduledBooking[]
  windows: ScheduledWindow[]
}

/**
 * Windows-mode (Šiauliai) schedule — today's shape, byte-for-byte. Deliberately
 * carries NO `mode` discriminator so the live clinic's dashboard response is
 * unchanged; the client treats the absence of `mode` as windows mode.
 */
export interface ScheduleResult {
  days: ScheduleDay[]
}

// ───────────────────────────────────────────────────────────────────────────
// Grafikas-mode (Vilnius) schedule — additive per-practitioner-per-day shape
// (map #14 / ticket #23). Discriminated from the windows result by `mode`.
// ───────────────────────────────────────────────────────────────────────────

export interface SchedulePractitioner {
  id: number | string
  name: string
}

/** An open working band for a day: a recurring Darbo grafikas band OR a one-off
 *  Darbo laikai opening. Both are "open time"; punch-outs are kept separate so
 *  the render layer can tint them explicitly (never collapsed to net slots). */
export interface ScheduleBandBlock {
  startTime: string
  endTime: string
  note: string | null
}

/** A Nedarbo laikas punch-out. Whole-day block ⇒ both times null. */
export interface SchedulePunchOut {
  startTime: string | null
  endTime: string | null
  note: string | null
}

export interface GrafikasPerPractitioner {
  practitionerId: number | string
  bands: ScheduleBandBlock[]
  punchOuts: SchedulePunchOut[]
  bookings: ScheduledBooking[]
}

export interface GrafikasDay {
  date: string
  perPractitioner: GrafikasPerPractitioner[]
}

export interface GrafikasScheduleResult {
  mode: 'grafikas'
  practitioners: SchedulePractitioner[]
  days: GrafikasDay[]
}

/** The dashboard response: windows mode (no `mode` key) or grafikas mode. */
export type ScheduleResponse = ScheduleResult | GrafikasScheduleResult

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

/**
 * The admin dashboard schedule. Branches on `profile.scheduleMode`:
 *
 * - `windows` (Šiauliai, the default): today's EXACT two-query path and
 *   `ScheduleResult` shape (`{ days }`) — byte-for-byte unchanged.
 * - `grafikas` (Vilnius): a bounded set of range queries, expanded
 *   per-practitioner-per-day in memory, returning the additive
 *   `GrafikasScheduleResult` shape with a `mode` discriminator.
 *
 * Both modes fetch the whole `[from, from + days)` horizon once; the client
 * slices in memory for its views, so this needs no practitioner query param.
 *
 * Overloads: called without a profile (the default — Šiauliai) it is statically
 * the windows `ScheduleResult`; called with a profile it is the mode union.
 */
export function getSchedule(payload: Payload, from: string, days: number): Promise<ScheduleResult>
export function getSchedule(
  payload: Payload,
  from: string,
  days: number,
  profile: ClinicProfile,
): Promise<ScheduleResponse>
export async function getSchedule(
  payload: Payload,
  from: string,
  days: number,
  profile: ClinicProfile = resolveProfile(),
): Promise<ScheduleResponse> {
  if (profile.scheduleMode === 'grafikas') {
    return getGrafikasSchedule(payload, from, days)
  }
  return getWindowsSchedule(payload, from, days)
}

/**
 * Windows mode (Šiauliai) — today's path, untouched. Confirmed + pending
 * bookings and open Darbo laikai windows over the range, bucketed by day.
 */
async function getWindowsSchedule(
  payload: Payload,
  from: string,
  days: number,
): Promise<ScheduleResult> {
  const to = addDays(from, days)

  // Confirmed bookings + open windows (Darbo laikai) run in parallel — no data
  // dependency between them.
  const [bookingsResult, windowsResult] = await Promise.all([
    payload.find({
      collection: 'bookings',
      where: {
        and: [
          { date: { greater_than_equal: from } },
          { date: { less_than: to } },
          // Pending Rezervacijos block slots identically to confirmed ones, so the
          // planning schedule surfaces both (pending rendered amber downstream).
          { status: { in: ['pending', 'confirmed'] } },
        ],
      },
      limit: 1000,
      depth: 1,
    }),
    payload.find({
      collection: 'availability-windows',
      where: {
        and: [
          { date: { greater_than_equal: from } },
          { date: { less_than: to } },
        ],
      },
      limit: 1000,
      depth: 0,
    }),
  ])

  // Build a map keyed by date string for O(1) lookup
  const dayMap = new Map<string, ScheduleDay>()
  for (let i = 0; i < days; i++) {
    const d = addDays(from, i)
    dayMap.set(d, { date: d, bookings: [], windows: [] })
  }

  for (const b of bookingsResult.docs as Booking[]) {
    const dateKey = toDateString(b.date)
    const day = dayMap.get(dateKey)
    if (!day) continue
    const serviceName =
      b.service && typeof b.service === 'object'
        ? withOptionLabel((b.service as Service).name, b.serviceOption)
        : ''
    day.bookings.push({
      id: b.id as number,
      patientName: b.patientName,
      serviceName,
      timeSlot: b.timeSlot,
      endTime: b.endTime ?? null,
      status: b.status as 'pending' | 'confirmed',
    })
  }

  for (const w of windowsResult.docs as AvailabilityWindow[]) {
    const dateKey = toDateString(w.date)
    const day = dayMap.get(dateKey)
    if (!day) continue
    day.windows.push({
      id: w.id as number,
      startTime: w.startTime,
      endTime: w.endTime,
      note: w.note ?? null,
    })
  }

  // Sort bookings and windows by time within each day
  for (const day of dayMap.values()) {
    day.bookings.sort((a, b) => a.timeSlot.localeCompare(b.timeSlot))
    day.windows.sort((a, b) => a.startTime.localeCompare(b.startTime))
  }

  return { days: Array.from(dayMap.values()) }
}

// ───────────────────────────────────────────────────────────────────────────
// Grafikas mode (Vilnius) — ~5 bounded range queries + in-memory expansion.
// ───────────────────────────────────────────────────────────────────────────

/** Raw rows the pure builder consumes, decoupled from Payload's types (the
 *  Vilnius-only collections are absent from the siauliai-built CollectionSlug). */
export interface RawGrafikasPractitioner {
  id: number | string
  name: string
}
export interface RawGrafikasScheduleRow {
  practitioner: RelationshipValue
  days?: (string | null)[] | null
  startTime?: string | null
  endTime?: string | null
  note?: string | null
}
export interface RawGrafikasTimeOffRow {
  practitioner: RelationshipValue
  startDate: string | Date
  endDate?: string | Date | null
  startTime?: string | null
  endTime?: string | null
  note?: string | null
}
export interface RawGrafikasOneOffRow {
  practitioner: RelationshipValue
  date: string | Date
  startTime?: string | null
  endTime?: string | null
  note?: string | null
}
export interface RawGrafikasBooking {
  id: number
  practitioner: RelationshipValue
  date: string | Date
  patientName: string
  serviceName: string
  timeSlot: string
  endTime: string | null
  status: 'pending' | 'confirmed'
}

function sameId(a: number | string | null, b: number | string): boolean {
  return a !== null && String(a) === String(b)
}

/**
 * Pure per-practitioner-per-day expansion (no Payload dependency, so the whole
 * grafikas model is unit-testable without booting a DB — the in-process config
 * is always the default `siauliai` profile).
 *
 * For each day in `[from, from + days)` and each active practitioner, it keeps
 * the raw working bands (recurring `practitioner-schedules` bands matching the
 * weekday, unioned with one-off `availability-windows` openings on that date),
 * the punch-outs covering that date, and that practitioner's bookings — all
 * SEPARATE (reusing `weekdayOf`, the shared expansion primitive, NOT the net
 * slot-resolver `materialiseDayWindows`), so the render layer can tint
 * punch-outs explicitly rather than seeing a net open band.
 */
export function buildGrafikasSchedule(
  from: string,
  days: number,
  practitioners: RawGrafikasPractitioner[],
  schedules: RawGrafikasScheduleRow[],
  timeOff: RawGrafikasTimeOffRow[],
  oneOffs: RawGrafikasOneOffRow[],
  bookings: RawGrafikasBooking[],
): GrafikasScheduleResult {
  const practitionerList: SchedulePractitioner[] = practitioners.map((p) => ({
    id: p.id,
    name: p.name,
  }))

  const dayList: GrafikasDay[] = []
  for (let i = 0; i < days; i++) {
    const date = addDays(from, i)
    const weekday = weekdayOf(date)

    const perPractitioner: GrafikasPerPractitioner[] = practitioners.map((p) => {
      const pid = p.id

      // Working bands = recurring schedule bands for this weekday ∪ one-off
      // openings on this date. Kept raw (notes preserved); overlaps are left as
      // separate blocks since the grid renders each as an open region.
      const bands: ScheduleBandBlock[] = []
      for (const s of schedules) {
        if (!sameId(relationshipId(s.practitioner), pid)) continue
        if (!s.days || !s.days.includes(weekday)) continue
        const st = parseTimeToMinutes(s.startTime ?? '')
        const en = parseTimeToMinutes(s.endTime ?? '')
        if (st === null || en === null || en <= st) continue
        bands.push({ startTime: s.startTime as string, endTime: s.endTime as string, note: s.note ?? null })
      }
      for (const o of oneOffs) {
        if (!sameId(relationshipId(o.practitioner), pid)) continue
        if (toDateString(o.date) !== date) continue
        const st = parseTimeToMinutes(o.startTime ?? '')
        const en = parseTimeToMinutes(o.endTime ?? '')
        if (st === null || en === null || en <= st) continue
        bands.push({ startTime: o.startTime as string, endTime: o.endTime as string, note: o.note ?? null })
      }
      bands.sort((a, b) => a.startTime.localeCompare(b.startTime))

      // Punch-outs covering this date — whole-day (times empty/invalid) or a
      // timed cut. Kept separate so the grid can shade and label them.
      const punchOuts: SchedulePunchOut[] = []
      for (const t of timeOff) {
        if (!sameId(relationshipId(t.practitioner), pid)) continue
        const startD = toDateString(t.startDate)
        const endD = t.endDate != null ? toDateString(t.endDate) : startD
        if (date < startD || date > endD) continue
        const ts = parseTimeToMinutes(t.startTime ?? '')
        const te = parseTimeToMinutes(t.endTime ?? '')
        if (ts === null || te === null || te <= ts) {
          punchOuts.push({ startTime: null, endTime: null, note: t.note ?? null })
        } else {
          punchOuts.push({ startTime: t.startTime as string, endTime: t.endTime as string, note: t.note ?? null })
        }
      }
      punchOuts.sort((a, b) => (a.startTime ?? '').localeCompare(b.startTime ?? ''))

      // That practitioner's bookings on this date (own chair → own occupancy).
      const dayBookings: ScheduledBooking[] = []
      for (const b of bookings) {
        if (!sameId(relationshipId(b.practitioner), pid)) continue
        if (toDateString(b.date) !== date) continue
        dayBookings.push({
          id: b.id,
          patientName: b.patientName,
          serviceName: b.serviceName,
          timeSlot: b.timeSlot,
          endTime: b.endTime,
          status: b.status,
        })
      }
      dayBookings.sort((a, b) => a.timeSlot.localeCompare(b.timeSlot))

      return { practitionerId: pid, bands, punchOuts, bookings: dayBookings }
    })

    dayList.push({ date, perPractitioner })
  }

  return { mode: 'grafikas', practitioners: practitionerList, days: dayList }
}

async function getGrafikasSchedule(
  payload: Payload,
  from: string,
  days: number,
): Promise<GrafikasScheduleResult> {
  const to = addDays(from, days)

  // ~5 bounded range queries. The schedule/time-off/practitioner collections
  // are Vilnius-only, so the siauliai-built types omit them — cast the slugs.
  const [practitionersRes, schedulesRes, timeOffRes, oneOffsRes, bookingsRes] = await Promise.all([
    payload.find({
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      collection: 'practitioners' as any,
      where: { active: { equals: true } },
      sort: 'order',
      limit: 100,
      depth: 0,
    }),
    payload.find({
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      collection: 'practitioner-schedules' as any,
      limit: 500,
      depth: 0,
    }),
    payload.find({
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      collection: 'practitioner-time-off' as any,
      where: {
        and: [{ startDate: { less_than: to } }, { endDate: { greater_than_equal: from } }],
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } as any,
      limit: 500,
      depth: 0,
    }),
    payload.find({
      collection: 'availability-windows',
      where: {
        and: [{ date: { greater_than_equal: from } }, { date: { less_than: to } }],
      },
      limit: 1000,
      depth: 0,
    }),
    payload.find({
      collection: 'bookings',
      where: {
        and: [
          { date: { greater_than_equal: from } },
          { date: { less_than: to } },
          { status: { in: ['pending', 'confirmed'] } },
        ],
      },
      limit: 1000,
      depth: 1,
    }),
  ])

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const practitioners: RawGrafikasPractitioner[] = (practitionersRes.docs as any[]).map((p) => ({
    id: p.id,
    name: p.name,
  }))
  const schedules = schedulesRes.docs as unknown as RawGrafikasScheduleRow[]
  const timeOff = timeOffRes.docs as unknown as RawGrafikasTimeOffRow[]
  const oneOffs = oneOffsRes.docs as unknown as RawGrafikasOneOffRow[]

  const bookings: RawGrafikasBooking[] = (bookingsRes.docs as Booking[]).map((b) => {
    const serviceName =
      b.service && typeof b.service === 'object' ? withOptionLabel((b.service as Service).name, b.serviceOption) : ''
    return {
      id: b.id as number,
      // `practitioner` exists on Bookings only under multiPractitioner; absent
      // rows normalise to null and are dropped by the builder.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      practitioner: (b as any).practitioner as RelationshipValue,
      date: b.date,
      patientName: b.patientName,
      serviceName,
      timeSlot: b.timeSlot,
      endTime: b.endTime ?? null,
      status: b.status as 'pending' | 'confirmed',
    }
  })

  return buildGrafikasSchedule(from, days, practitioners, schedules, timeOff, oneOffs, bookings)
}
