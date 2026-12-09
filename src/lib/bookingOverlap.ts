/**
 * Booking overlap detection (map #14 / ticket #18 / T7).
 *
 * Pure helper behind the manual-booking create form's advisory banner. The
 * banner flags ONLY a genuine double-book — the chosen time overlapping an
 * existing booking for the same practitioner (one chair, one patient at a
 * time). It is deliberately SILENT on "outside schedule / inside time off":
 * booking outside availability is the intended normal use of manual booking,
 * and the advisory never blocks Save. Availability is not consulted here.
 */

/** Minutes since midnight for an "HH:MM" clock string, or null if unparseable. */
export function timeToMinutes(hhmm: string | null | undefined): number | null {
  if (!hhmm) return null
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim())
  if (!m) return null
  const h = Number(m[1])
  const min = Number(m[2])
  if (h > 23 || min > 59) return null
  return h * 60 + min
}

/** Half-open interval overlap: [aStart, aEnd) ∩ [bStart, bEnd) ≠ ∅. */
export function intervalsOverlap(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number,
): boolean {
  return aStart < bEnd && bStart < aEnd
}

export interface ExistingBooking {
  timeSlot: string | null | undefined
  endTime: string | null | undefined
}

/**
 * Does `candidate` ([start, end)) collide with any existing booking?
 *
 * Existing bookings missing a parseable start/end are skipped (a booking
 * without a computed endTime cannot be reasoned about). Adjacency
 * (end === next start) is NOT an overlap.
 */
export function hasBookingOverlap(
  candidate: { start: string; end: string },
  existing: ExistingBooking[],
): boolean {
  const aStart = timeToMinutes(candidate.start)
  const aEnd = timeToMinutes(candidate.end)
  if (aStart == null || aEnd == null) return false

  return existing.some((b) => {
    const bStart = timeToMinutes(b.timeSlot)
    const bEnd = timeToMinutes(b.endTime)
    if (bStart == null || bEnd == null) return false
    return intervalsOverlap(aStart, aEnd, bStart, bEnd)
  })
}

/** Compute an "HH:MM" end from a start and a duration in minutes. */
export function addMinutes(start: string, durationMinutes: number): string | null {
  const startMin = timeToMinutes(start)
  if (startMin == null) return null
  const total = startMin + durationMinutes
  const h = Math.floor(total / 60) % 24
  const m = total % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}
