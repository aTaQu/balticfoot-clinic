import { describe, expect, it } from 'vitest'
import { findServiceOption, hasDuplicateLabels, withOptionLabel, type ServiceOption } from './serviceOptions'
import { formatFormPrice, formatOptionDuration, formatOptionsDuration, formatPriceLabel } from './servicePriceLabels'

const one: ServiceOption = { label: '1 nagas', price: 60, priceFrom: true, durationFrom: 15, duration: 40 }
const two: ServiceOption = { label: '2 nagai', price: 100, durationFrom: 30, duration: 50 }
const many: ServiceOption = { label: '3–4 nagai', price: 120, priceTo: 140, durationFrom: 60, duration: 80 }
const options = [one, two, many]

describe('service options', () => {
  it('finds an option by label, and nothing for an unknown or empty one', () => {
    expect(findServiceOption({ options }, '2 nagai')).toBe(two)
    expect(findServiceOption({ options }, '5 nagai')).toBeNull()
    expect(findServiceOption({ options }, '')).toBeNull()
    expect(findServiceOption({ options: null }, '2 nagai')).toBeNull()
  })

  it('shows a range as "nuo" in the form and in full in the price list', () => {
    expect(options.map(formatFormPrice)).toEqual(['nuo 60 €', '100 €', 'nuo 120 €'])
    expect(options.map((o) => formatPriceLabel(o).amount)).toEqual(['nuo 60 €', '100 €', '120–140 €'])
  })

  it('shows the cheapest option for the service itself, not its own price or note', () => {
    expect(formatPriceLabel({ price: 999, priceNote: 'sena', options })).toEqual({ amount: 'nuo 60 €', note: null })
    expect(formatPriceLabel({ price: 60, options: [] }).amount).toBe('60 €')
  })

  it('shows the time range of an option and of the whole service', () => {
    expect(formatOptionDuration(two)).toBe('30–50 min')
    expect(formatOptionDuration({ ...two, durationFrom: null })).toBe('50 min')
    expect(formatOptionDuration(many)).toBe('60–80 min')
    expect(formatOptionsDuration(options)).toBe('15–80 min')
  })

  it('adds the option to the service name', () => {
    expect(withOptionLabel('Įaugusio nago korekcija', '2 nagai')).toBe('Įaugusio nago korekcija, 2 nagai')
    expect(withOptionLabel('Karpų priežiūra', null)).toBe('Karpų priežiūra')
  })

  it('spots labels that differ only in case or spaces', () => {
    expect(hasDuplicateLabels([{ label: '2 nagai' }, { label: ' 2 Nagai ' }])).toBe(true)
    expect(hasDuplicateLabels(options)).toBe(false)
  })
})
