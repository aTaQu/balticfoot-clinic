import { describe, expect, it } from 'vitest'
import { formatDurationLabel, formatPriceLabel } from './servicePriceLabels'

const amount = (s: Parameters<typeof formatPriceLabel>[0]) => formatPriceLabel(s).amount
const note = (priceNote: string | null) => formatPriceLabel({ price: 60, priceNote }).note

describe('formatPriceLabel', () => {
  it('shows a single price when there is no "to"', () => {
    expect(amount({ price: 60 })).toBe('60 €')
    expect(amount({ price: 60, priceTo: null, priceFrom: false })).toBe('60 €')
  })

  it('prefixes "nuo" when the checkbox is ticked', () => {
    expect(amount({ price: 60, priceFrom: true })).toBe('nuo 60 €')
  })

  it('shows a range when "to" is above the price, without "nuo"', () => {
    expect(amount({ price: 60, priceTo: 80 })).toBe('60–80 €')
    expect(amount({ price: 60, priceTo: 80, priceFrom: true })).toBe('60–80 €')
  })

  it('ignores a "to" that is not above the price', () => {
    expect(amount({ price: 60, priceTo: 60 })).toBe('60 €')
    expect(amount({ price: 60, priceTo: 40, priceFrom: true })).toBe('nuo 60 €')
  })

  it('writes cents with a Lithuanian decimal comma', () => {
    expect(amount({ price: 12.5 })).toBe('12,50 €')
  })

  it('returns the note trimmed, or null when empty', () => {
    expect(note('už nagą')).toBe('už nagą')
    expect(note('  už nagą ')).toBe('už nagą')
    expect(note('   ')).toBeNull()
    expect(note(null)).toBeNull()
  })

  it('drops a leading separator, since the note sits on its own line', () => {
    expect(note(', antras nagas +30 €')).toBe('antras nagas +30 €')
    expect(note('– 3 ir daugiau')).toBe('3 ir daugiau')
    expect(note('(1-2 nagai), 70 € (3 ir daugiau)')).toBe('(1-2 nagai), 70 € (3 ir daugiau)')
  })
})

describe('formatDurationLabel', () => {
  it('shows minutes under an hour and whole hours as h', () => {
    expect(formatDurationLabel(30)).toBe('30 min')
    expect(formatDurationLabel(60)).toBe('1 h')
    expect(formatDurationLabel(120)).toBe('2 h')
    expect(formatDurationLabel(90)).toBe('1 h 30 min')
  })

  it('shows a range in one unit when both ends share it', () => {
    expect(formatDurationLabel(30, 45)).toBe('30–45 min')
    expect(formatDurationLabel(60, 120)).toBe('1–2 h')
  })

  it('spells out both ends when the units differ', () => {
    expect(formatDurationLabel(30, 60)).toBe('30 min – 1 h')
    expect(formatDurationLabel(60, 90)).toBe('1 h – 1 h 30 min')
  })

  it('ignores a "to" that is not above the duration', () => {
    expect(formatDurationLabel(60, 30)).toBe('1 h')
  })
})
