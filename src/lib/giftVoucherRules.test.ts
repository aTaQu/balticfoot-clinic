import { describe, it, expect } from 'vitest'
import {
  addDays,
  addMonths,
  formatIban,
  isValidIban,
  isWholeEuroAmount,
  nextVoucherNumber,
  normaliseVoucherNumber,
  onlineWithdrawalRefusal,
  parseVoucherNumber,
  payRefusal,
  redeemRefusal,
  refundRefusal,
  salesOpen,
  storedDay,
  validateVoucherOrder,
  validateWithdrawal,
  vilniusDay,
  withdrawalRefusal,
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

describe('addDays', () => {
  it('counts calendar days across months, years and clock changes', () => {
    expect(addDays('2026-12-28', 7)).toBe('2027-01-04')
    expect(addDays('2027-03-27', 1)).toBe('2027-03-28')
    expect(addDays('2027-03-28', 1)).toBe('2027-03-29')
    expect(addDays('2026-10-25', 14)).toBe('2026-11-08')
  })
})

describe('salesOpen', () => {
  const settings = {
    payee: 'Vardenė Pavardenė',
    iban: 'LT121000011101001000',
    sellerIdentity: 'Vardenė Pavardenė, pažyma Nr. 000000',
    validUntil: storedDay('2027-06-30'),
  }
  const now = new Date('2026-12-22T10:00:00Z')

  it('is open once the payment and seller details and the date are set', () => {
    expect(salesOpen(settings, now)).toBe(true)
  })

  it.each(['payee', 'iban', 'sellerIdentity', 'validUntil'] as const)('is closed without %s', (field) => {
    expect(salesOpen({ ...settings, [field]: null }, now)).toBe(false)
    if (field !== 'validUntil') expect(salesOpen({ ...settings, [field]: '  ' }, now)).toBe(false)
  })

  it('is closed with no settings at all', () => {
    expect(salesOpen(null, now)).toBe(false)
  })

  it('stops when fewer than 30 days are left, by the day in Vilnius', () => {
    expect(salesOpen(settings, new Date('2027-05-31T20:59:00Z'))).toBe(true) // 31 May, 23:59
    expect(salesOpen(settings, new Date('2027-05-31T21:00:00Z'))).toBe(false) // 1 June, 00:00
  })
})

describe('validateVoucherOrder', () => {
  const input = {
    amount: 60 as unknown,
    buyerName: ' Ieva ',
    buyerEmail: ' Ieva@Example.LT ',
    recipientName: 'Rūta   Žukauskienė',
    acceptTerms: true,
  }
  const errorsFor = (change: object) => {
    const r = validateVoucherOrder({ ...input, ...change })
    return r.ok ? [] : Object.keys(r.errors)
  }

  it('tidies what the buyer typed', () => {
    expect(validateVoucherOrder(input)).toEqual({
      ok: true,
      value: { amount: 60, buyerName: 'Ieva', buyerEmail: 'ieva@example.lt', recipientName: 'Rūta Žukauskienė' },
    })
  })

  it('takes whole euros from 20 to 500, typed or chosen', () => {
    for (const amount of [20, 500, '75', ' 75 € ']) expect(errorsFor({ amount }), String(amount)).toEqual([])
    for (const amount of [19, 501, 40.5, '40,50', '40.5', '', 'abc', null, undefined, NaN, '1e2', '-40']) {
      expect(errorsFor({ amount }), String(amount)).toEqual(['amount'])
    }
  })

  it('needs every field and the terms', () => {
    expect(errorsFor({ buyerName: ' ', buyerEmail: '', recipientName: '', acceptTerms: false })).toEqual([
      'buyerName', 'buyerEmail', 'recipientName', 'acceptTerms',
    ])
    expect(errorsFor({ acceptTerms: 'true' })).toEqual(['acceptTerms'])
  })

  it('refuses an email address the register would refuse', () => {
    for (const buyerEmail of ['ieva', 'ieva@example', 'ieva@example..lt', 'i eva@example.lt', 'žana@example.lt']) {
      expect(errorsFor({ buyerEmail }), buyerEmail).toEqual(['buyerEmail'])
    }
  })

  it('asks for the full name of the recipient', () => {
    expect(errorsFor({ recipientName: 'Rūta' })).toEqual(['recipientName'])
  })

  it('refuses links and overlong names, which would end up in emails', () => {
    for (const name of ['Laimėjote www.example.com', 'Žr https://example.com', 'a'.repeat(60) + ' ' + 'b'.repeat(60)]) {
      expect(errorsFor({ buyerName: name })).toEqual(['buyerName'])
      expect(errorsFor({ recipientName: name })).toEqual(['recipientName'])
    }
  })
})

describe('payRefusal', () => {
  const now = new Date('2027-06-30T20:59:00Z') // 23:59 in Vilnius
  const validUntil = storedDay('2027-06-30')

  it('allows an unpaid or lapsed order through the last day it is valid', () => {
    for (const status of ['awaiting_payment', 'lapsed']) {
      expect(payRefusal({ status, validUntil }, now)).toBeNull()
      expect(payRefusal({ status, validUntil }, new Date('2027-06-30T21:00:00Z'))).toMatch(/galiojimo/i)
    }
  })

  it.each(['active', 'redeemed', 'expired', 'withdrawn'])('refuses %s, with a reason', (status) => {
    expect(payRefusal({ status, validUntil }, now)).toEqual(expect.any(String))
  })

  it('refuses a lapsed order whose names have been removed', () => {
    expect(payRefusal({ status: 'lapsed', validUntil, recipientName: null }, now)).toMatch(/ištrinti/)
  })
})

describe('withdrawing', () => {
  const online = (over = {}) => ({ status: 'active', source: 'online', orderedAt: '2026-12-22T10:00:00Z', ...over })
  const now = new Date('2026-12-23T10:00:00Z')

  it.each(['awaiting_payment', 'active', 'redeemed'])('is open to a buyer whose coupon is %s', (status) => {
    expect(onlineWithdrawalRefusal(online({ status }), now)).toBeNull()
  })

  it('closes at the end of day 14, Vilnius time', () => {
    expect(onlineWithdrawalRefusal(online(), new Date('2027-01-05T21:59:59Z'))).toBeNull()
    expect(onlineWithdrawalRefusal(online(), new Date('2027-01-05T22:00:00Z'))).toContain('2027 m. sausio 5 d.')
  })

  it('counts days, not hours, across a clock change', () => {
    // Ordered 23:30 on 17 October; the clocks go back on the 25th.
    const v = online({ orderedAt: '2026-10-17T20:30:00Z' })
    expect(onlineWithdrawalRefusal(v, new Date('2026-10-31T21:59:59Z'))).toBeNull()
    expect(onlineWithdrawalRefusal(v, new Date('2026-10-31T22:00:00Z'))).toContain('2026 m. spalio 31 d.')
  })

  it('sends the buyer of a coupon sold at the clinic to the clinic', () => {
    expect(onlineWithdrawalRefusal(online({ source: 'staff' }), now)).toMatch(/klinik/i)
  })

  it('through staff has no deadline and no such limit', () => {
    for (const status of ['awaiting_payment', 'active', 'redeemed']) expect(withdrawalRefusal({ status })).toBeNull()
  })

  it.each(['lapsed', 'expired', 'withdrawn'])('is refused for %s either way, with a reason', (status) => {
    expect(withdrawalRefusal({ status })).toEqual(expect.any(String))
    expect(onlineWithdrawalRefusal(online({ status }), now)).toEqual(expect.any(String))
  })
})

describe('refundRefusal', () => {
  const owed = { status: 'withdrawn', refundDueAt: storedDay('2027-01-05'), refundedAt: null }

  it('allows one refund, only when money is owed', () => {
    expect(refundRefusal(owed)).toBeNull()
    expect(refundRefusal({ ...owed, refundedAt: '2026-12-30T10:00:00Z' })).toMatch(/jau grąžinti/)
    expect(refundRefusal({ ...owed, refundDueAt: null })).toEqual(expect.any(String))
    expect(refundRefusal({ ...owed, status: 'active' })).toEqual(expect.any(String))
  })
})

describe('validateWithdrawal', () => {
  it('tidies what the buyer typed', () => {
    expect(validateWithdrawal({ name: '  Ieva  Ievaitė ', number: ' pd–2026–001 ', email: ' Ieva@Example.lt ' })).toEqual({
      ok: true,
      value: { name: 'Ieva Ievaitė', number: 'PD-2026-001', email: 'ieva@example.lt' },
    })
  })

  it('asks for all three, and takes no links in the name', () => {
    const empty = validateWithdrawal({ name: ' ', number: '', email: 'ieva' })
    expect(empty).toEqual({ ok: false, errors: { name: expect.any(String), number: expect.any(String), email: expect.any(String) } })
    expect(validateWithdrawal({ name: 'www.pigu.lt', number: 'PD-2026-001', email: 'a@b.lt' })).toMatchObject({ ok: false })
  })
})

describe('addMonths', () => {
  it('keeps the day, or takes the last one the month has', () => {
    expect(addMonths('2027-01-05', 6)).toBe('2027-07-05')
    expect(addMonths('2027-08-31', 6)).toBe('2028-02-29')
    expect(addMonths('2028-02-29', 120)).toBe('2038-02-28')
    expect(addMonths('2037-01-31', -120)).toBe('2027-01-31')
  })
})
