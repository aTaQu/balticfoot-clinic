import { describe, it, expect } from 'vitest'
import {
  REVIEW_TEXT_MAX,
  REVIEW_TEXT_MIN,
  containsLink,
  formatReviewerName,
  isRemovalReason,
  isWithinRestoreWindow,
  mayModerateReview,
  normaliseReviewEmail,
  validateReviewInput,
  type ReviewInput,
} from './reviewRules'

/**
 * Review input rules (spec #43 "Review input rules", ticket R2 #47). Pure — no
 * Payload. Shared by the form (client-side hints) and `submitReview` (the
 * authority), so both apply exactly the same rules.
 */

const VALID: ReviewInput = {
  practitioner: 1,
  firstName: 'Rūta',
  surname: 'Žukauskienė',
  email: 'ruta@example.com',
  text: 'Labai rūpestinga specialistė, viską paaiškino.',
  consentPublish: true,
  consentDeclaration: true,
}

function errorsFor(overrides: Partial<ReviewInput>) {
  const result = validateReviewInput({ ...VALID, ...overrides })
  return result.ok ? {} : result.errors
}

describe('validateReviewInput — text length (after trim)', () => {
  it('pins the bounds at 20 and 1000', () => {
    expect(REVIEW_TEXT_MIN).toBe(20)
    expect(REVIEW_TEXT_MAX).toBe(1000)
  })

  it('rejects 19 characters', () => {
    expect(errorsFor({ text: 'a'.repeat(19) }).text).toMatch(/20/)
  })

  it('accepts exactly 20 characters', () => {
    expect(errorsFor({ text: 'a'.repeat(20) }).text).toBeUndefined()
  })

  it('accepts exactly 1000 characters', () => {
    expect(errorsFor({ text: 'a'.repeat(1000) }).text).toBeUndefined()
  })

  it('rejects 1001 characters', () => {
    expect(errorsFor({ text: 'a'.repeat(1001) }).text).toMatch(/1000/)
  })

  it('measures after trimming surrounding whitespace', () => {
    expect(errorsFor({ text: `   ${'a'.repeat(19)}   ` }).text).toBeDefined()
    expect(errorsFor({ text: `   ${'a'.repeat(20)}   ` }).text).toBeUndefined()
  })

  it('counts Lithuanian letters as one character each', () => {
    // 20 letters, several multi-byte in UTF-8.
    expect(errorsFor({ text: 'ąčęėįšųūž'.repeat(2) + 'ab' }).text).toBeUndefined()
  })
})

describe('containsLink', () => {
  it.each([
    'Daugiau info http://example.com',
    'Žiūrėkite https://spam.example/akcija',
    'Apsilankykite www.pigu-pedikiuras.lt',
    'Rašykite pigu-pedikiuras.lt',
    'Mano parduotuvė: shop.example.com/sale',
    'PIGIAI.COM',
    'Rašykite jonas@gmail.com',
  ])('detects a link in %j', (text) => {
    expect(containsLink(text)).toBe(true)
  })

  it.each([
    'Labai rūpestinga specialistė, viską paaiškino. Ačiū!',
    'Procedūra truko 1.5 val. ir buvo neskausminga.',
    'Rekomenduoju, t.y. tikrai verta.Ačiū Linai',
    'Pvz. įaugęs nagas sugijo per 2 sav., d.d. dėkoju.',
    'Gera specialistė.Labai patiko, ateisiu ir vėl.',
    'Buvau 2026 m. gruodžio 3 d., viskas puiku.',
    'Lankiausi pas Veneta L. jau trečią kartą.',
  ])('does not flag ordinary Lithuanian text %j', (text) => {
    expect(containsLink(text)).toBe(false)
  })

  it('surfaces as a text error in validation', () => {
    expect(errorsFor({ text: 'Puiki specialistė, plačiau www.example.lt' }).text).toMatch(/nuorod/i)
  })
})

describe('validateReviewInput — required fields', () => {
  it('accepts a complete valid input', () => {
    const result = validateReviewInput(VALID)
    expect(result.ok).toBe(true)
  })

  it.each(['firstName', 'surname', 'email', 'text'] as const)('requires %s', (field) => {
    expect(errorsFor({ [field]: '   ' })[field]).toBeDefined()
  })

  it('requires a specialist', () => {
    expect(errorsFor({ practitioner: '' }).practitioner).toBeDefined()
    expect(errorsFor({ practitioner: null }).practitioner).toBeDefined()
  })

  it('rejects a malformed email', () => {
    expect(errorsFor({ email: 'ne-el-pastas' }).email).toBeDefined()
  })

  it('returns Lithuanian messages keyed by field', () => {
    const result = validateReviewInput({ ...VALID, firstName: '', text: '' })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(Object.keys(result.errors).sort()).toEqual(['firstName', 'text'])
    expect(result.errors.firstName).toMatch(/vard/i)
  })

  it('normalises the accepted value (trimmed, email lowercased)', () => {
    const result = validateReviewInput({
      ...VALID,
      firstName: '  Rūta ',
      surname: ' Žukauskienė ',
      email: '  Ruta@Example.COM ',
      text: `  ${VALID.text}  `,
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.value).toMatchObject({
      firstName: 'Rūta',
      surname: 'Žukauskienė',
      email: 'ruta@example.com',
      text: VALID.text,
    })
  })
})

describe('validateReviewInput — consents', () => {
  it('requires the publishing consent', () => {
    expect(errorsFor({ consentPublish: false }).consentPublish).toBeDefined()
  })

  it('requires the 18+/visit declaration', () => {
    expect(errorsFor({ consentDeclaration: false }).consentDeclaration).toBeDefined()
  })

  it('treats a missing (undefined) consent as not given', () => {
    const { consentPublish: _a, consentDeclaration: _b, ...rest } = VALID
    const result = validateReviewInput(rest as ReviewInput)
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors.consentPublish).toBeDefined()
    expect(result.errors.consentDeclaration).toBeDefined()
  })
})

describe('formatReviewerName — "Vardas P."', () => {
  it('formats first name + surname initial', () => {
    expect(formatReviewerName('Rūta', 'Mockienė')).toBe('Rūta M.')
  })

  it('keeps a Lithuanian diacritic initial (Ž → "Ž.")', () => {
    expect(formatReviewerName('Jonas', 'Žukauskas')).toBe('Jonas Ž.')
  })

  it('upper-cases a lower-case initial, including diacritics', () => {
    expect(formatReviewerName('aldona', 'šimkienė')).toBe('aldona Š.')
  })

  it('trims both parts', () => {
    expect(formatReviewerName('  Rūta ', '  mockienė ')).toBe('Rūta M.')
  })

  it('falls back to the first name alone when there is no surname', () => {
    expect(formatReviewerName('Rūta', '')).toBe('Rūta')
    expect(formatReviewerName('Rūta', null)).toBe('Rūta')
  })
})

describe('normaliseReviewEmail', () => {
  it('trims and lowercases', () => {
    expect(normaliseReviewEmail('  Ruta@Example.COM ')).toBe('ruta@example.com')
  })
})

describe('moderation rules (R4 #49)', () => {
  const removedAt = '2099-03-01T10:00:00.000Z'
  const at = (iso: string) => new Date(iso)

  it('recognises exactly the six grounds as removal reasons', () => {
    for (const r of ['fake', 'spam', 'offensive', 'unlawful', 'third_party_data', 'author_withdrawal'])
      expect(isRemovalReason(r)).toBe(true)
    for (const r of ['kita', 'other', '', null, undefined, 3, 'SPAM'])
      expect(isRemovalReason(r)).toBe(false)
  })

  it('keeps the restore window open until exactly 30 days after removal', () => {
    expect(isWithinRestoreWindow(removedAt, at('2099-03-01T10:00:00.000Z'))).toBe(true)
    expect(isWithinRestoreWindow(removedAt, at('2099-03-31T09:59:59.999Z'))).toBe(true)
    expect(isWithinRestoreWindow(removedAt, at('2099-03-31T10:00:00.000Z'))).toBe(false)
    expect(isWithinRestoreWindow(removedAt, at('2099-04-15T10:00:00.000Z'))).toBe(false)
  })

  it('treats a missing or invalid removedAt as outside the window', () => {
    expect(isWithinRestoreWindow(null, at(removedAt))).toBe(false)
    expect(isWithinRestoreWindow('not a date', at(removedAt))).toBe(false)
  })

  it('lets any admin moderate, except reviews about her own Specialistas', () => {
    expect(mayModerateReview({ role: 'admin', userId: 1, practitionerUserId: 2 })).toBe(true)
    expect(mayModerateReview({ role: 'admin', userId: 1, practitionerUserId: null })).toBe(true)
    expect(mayModerateReview({ role: 'admin', userId: 1, practitionerUserId: 1 })).toBe(false)
    expect(mayModerateReview({ role: 'admin', userId: '1', practitionerUserId: 1 })).toBe(false)
    expect(mayModerateReview({ role: 'staff', userId: 1, practitionerUserId: 2 })).toBe(false)
    expect(mayModerateReview({ role: undefined, userId: 1, practitionerUserId: 2 })).toBe(false)
  })
})
