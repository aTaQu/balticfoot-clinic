import { describe, it, expect } from 'vitest'
import {
  timeToMinutes,
  intervalsOverlap,
  hasBookingOverlap,
  addMinutes,
} from './bookingOverlap'

describe('timeToMinutes', () => {
  it('parses HH:MM', () => {
    expect(timeToMinutes('09:00')).toBe(540)
    expect(timeToMinutes('14:30')).toBe(870)
    expect(timeToMinutes('00:00')).toBe(0)
  })
  it('returns null for empty or malformed input', () => {
    expect(timeToMinutes('')).toBeNull()
    expect(timeToMinutes(null)).toBeNull()
    expect(timeToMinutes(undefined)).toBeNull()
    expect(timeToMinutes('9')).toBeNull()
    expect(timeToMinutes('25:00')).toBeNull()
    expect(timeToMinutes('10:99')).toBeNull()
  })
})

describe('intervalsOverlap', () => {
  it('detects true overlap', () => {
    expect(intervalsOverlap(540, 600, 570, 630)).toBe(true) // 9:00-10:00 vs 9:30-10:30
  })
  it('treats adjacency as non-overlap (half-open)', () => {
    expect(intervalsOverlap(540, 600, 600, 660)).toBe(false) // 9:00-10:00 vs 10:00-11:00
  })
  it('detects disjoint as non-overlap', () => {
    expect(intervalsOverlap(540, 600, 660, 720)).toBe(false)
  })
})

describe('hasBookingOverlap', () => {
  const candidate = { start: '09:00', end: '09:30' }

  it('fires on a genuine double-book', () => {
    expect(
      hasBookingOverlap(candidate, [{ timeSlot: '09:15', endTime: '09:45' }]),
    ).toBe(true)
  })

  it('is silent when the candidate sits in a free gap', () => {
    expect(
      hasBookingOverlap(candidate, [
        { timeSlot: '08:00', endTime: '09:00' }, // ends exactly when candidate starts
        { timeSlot: '09:30', endTime: '10:00' }, // starts exactly when candidate ends
      ]),
    ).toBe(false)
  })

  it('skips existing bookings with an unparseable or missing endTime', () => {
    expect(
      hasBookingOverlap(candidate, [{ timeSlot: '09:00', endTime: null }]),
    ).toBe(false)
  })

  it('is silent against an empty list', () => {
    expect(hasBookingOverlap(candidate, [])).toBe(false)
  })
})

describe('addMinutes', () => {
  it('adds a duration to a start time', () => {
    expect(addMinutes('09:00', 30)).toBe('09:30')
    expect(addMinutes('14:20', 40)).toBe('15:00')
  })
  it('returns null for a malformed start', () => {
    expect(addMinutes('nope', 30)).toBeNull()
  })
})
