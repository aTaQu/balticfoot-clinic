import { describe, it, expect } from 'vitest'
import { formatMonthYearLT } from './format'

/**
 * Month-year date for public review dates (spec #43 / #42: "2026 m. gruodis" —
 * month + year only, nominative month). Timestamps are read in the clinic's
 * time zone (Europe/Vilnius), so a review written late on the last evening of a
 * month is dated in that month, not the next one in UTC.
 */
describe('formatMonthYearLT', () => {
  it('formats a date as "YYYY m. <month, nominative>"', () => {
    expect(formatMonthYearLT('2026-12-14')).toBe('2026 m. gruodis')
  })

  it.each([
    ['2027-01-05', '2027 m. sausis'],
    ['2027-02-05', '2027 m. vasaris'],
    ['2027-03-05', '2027 m. kovas'],
    ['2027-04-05', '2027 m. balandis'],
    ['2027-05-05', '2027 m. gegužė'],
    ['2027-06-05', '2027 m. birželis'],
    ['2027-07-05', '2027 m. liepa'],
    ['2027-08-05', '2027 m. rugpjūtis'],
    ['2027-09-05', '2027 m. rugsėjis'],
    ['2027-10-05', '2027 m. spalis'],
    ['2027-11-05', '2027 m. lapkritis'],
  ])('%s → %s', (input, expected) => {
    expect(formatMonthYearLT(input)).toBe(expected)
  })

  it('accepts a Payload ISO timestamp', () => {
    expect(formatMonthYearLT('2026-12-14T10:00:00.000Z')).toBe('2026 m. gruodis')
  })

  it('reads timestamps in Europe/Vilnius (UTC month-end evening is next month locally)', () => {
    // 2026-11-30 23:30 UTC = 2026-12-01 01:30 in Vilnius (UTC+2).
    expect(formatMonthYearLT('2026-11-30T23:30:00.000Z')).toBe('2026 m. gruodis')
  })

  it('accepts a Date', () => {
    expect(formatMonthYearLT(new Date('2026-06-15T12:00:00.000Z'))).toBe('2026 m. birželis')
  })
})
