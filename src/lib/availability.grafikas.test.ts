import { describe, it, expect } from 'vitest'
import type { Payload } from 'payload'
import {
  getAvailability,
  getAvailableDates,
  weekdayOf,
  materialiseDayWindows,
  type ScheduleBand,
  type OneOffWindow,
  type TimeOffRow,
} from './availability'
import { profiles } from './profile'

/**
 * Grafikas-mode (Vilnius) availability is computed by a PURE materialisation
 * layer — `materialiseDayWindows` turns a practitioner's recurring schedule
 * bands, one-off openings and punch-outs into the day's open windows, which are
 * then fed to the SAME `computeDaySlots` the Šiauliai windows path uses
 * (proven by `availability.test.ts`). These unit tests exercise the materialiser
 * directly: it has no Payload dependency, and the booted config in-process is
 * always the default `siauliai` profile (a second config under a different env
 * cannot boot in the same process), so the Vilnius model is verified here
 * rather than through an integration path.
 *
 * Weekdays below are real December-2026 dates: Mon 2026-12-07, Tue 2026-12-08,
 * Wed 2026-12-09, Sat 2026-12-12, Sun 2026-12-13.
 */

const MON = '2026-12-07'
const TUE = '2026-12-08'
const SAT = '2026-12-12'
const SUN = '2026-12-13'

function band(days: string[], startTime: string, endTime: string): ScheduleBand {
  return { days, startTime, endTime }
}

describe('weekdayOf (Europe/Vilnius, TZ-stable)', () => {
  it('maps civil dates to the right weekday', () => {
    expect(weekdayOf(MON)).toBe('monday')
    expect(weekdayOf(TUE)).toBe('tuesday')
    expect(weekdayOf('2026-12-09')).toBe('wednesday')
    expect(weekdayOf(SAT)).toBe('saturday')
    expect(weekdayOf(SUN)).toBe('sunday')
  })
})

describe('materialiseDayWindows — schedule bands', () => {
  it('emits a window for a band whose days include the weekday', () => {
    const bands = [band(['monday', 'tuesday', 'wednesday', 'thursday', 'friday'], '09:00', '17:00')]
    expect(materialiseDayWindows(MON, bands, [], [])).toEqual([
      { startTime: '09:00', endTime: '17:00' },
    ])
  })

  it('emits nothing for a band whose days exclude the weekday', () => {
    const bands = [band(['monday', 'tuesday', 'wednesday', 'thursday', 'friday'], '09:00', '17:00')]
    expect(materialiseDayWindows(SAT, bands, [], [])).toEqual([])
  })

  it('keeps a split shift as two windows — lunch is the gap', () => {
    const bands = [band(['monday'], '09:00', '12:00'), band(['monday'], '13:00', '17:00')]
    expect(materialiseDayWindows(MON, bands, [], [])).toEqual([
      { startTime: '09:00', endTime: '12:00' },
      { startTime: '13:00', endTime: '17:00' },
    ])
  })

  it('merges overlapping/adjacent bands into one window', () => {
    const bands = [band(['monday'], '09:00', '12:00'), band(['monday'], '11:00', '15:00')]
    expect(materialiseDayWindows(MON, bands, [], [])).toEqual([
      { startTime: '09:00', endTime: '15:00' },
    ])
  })

  it('skips a band with an unparseable or inverted time', () => {
    const bands: ScheduleBand[] = [
      { days: ['monday'], startTime: 'rytas', endTime: '17:00' },
      { days: ['monday'], startTime: '15:00', endTime: '14:00' },
    ]
    expect(materialiseDayWindows(MON, bands, [], [])).toEqual([])
  })
})

describe('materialiseDayWindows — one-off openings (Darbo laikai)', () => {
  it('adds a one-off opening on its date, unioned with the schedule', () => {
    const bands = [band(['monday'], '09:00', '12:00')]
    const oneOffs: OneOffWindow[] = [{ date: MON, startTime: '18:00', endTime: '20:00' }]
    expect(materialiseDayWindows(MON, bands, oneOffs, [])).toEqual([
      { startTime: '09:00', endTime: '12:00' },
      { startTime: '18:00', endTime: '20:00' },
    ])
  })

  it('ignores a one-off whose date is not this day', () => {
    const oneOffs: OneOffWindow[] = [{ date: TUE, startTime: '10:00', endTime: '11:00' }]
    expect(materialiseDayWindows(MON, [], oneOffs, [])).toEqual([])
  })

  it('opens a day that has no schedule band via a one-off alone', () => {
    const oneOffs: OneOffWindow[] = [{ date: SUN, startTime: '10:00', endTime: '14:00' }]
    expect(materialiseDayWindows(SUN, [], oneOffs, [])).toEqual([
      { startTime: '10:00', endTime: '14:00' },
    ])
  })

  it('normalises a one-off date stored at a non-midnight timestamp', () => {
    const oneOffs: OneOffWindow[] = [{ date: `${MON}T12:00:00.000Z`, startTime: '18:00', endTime: '19:00' }]
    expect(materialiseDayWindows(MON, [], oneOffs, [])).toEqual([
      { startTime: '18:00', endTime: '19:00' },
    ])
  })
})

describe('materialiseDayWindows — time off (Nedarbo laikas) always wins', () => {
  it('a whole-day block clears the day, even over a one-off opening', () => {
    const bands = [band(['monday'], '09:00', '17:00')]
    const oneOffs: OneOffWindow[] = [{ date: MON, startTime: '18:00', endTime: '20:00' }]
    const timeOff: TimeOffRow[] = [{ startDate: MON, endDate: MON }] // no times ⇒ whole day
    expect(materialiseDayWindows(MON, bands, oneOffs, timeOff)).toEqual([])
  })

  it('a whole-day block spans every day in a multi-day range', () => {
    const bands = [band(['monday', 'tuesday'], '09:00', '17:00')]
    const timeOff: TimeOffRow[] = [{ startDate: MON, endDate: TUE }]
    expect(materialiseDayWindows(MON, bands, [], timeOff)).toEqual([])
    expect(materialiseDayWindows(TUE, bands, [], timeOff)).toEqual([])
  })

  it('a timed cut removes only its slice, splitting the band around it', () => {
    const bands = [band(['monday'], '09:00', '17:00')]
    const timeOff: TimeOffRow[] = [{ startDate: MON, endDate: MON, startTime: '12:00', endTime: '13:00' }]
    expect(materialiseDayWindows(MON, bands, [], timeOff)).toEqual([
      { startTime: '09:00', endTime: '12:00' },
      { startTime: '13:00', endTime: '17:00' },
    ])
  })

  it('a timed cut at the edge trims rather than splits', () => {
    const bands = [band(['monday'], '09:00', '17:00')]
    const timeOff: TimeOffRow[] = [{ startDate: MON, endDate: MON, startTime: '09:00', endTime: '11:00' }]
    expect(materialiseDayWindows(MON, bands, [], timeOff)).toEqual([
      { startTime: '11:00', endTime: '17:00' },
    ])
  })

  it('ignores a punch-out on a different day', () => {
    const bands = [band(['monday'], '09:00', '17:00')]
    const timeOff: TimeOffRow[] = [{ startDate: TUE, endDate: TUE }]
    expect(materialiseDayWindows(MON, bands, [], timeOff)).toEqual([
      { startTime: '09:00', endTime: '17:00' },
    ])
  })

  it('defaults endDate to startDate when endDate is absent', () => {
    const bands = [band(['monday'], '09:00', '17:00')]
    const timeOff: TimeOffRow[] = [{ startDate: MON }] // whole day, single day
    expect(materialiseDayWindows(MON, bands, [], timeOff)).toEqual([])
    expect(materialiseDayWindows(TUE, [band(['tuesday'], '09:00', '17:00')], [], timeOff)).toEqual([
      { startTime: '09:00', endTime: '17:00' },
    ])
  })
})

// The Vilnius read path end to end, over a stubbed Payload (the real one boots
// siauliai only): started slots must be left out in grafikas mode too.
describe('getAvailability / getAvailableDates in grafikas mode: times already passed', () => {
  const docs: Record<string, unknown[]> = {
    services: [{ slug: 'svc', duration: 60 }],
    'practitioner-schedules': [band(['monday', 'tuesday'], '08:00', '12:00')],
  }
  const payload = {
    find: async ({ collection }: { collection: string }) => {
      const found = docs[collection] ?? []
      return { docs: found, totalDocs: found.length }
    },
    findGlobal: async () => ({ slotIntervalMinutes: '60' }),
  } as unknown as Payload

  const run = async (now: Date) => {
    const slots = await getAvailability(payload, MON, 'svc', profiles.vilnius, 1, now)
    const dates = await getAvailableDates(payload, MON, 2, 'svc', profiles.vilnius, 1, now)
    if ('error' in slots || 'error' in dates) throw new Error('unexpected error result')
    return { slots: slots.slots.map((s) => s.time), dates: dates.dates }
  }

  it('offers only later times today', async () => {
    // 07:15 UTC = 09:15 in Vilnius
    expect(await run(new Date(`${MON}T07:15:00Z`))).toEqual({ slots: ['10:00', '11:00'], dates: [MON, TUE] })
  })

  it('drops today once its last slot has started', async () => {
    expect(await run(new Date(`${MON}T09:00:00Z`))).toEqual({ slots: [], dates: [TUE] })
  })
})
