import { describe, it, expect } from 'vitest'
import {
  buildGrafikasSchedule,
  type RawGrafikasPractitioner,
  type RawGrafikasScheduleRow,
  type RawGrafikasTimeOffRow,
  type RawGrafikasOneOffRow,
  type RawGrafikasBooking,
} from './schedule'

/**
 * Grafikas-mode (Vilnius) dashboard schedule is assembled by a PURE expansion
 * layer — `buildGrafikasSchedule` turns the fetched rows (practitioners,
 * recurring schedule bands, one-off openings, punch-outs, bookings) into the
 * additive per-practitioner-per-day shape the dashboard renders. It has no
 * Payload dependency (the in-process config is always the default `siauliai`
 * profile), so the Vilnius model is verified here rather than through an
 * integration path.
 *
 * It reuses `weekdayOf` (the shared expansion primitive) but NOT the net
 * slot-resolver `materialiseDayWindows`: bands, one-off windows and punch-outs
 * survive SEPARATELY to the render layer — a punch-out is never subtracted into
 * a net band, so the grid can tint it explicitly.
 *
 * Dates are real December-2026 civil dates: Mon 2026-12-07, Tue 2026-12-08.
 */

const MON = '2026-12-07'
const TUE = '2026-12-08'

const PRACTITIONERS: RawGrafikasPractitioner[] = [
  { id: 1, name: 'Aistė' },
  { id: 2, name: 'Birutė' },
]

function run(
  overrides: {
    schedules?: RawGrafikasScheduleRow[]
    timeOff?: RawGrafikasTimeOffRow[]
    oneOffs?: RawGrafikasOneOffRow[]
    bookings?: RawGrafikasBooking[]
    from?: string
    days?: number
    practitioners?: RawGrafikasPractitioner[]
  } = {},
) {
  return buildGrafikasSchedule(
    overrides.from ?? MON,
    overrides.days ?? 2,
    overrides.practitioners ?? PRACTITIONERS,
    overrides.schedules ?? [],
    overrides.timeOff ?? [],
    overrides.oneOffs ?? [],
    overrides.bookings ?? [],
  )
}

function booking(
  over: Partial<RawGrafikasBooking> & { practitioner: RawGrafikasBooking['practitioner'] },
): RawGrafikasBooking {
  return {
    id: 100,
    date: MON,
    patientName: 'Ponas Testas',
    serviceName: 'Medicininis pedikiūras',
    timeSlot: '09:00',
    endTime: '09:30',
    status: 'confirmed',
    ...over,
  }
}

describe('buildGrafikasSchedule — shape', () => {
  it('returns the grafikas mode discriminator and the practitioner list', () => {
    const result = run()
    expect(result.mode).toBe('grafikas')
    expect(result.practitioners).toEqual([
      { id: 1, name: 'Aistė' },
      { id: 2, name: 'Birutė' },
    ])
  })

  it('emits one day per requested day, each with an entry per practitioner', () => {
    const result = run({ days: 2 })
    expect(result.days.map((d) => d.date)).toEqual([MON, TUE])
    for (const day of result.days) {
      expect(day.perPractitioner.map((pp) => pp.practitionerId)).toEqual([1, 2])
    }
  })

  it('an idle day (no band, booking or punch-out) yields empty arrays', () => {
    const day = run().days[0]
    const pp = day.perPractitioner[0]
    expect(pp).toEqual({ practitionerId: 1, bands: [], punchOuts: [], bookings: [] })
  })
})

describe('buildGrafikasSchedule — bands', () => {
  it('expands a recurring band onto every weekday it covers', () => {
    const schedules: RawGrafikasScheduleRow[] = [
      { practitioner: 1, days: ['monday', 'tuesday'], startTime: '09:00', endTime: '17:00' },
    ]
    const result = run({ schedules })
    expect(result.days[0].perPractitioner[0].bands).toEqual([
      { startTime: '09:00', endTime: '17:00', note: null },
    ])
    expect(result.days[1].perPractitioner[0].bands).toEqual([
      { startTime: '09:00', endTime: '17:00', note: null },
    ])
  })

  it('omits a band on a weekday it does not cover', () => {
    const schedules: RawGrafikasScheduleRow[] = [
      { practitioner: 1, days: ['monday'], startTime: '09:00', endTime: '17:00' },
    ]
    const result = run({ schedules })
    expect(result.days[0].perPractitioner[0].bands).toHaveLength(1) // MON
    expect(result.days[1].perPractitioner[0].bands).toHaveLength(0) // TUE
  })

  it('keeps a split shift as two separate bands (lunch is the gap), sorted', () => {
    const schedules: RawGrafikasScheduleRow[] = [
      { practitioner: 1, days: ['monday'], startTime: '13:00', endTime: '17:00' },
      { practitioner: 1, days: ['monday'], startTime: '09:00', endTime: '12:00' },
    ]
    const bands = run({ schedules }).days[0].perPractitioner[0].bands
    expect(bands).toEqual([
      { startTime: '09:00', endTime: '12:00', note: null },
      { startTime: '13:00', endTime: '17:00', note: null },
    ])
  })

  it('skips a band with an unparseable or inverted time', () => {
    const schedules: RawGrafikasScheduleRow[] = [
      { practitioner: 1, days: ['monday'], startTime: 'rytas', endTime: '17:00' },
      { practitioner: 1, days: ['monday'], startTime: '15:00', endTime: '14:00' },
    ]
    expect(run({ schedules }).days[0].perPractitioner[0].bands).toEqual([])
  })

  it('folds a one-off opening into the band list (unioned, note preserved)', () => {
    const schedules: RawGrafikasScheduleRow[] = [
      { practitioner: 1, days: ['monday'], startTime: '09:00', endTime: '12:00' },
    ]
    const oneOffs: RawGrafikasOneOffRow[] = [
      { practitioner: 1, date: MON, startTime: '18:00', endTime: '20:00', note: 'Vakarinė' },
    ]
    expect(run({ schedules, oneOffs }).days[0].perPractitioner[0].bands).toEqual([
      { startTime: '09:00', endTime: '12:00', note: null },
      { startTime: '18:00', endTime: '20:00', note: 'Vakarinė' },
    ])
  })

  it('ignores a one-off whose date is not this day', () => {
    const oneOffs: RawGrafikasOneOffRow[] = [
      { practitioner: 1, date: TUE, startTime: '10:00', endTime: '11:00' },
    ]
    expect(run({ oneOffs }).days[0].perPractitioner[0].bands).toEqual([])
  })
})

describe('buildGrafikasSchedule — punch-outs kept separate (never subtracted)', () => {
  it('a whole-day punch-out is recorded with null times AND the band survives', () => {
    const schedules: RawGrafikasScheduleRow[] = [
      { practitioner: 1, days: ['monday'], startTime: '09:00', endTime: '17:00' },
    ]
    const timeOff: RawGrafikasTimeOffRow[] = [{ practitioner: 1, startDate: MON, endDate: MON, note: 'Atostogos' }]
    const pp = run({ schedules, timeOff }).days[0].perPractitioner[0]
    // The band is NOT subtracted away — render layer tints the punch-out over it.
    expect(pp.bands).toEqual([{ startTime: '09:00', endTime: '17:00', note: null }])
    expect(pp.punchOuts).toEqual([{ startTime: null, endTime: null, note: 'Atostogos' }])
  })

  it('a whole-day punch-out spans every day in a multi-day range', () => {
    const timeOff: RawGrafikasTimeOffRow[] = [{ practitioner: 1, startDate: MON, endDate: TUE }]
    const result = run({ timeOff })
    expect(result.days[0].perPractitioner[0].punchOuts).toHaveLength(1)
    expect(result.days[1].perPractitioner[0].punchOuts).toHaveLength(1)
  })

  it('a timed cut is recorded with its range (not split into bands)', () => {
    const timeOff: RawGrafikasTimeOffRow[] = [
      { practitioner: 1, startDate: MON, endDate: MON, startTime: '12:00', endTime: '13:00', note: 'Pietūs' },
    ]
    expect(run({ timeOff }).days[0].perPractitioner[0].punchOuts).toEqual([
      { startTime: '12:00', endTime: '13:00', note: 'Pietūs' },
    ])
  })

  it('defaults endDate to startDate when endDate is absent', () => {
    const timeOff: RawGrafikasTimeOffRow[] = [{ practitioner: 1, startDate: MON }]
    expect(run({ timeOff }).days[0].perPractitioner[0].punchOuts).toHaveLength(1) // MON
    expect(run({ timeOff }).days[1].perPractitioner[0].punchOuts).toHaveLength(0) // TUE
  })
})

describe('buildGrafikasSchedule — bookings (per practitioner, per day)', () => {
  it('buckets a booking to its practitioner and day, splitting confirmed vs pending', () => {
    const bookings: RawGrafikasBooking[] = [
      booking({ id: 1, practitioner: 1, date: MON, timeSlot: '09:00', status: 'confirmed' }),
      booking({ id: 2, practitioner: 1, date: MON, timeSlot: '11:00', status: 'pending' }),
    ]
    const pp = run({ bookings }).days[0].perPractitioner[0]
    expect(pp.bookings.map((b) => [b.id, b.timeSlot, b.status])).toEqual([
      [1, '09:00', 'confirmed'],
      [2, '11:00', 'pending'],
    ])
  })

  it('does not leak a booking onto another practitioner or another day', () => {
    const bookings: RawGrafikasBooking[] = [
      booking({ id: 1, practitioner: 2, date: MON }),
      booking({ id: 2, practitioner: 1, date: TUE }),
    ]
    const result = run({ bookings })
    expect(result.days[0].perPractitioner[0].bookings).toHaveLength(0) // MON, Aistė
    expect(result.days[0].perPractitioner[1].bookings).toHaveLength(1) // MON, Birutė
    expect(result.days[1].perPractitioner[0].bookings).toHaveLength(1) // TUE, Aistė
  })

  it('normalises a practitioner relationship given as a populated object', () => {
    const bookings: RawGrafikasBooking[] = [booking({ id: 7, practitioner: { id: 1 }, date: MON })]
    expect(run({ bookings }).days[0].perPractitioner[0].bookings[0].id).toBe(7)
  })

  it('drops a booking whose practitioner is null (defensive — Šiauliai-shaped row)', () => {
    const bookings: RawGrafikasBooking[] = [booking({ id: 9, practitioner: null, date: MON })]
    const result = run({ bookings })
    for (const pp of result.days[0].perPractitioner) {
      expect(pp.bookings).toHaveLength(0)
    }
  })
})
