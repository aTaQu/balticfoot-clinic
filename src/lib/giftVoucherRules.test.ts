import { describe, it, expect } from 'vitest'
import {
  formatIban,
  isValidIban,
  isWholeEuroAmount,
  nextVoucherNumber,
  normaliseVoucherNumber,
  parseVoucherNumber,
  redeemRefusal,
  storedDay,
  vilniusDay,
} from './giftVoucherRules'

// Pure unit tests — no DB, no Payload boot. IBANs are the published example
// numbers from the IBAN registry, never a real account.

describe('voucher numbers', () => {
  it('starts each year at 001', () => {
    expect(nextVoucherNumber('PD', 2026, [])).toBe('PD-2026-001')
    expect(nextVoucherNumber('PD', 2027, ['PD-2026-001', 'PD-2026-014'])).toBe('PD-2027-001')
  })

  it('continues from the highest number, ignoring gaps and order', () => {
    expect(nextVoucherNumber('PD', 2026, ['PD-2026-007', 'PD-2026-002'])).toBe('PD-2026-008')
  })

  it('compares numerically past 999', () => {
    expect(nextVoucherNumber('PD', 2026, ['PD-2026-999'])).toBe('PD-2026-1000')
    expect(nextVoucherNumber('PD', 2026, ['PD-2026-999', 'PD-2026-1000'])).toBe('PD-2026-1001')
  })

  it('ignores another prefix and malformed numbers', () => {
    expect(nextVoucherNumber('PD', 2026, ['XX-2026-050', 'PD-2026-abc', ''])).toBe('PD-2026-001')
  })

  it('parses only well-formed numbers of this clinic', () => {
    expect(parseVoucherNumber('PD', 'PD-2026-001')).toEqual({ year: 2026, sequence: 1 })
    for (const bad of ['PD-2026-01', 'PD-26-001', 'PD2026001', 'XX-2026-001', 'PD-2026-000', 'PD-2026-0012', '']) {
      expect(parseVoucherNumber('PD', bad), bad).toBeNull()
    }
  })

  it('tidies a typed number', () => {
    expect(normaliseVoucherNumber(' pd-2026-001 ')).toBe('PD-2026-001')
    expect(normaliseVoucherNumber('PD – 2026 – 001')).toBe('PD-2026-001')
    expect(normaliseVoucherNumber('  ')).toBeNull()
    expect(normaliseVoucherNumber(undefined)).toBeNull()
  })
})

describe('isWholeEuroAmount', () => {
  it('accepts whole euros above zero only', () => {
    expect(isWholeEuroAmount(1)).toBe(true)
    expect(isWholeEuroAmount(85)).toBe(true)
    for (const bad of [0, -5, 40.5, NaN, Infinity, '40', null, undefined]) {
      expect(isWholeEuroAmount(bad), String(bad)).toBe(false)
    }
  })
})

describe('IBAN', () => {
  it('accepts valid IBANs, with or without spaces', () => {
    expect(isValidIban('LT121000011101001000')).toBe(true)
    expect(isValidIban('LT12 1000 0111 0100 1000')).toBe(true)
    expect(isValidIban('gb82 west 1234 5698 7654 32')).toBe(true)
  })

  it('refuses a mistyped digit, swapped digits and a wrong length', () => {
    expect(isValidIban('LT121000011101001001')).toBe(false)
    expect(isValidIban('LT121000011101000100')).toBe(false)
    expect(isValidIban('LT12100001110100100')).toBe(false)
    expect(isValidIban('')).toBe(false)
    expect(isValidIban('not an iban')).toBe(false)
  })

  it('formats in groups of four', () => {
    expect(formatIban('lt121000011101001000')).toBe('LT12 1000 0111 0100 1000')
  })
})

describe('Vilnius days', () => {
  it('reads a timestamp in Vilnius time, winter and summer', () => {
    expect(vilniusDay('2026-12-31T21:59:59Z')).toBe('2026-12-31')
    expect(vilniusDay('2026-12-31T22:00:00Z')).toBe('2027-01-01')
    expect(vilniusDay('2027-06-30T20:59:59Z')).toBe('2027-06-30')
    expect(vilniusDay('2027-06-30T21:00:00Z')).toBe('2027-07-01')
  })

  it('stores a day so that it reads back as the same day', () => {
    expect(vilniusDay(storedDay('2027-06-30'))).toBe('2027-06-30')
    expect(vilniusDay(storedDay('2026-12-31'))).toBe('2026-12-31')
  })
})

describe('redeemRefusal', () => {
  const validUntil = storedDay('2027-06-30')
  const now = new Date('2027-03-01T10:00:00Z')

  it('allows an active coupon, through the whole of its last day', () => {
    expect(redeemRefusal({ status: 'active', validUntil }, now)).toBeNull()
    expect(redeemRefusal({ status: 'active', validUntil }, new Date('2027-06-30T20:59:59Z'))).toBeNull()
  })

  it('refuses an active coupon past its date, before the daily cron has expired it', () => {
    expect(redeemRefusal({ status: 'active', validUntil }, new Date('2027-06-30T21:00:00Z'))).toMatch(/nebegalioja/i)
  })

  it.each([
    ['awaiting_payment', /neapmokėtas/i],
    ['lapsed', /neapmokėtas/i],
    ['redeemed', /jau panaudotas/i],
    ['expired', /nebegalioja/i],
    ['withdrawn', /atsisak/i],
  ])('refuses %s with its own reason', (status, reason) => {
    expect(redeemRefusal({ status, validUntil }, now)).toMatch(reason)
  })
})
