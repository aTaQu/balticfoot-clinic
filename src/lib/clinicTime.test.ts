import { describe, it, expect } from 'vitest'
import { clinicNow, isUpcoming } from './clinicTime'

describe('clinicNow (Europe/Vilnius)', () => {
  it('reads winter time as UTC+2 and summer time as UTC+3', () => {
    expect(clinicNow(new Date('2026-12-22T10:21:00Z'))).toEqual({ date: '2026-12-22', minutes: 12 * 60 + 21 })
    expect(clinicNow(new Date('2026-07-01T10:21:00Z'))).toEqual({ date: '2026-07-01', minutes: 13 * 60 + 21 })
  })

  it('is already tomorrow late in the UTC evening, at minute 0 rather than 24:00', () => {
    expect(clinicNow(new Date('2026-12-31T22:00:00Z'))).toEqual({ date: '2027-01-01', minutes: 0 })
  })
})

describe('isUpcoming', () => {
  const now = new Date('2026-12-22T12:00:00Z') // 14:00 in Vilnius

  it.each([
    ['2026-12-21', '18:00', false], // yesterday
    ['2026-12-22', '08:00', false], // earlier today
    ['2026-12-22', '14:00', false], // starting right now
    ['2026-12-22', '14:15', true], // later today
    ['2026-12-23', '08:00', true], // tomorrow, though earlier on the clock
  ])('%s %s → %s', (date, time, expected) => {
    expect(isUpcoming(date, time, now)).toBe(expected)
  })
})
