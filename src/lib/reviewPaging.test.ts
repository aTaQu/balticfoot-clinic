import { describe, it, expect } from 'vitest'
import {
  reviewPageParamKeys,
  readReviewPages,
  reviewPageHref,
  reviewsCountLabel,
  firstNameAccusativeLT,
} from './reviewPaging'

/**
 * Pure helpers behind `/atsiliepimai`'s per-Specialistas paging (spec #43,
 * ticket R3 #48): `?veneta=2` style query keys, reading them back, and pager
 * hrefs that move one Specialistas without resetting another.
 */

const VENETA = { id: 1, name: 'Veneta Liaudanskienė' }
const LINA = { id: 2, name: 'Lina Bagarauskienė' }

describe('reviewPageParamKeys', () => {
  it('keys each Specialistas by her folded, lowercased first name', () => {
    const keys = reviewPageParamKeys([VENETA, LINA, { id: 3, name: 'Žydrūnė Čėsnienė' }])
    expect(keys.get(1)).toBe('veneta')
    expect(keys.get(2)).toBe('lina')
    expect(keys.get(3)).toBe('zydrune')
  })

  it('disambiguates a shared first name with the id, for every holder', () => {
    const keys = reviewPageParamKeys([
      { id: 4, name: 'Lina A.' },
      { id: 9, name: 'Lina B.' },
    ])
    expect(keys.get(4)).toBe('lina-4')
    expect(keys.get(9)).toBe('lina-9')
  })

  it('falls back to the id when a name has no usable letters', () => {
    expect(reviewPageParamKeys([{ id: 7, name: '—' }]).get(7)).toBe('specialiste-7')
  })
})

describe('readReviewPages', () => {
  const keys = reviewPageParamKeys([VENETA, LINA])

  it('reads a positive page per known key', () => {
    expect(readReviewPages({ veneta: '2', lina: '3' }, keys)).toEqual({ 1: 2, 2: 3 })
  })

  it('ignores junk, non-positive and unknown params', () => {
    expect(readReviewPages({ veneta: 'abc', lina: '0', x: '4' }, keys)).toEqual({})
    expect(readReviewPages({ veneta: '-1' }, keys)).toEqual({})
    expect(readReviewPages({ veneta: '2.5' }, keys)).toEqual({})
  })

  it('takes the first value of a repeated param', () => {
    expect(readReviewPages({ veneta: ['3', '5'] }, keys)).toEqual({ 1: 3 })
  })
})

describe('reviewPageHref', () => {
  const keys = reviewPageParamKeys([VENETA, LINA])

  it("moves one Specialistas and keeps the other's page", () => {
    expect(reviewPageHref({ 2: 3 }, keys, 1, 2)).toBe(
      '/atsiliepimai?veneta=2&lina=3#specialistas-1',
    )
  })

  it('drops the param for page 1, so page 1 has a single URL', () => {
    expect(reviewPageHref({ 1: 2, 2: 3 }, keys, 1, 1)).toBe('/atsiliepimai?lina=3#specialistas-1')
    expect(reviewPageHref({}, keys, 2, 1)).toBe('/atsiliepimai#specialistas-2')
  })
})

describe('reviewsCountLabel (Lithuanian plural)', () => {
  it.each([
    [0, '0 atsiliepimų'],
    [1, '1 atsiliepimas'],
    [2, '2 atsiliepimai'],
    [9, '9 atsiliepimai'],
    [10, '10 atsiliepimų'],
    [11, '11 atsiliepimų'],
    [19, '19 atsiliepimų'],
    [21, '21 atsiliepimas'],
    [22, '22 atsiliepimai'],
    [111, '111 atsiliepimų'],
  ])('%i → %s', (n, expected) => {
    expect(reviewsCountLabel(n)).toBe(expected)
  })
})

describe('firstNameAccusativeLT', () => {
  it.each([
    ['Veneta Liaudanskienė', 'Venetą'],
    ['Lina Bagarauskienė', 'Liną'],
    ['Eglė Petrauskienė', 'Eglę'],
    ['Jonas Jonaitis', 'Joną'],
    ['Kęstutis K.', 'Kęstutį'],
    ['Andrius A.', 'Andrių'],
    ['Marius M.', 'Marių'],
    ['Žilvinas Ž.', 'Žilviną'],
  ])('%s → %s', (name, expected) => {
    expect(firstNameAccusativeLT(name)).toBe(expected)
  })

  it('leaves a name with an unknown ending as it is', () => {
    expect(firstNameAccusativeLT('Ruth Smith')).toBe('Ruth')
  })
})
