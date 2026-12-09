import { describe, it, expect } from 'vitest'
import { offeredServices, relationshipId } from './practitioners'

interface Svc {
  id: number
  name: string
}

const SERVICES: Svc[] = [
  { id: 1, name: 'Aparatinis pedikiūras' },
  { id: 2, name: 'Įaugusio nago gydymas' },
  { id: 3, name: 'Karpų šalinimas' },
]

describe('relationshipId', () => {
  it('returns a numeric id as-is', () => {
    expect(relationshipId(5)).toBe(5)
  })

  it('returns a string id as-is', () => {
    expect(relationshipId('abc')).toBe('abc')
  })

  it('extracts the id from a populated doc', () => {
    expect(relationshipId({ id: 7 })).toBe(7)
  })

  it('returns null for null/undefined', () => {
    expect(relationshipId(null)).toBeNull()
    expect(relationshipId(undefined)).toBeNull()
  })
})

describe('offeredServices (opt-out)', () => {
  it('offers everything when the exclusion list is empty', () => {
    expect(offeredServices(SERVICES, [])).toEqual(SERVICES)
  })

  it('offers everything when the exclusion list is null/undefined', () => {
    expect(offeredServices(SERVICES, null)).toEqual(SERVICES)
    expect(offeredServices(SERVICES, undefined)).toEqual(SERVICES)
  })

  it('excludes services referenced by id', () => {
    const result = offeredServices(SERVICES, [2])
    expect(result.map((s) => s.id)).toEqual([1, 3])
  })

  it('excludes services referenced by populated doc', () => {
    const result = offeredServices(SERVICES, [{ id: 1 }, { id: 3 }])
    expect(result.map((s) => s.id)).toEqual([2])
  })

  it('handles a mix of ids and populated docs', () => {
    const result = offeredServices(SERVICES, [1, { id: 2 }])
    expect(result.map((s) => s.id)).toEqual([3])
  })

  it('preserves the order of activeServices', () => {
    const result = offeredServices(SERVICES, [2])
    expect(result).toEqual([
      { id: 1, name: 'Aparatinis pedikiūras' },
      { id: 3, name: 'Karpų šalinimas' },
    ])
  })

  it('ignores exclusions that are not in the active list (no-op)', () => {
    expect(offeredServices(SERVICES, [999])).toEqual(SERVICES)
  })

  it('auto-offers a newly added catalog service unless excluded', () => {
    const withNew = [...SERVICES, { id: 4, name: 'Nauja paslauga' }]
    // Practitioner excludes only #2; the new #4 is offered automatically.
    const result = offeredServices(withNew, [2])
    expect(result.map((s) => s.id)).toEqual([1, 3, 4])
  })

  it('can exclude everything, offering nothing', () => {
    expect(offeredServices(SERVICES, [1, 2, 3])).toEqual([])
  })
})
