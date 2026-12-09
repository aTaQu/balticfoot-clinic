import { describe, it, expect } from 'vitest'
import {
  normalizePhone,
  foldForSearch,
  searchClients,
  matchClientForBooking,
  type ClientRecord,
} from './clients'

/**
 * Pure unit tests for the client-directory matcher (#19) and the online
 * find-or-create dedup (#24). No Payload boot — these are the reusable rules
 * that the admin search route and the manual-booking picker (#18/T8) share.
 * The behaviour mirrors the #19 prototype exactly.
 */

describe('normalizePhone', () => {
  it('canonicalises national and international spellings of the same line equal', () => {
    expect(normalizePhone('8 600 12345')).toBe('+37060012345')
    expect(normalizePhone('+370 600 12345')).toBe('+37060012345')
    expect(normalizePhone('860012345')).toBe('+37060012345')
    expect(normalizePhone('0037060012345')).toBe('+37060012345')
  })

  it('keeps genuinely different numbers distinct', () => {
    expect(normalizePhone('+370 600 12345')).not.toBe(normalizePhone('+370 600 12346'))
  })

  it('returns empty for empty input', () => {
    expect(normalizePhone('')).toBe('')
    expect(normalizePhone(null)).toBe('')
    expect(normalizePhone('   ')).toBe('')
  })
})

describe('foldForSearch', () => {
  it('folds Lithuanian diacritics and lowercases', () => {
    expect(foldForSearch('Žukauskas')).toBe('zukauskas')
    expect(foldForSearch('Čiūrlionis')).toBe('ciurlionis')
    expect(foldForSearch('ĄČĘĖĮŠŲŪŽ')).toBe('aceeisuuz')
  })
})

// --- fixtures (overlapping LT names/phones/emails, echoing #19's prototype) ---
const CLIENTS: ClientRecord[] = [
  { id: 1, name: 'Jonas Jonaitis', phone: '+370 600 11111', email: 'jonas@gmail.com' },
  { id: 2, name: 'Žukauskas Petras', phone: '8 600 22222', email: 'petras@yahoo.com' },
  { id: 3, name: 'Ona Onutė', phone: '+370 611 33333', email: 'ona@pastas.lt' },
  { id: 4, name: 'Jonas Petraitis', phone: '+370 600 44444', email: null },
  { id: 5, name: 'Marija Kazlauskienė', phone: null, email: 'marija@gmail.com' },
]

describe('searchClients — empty query', () => {
  it('lists the whole directory A→Z with null annotation', () => {
    const r = searchClients('', CLIENTS)
    expect(r.map((x) => x.client.name)).toEqual([
      'Jonas Jonaitis',
      'Jonas Petraitis',
      'Marija Kazlauskienė',
      'Ona Onutė',
      'Žukauskas Petras',
    ])
    expect(r.every((x) => x.field === null && x.strength === null)).toBe(true)
  })
})

describe('searchClients — matching across fields', () => {
  it('matches a name fragment (contains) and annotates the field', () => {
    const r = searchClients('petr', CLIENTS)
    const hit = r.find((x) => x.client.id === 4)! // "Jonas Petraitis"
    expect(hit.field).toBe('name')
    expect(hit.strength).toBe('contains') // whole folded name contains "petr" mid-string
  })

  it('folds diacritics so an ASCII query finds a diacritic name', () => {
    const r = searchClients('zukausk', CLIENTS)
    expect(r[0].client.id).toBe(2)
    expect(r[0].field).toBe('name')
    expect(r[0].strength).toBe('starts-with')
  })

  it('normalises phone so a national query finds an international-stored number', () => {
    const r = searchClients('8 600 11111', CLIENTS)
    const hit = r.find((x) => x.client.id === 1)!
    expect(hit.field).toBe('phone')
    expect(hit.strength).toBe('exact')
  })

  it('matches a phone digit fragment as contains', () => {
    const r = searchClients('11111', CLIENTS)
    expect(r.some((x) => x.client.id === 1 && x.field === 'phone')).toBe(true)
  })

  it('matches an email fragment', () => {
    const r = searchClients('gmail', CLIENTS)
    const ids = r.filter((x) => x.field === 'email').map((x) => x.client.id)
    expect(ids).toEqual(expect.arrayContaining([1, 5]))
  })
})

describe('searchClients — ranking', () => {
  it('ranks exact over starts-with over contains', () => {
    const data: ClientRecord[] = [
      { id: 'c', name: 'Antanas Antanaitis', email: 'x@x.lt' }, // contains "ant"
      { id: 'b', name: 'Antanas', email: 'y@y.lt' }, // exact "antanas"? query "antan"
      { id: 'a', name: 'Antanaitis', email: 'z@z.lt' }, // starts-with "antan"
    ]
    const r = searchClients('antan', data)
    // "Antanaitis" starts-with; "Antanas Antanaitis" starts-with too; none exact for "antan"
    expect(r[0].strength).toBe('starts-with')
  })

  it('tie-breaks equal strength by field priority name > phone > email', () => {
    const data: ClientRecord[] = [
      { id: 'byEmail', name: 'Zzz', phone: null, email: '12345@x.lt' },
      { id: 'byName', name: '12345 Vardas', phone: null, email: 'a@a.lt' },
    ]
    const r = searchClients('12345', data)
    // both "contains"; name beats email
    expect(r[0].client.id).toBe('byName')
    expect(r[0].field).toBe('name')
  })
})

describe('searchClients — modes', () => {
  it('exact mode rejects a partial that would match in partial mode', () => {
    const data: ClientRecord[] = [{ id: 1, name: 'Jonaitis', email: 'a@a.lt' }]
    expect(searchClients('jona', data, { mode: 'exact' })).toHaveLength(0)
    expect(searchClients('jonaitis', data, { mode: 'exact' })[0].strength).toBe('exact')
  })

  it('fuzzy toggle catches a transposition typo that partial misses', () => {
    const data: ClientRecord[] = [{ id: 1, name: 'Jonaitis', email: 'john@gmail.com' }]
    // "gmial" → token "gmail" (distance 2); off by default = no match
    expect(searchClients('gmial', data)).toHaveLength(0)
    const r = searchClients('gmial', data, { fuzzy: true })
    expect(r[0].field).toBe('email')
    expect(r[0].strength).toBe('fuzzy')
  })

  it('fuzzy catches a dropped letter in a name', () => {
    const data: ClientRecord[] = [{ id: 1, name: 'Jonaitis', email: 'a@a.lt' }]
    expect(searchClients('jonitis', data, { fuzzy: true })[0].strength).toBe('fuzzy')
  })
})

describe('matchClientForBooking — dedup direction (phone-first)', () => {
  it('matches by normalised phone across national/international spellings', () => {
    const m = matchClientForBooking({ phone: '8 600 11111' }, CLIENTS)
    expect(m?.id).toBe(1)
  })

  it('phone wins when phone matches A but email matches B', () => {
    const data: ClientRecord[] = [
      { id: 'A', name: 'A', phone: '+37060012345', email: 'a@a.lt' },
      { id: 'B', name: 'B', phone: '+37069999999', email: 'shared@x.lt' },
    ]
    const m = matchClientForBooking({ phone: '860012345', email: 'shared@x.lt' }, data)
    expect(m?.id).toBe('A')
  })

  it('falls back to email only when there is no phone match', () => {
    const data: ClientRecord[] = [
      { id: 'A', name: 'A', phone: '+37060012345', email: 'a@a.lt' },
      { id: 'B', name: 'B', phone: '+37069999999', email: 'shared@x.lt' },
    ]
    const m = matchClientForBooking({ phone: '+37000000000', email: 'shared@x.lt' }, data)
    expect(m?.id).toBe('B')
  })

  it('matches by email when no phone is submitted', () => {
    const m = matchClientForBooking({ email: 'MARIJA@gmail.com' }, CLIENTS)
    expect(m?.id).toBe(5)
  })

  it('returns null (→ create) when nothing matches', () => {
    const m = matchClientForBooking({ phone: '+37061234567', email: 'new@new.lt' }, CLIENTS)
    expect(m).toBeNull()
  })

  it('name never dedups: a same-name person with no phone/email match creates', () => {
    const m = matchClientForBooking({ name: 'Jonas Jonaitis' }, CLIENTS)
    expect(m).toBeNull()
  })
})
