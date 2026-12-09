import { describe, it, expect } from 'vitest'
import {
  deriveBookingSource,
  resolveStaffStatus,
  shouldSendPatientConfirmation,
} from './manualBooking'

describe('deriveBookingSource', () => {
  it('returns online only for an explicit online marker (the createBooking path)', () => {
    expect(deriveBookingSource('online')).toBe('online')
  })

  it('treats every other create as a staff booking', () => {
    expect(deriveBookingSource(undefined)).toBe('staff')
    expect(deriveBookingSource(null)).toBe('staff')
    expect(deriveBookingSource('staff')).toBe('staff')
    // Never inferred from anything else — anything not exactly 'online' is staff.
    expect(deriveBookingSource('pending')).toBe('staff')
  })
})

describe('resolveStaffStatus', () => {
  it('defaults an admin (authenticated) staff booking to confirmed', () => {
    expect(resolveStaffStatus(undefined, true)).toBe('confirmed')
    expect(resolveStaffStatus('confirmed', true)).toBe('confirmed')
  })

  it('honours an explicit pending chosen by an authenticated staff member', () => {
    expect(resolveStaffStatus('pending', true)).toBe('pending')
  })

  it('defaults a programmatic create (no user) to confirmed when status is absent', () => {
    expect(resolveStaffStatus(undefined, false)).toBe('confirmed')
    expect(resolveStaffStatus(null, false)).toBe('confirmed')
  })

  it('honours an explicit status on a programmatic create (keeps direct pending fixtures pending)', () => {
    expect(resolveStaffStatus('pending', false)).toBe('pending')
    expect(resolveStaffStatus('confirmed', false)).toBe('confirmed')
  })
})

describe('shouldSendPatientConfirmation', () => {
  it('sends only for a confirmed staff booking with a patient email', () => {
    expect(
      shouldSendPatientConfirmation({ source: 'staff', status: 'confirmed', patientEmail: 'a@b.lt' }),
    ).toBe(true)
  })

  it('does not send for a staff booking created pending', () => {
    expect(
      shouldSendPatientConfirmation({ source: 'staff', status: 'pending', patientEmail: 'a@b.lt' }),
    ).toBe(false)
  })

  it('does not send when there is no patient email', () => {
    expect(
      shouldSendPatientConfirmation({ source: 'staff', status: 'confirmed', patientEmail: '' }),
    ).toBe(false)
    expect(
      shouldSendPatientConfirmation({ source: 'staff', status: 'confirmed', patientEmail: '   ' }),
    ).toBe(false)
    expect(
      shouldSendPatientConfirmation({ source: 'staff', status: 'confirmed', patientEmail: null }),
    ).toBe(false)
  })

  it('never sends on the online path (createBooking owns online notifications)', () => {
    expect(
      shouldSendPatientConfirmation({ source: 'online', status: 'confirmed', patientEmail: 'a@b.lt' }),
    ).toBe(false)
  })
})
