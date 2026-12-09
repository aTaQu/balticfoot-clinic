import { describe, it, expect } from 'vitest'
import { evaluateInlineCreate } from './clientPicker'
import type { ClientRecord } from './clients'

/**
 * Pure unit tests for the manual-booking picker's inline-create decision
 * (ticket #24 / T8). The matching/dedup rules themselves are covered in
 * `clients.test.ts`; here we assert the picker-specific composition: when a
 * create is allowed, and when typed details flag a possible duplicate.
 */

const directory: ClientRecord[] = [
  { id: 1, name: 'Jonas Jonaitis', phone: '+37060012345', email: 'jonas@example.lt' },
  { id: 2, name: 'Ona Onaitė', phone: null, email: 'ona@example.lt' },
  { id: 3, name: 'Petras Petraitis', phone: '+37061199999', email: null },
]

describe('evaluateInlineCreate — canCreate', () => {
  it('allows create with a name and a phone', () => {
    expect(evaluateInlineCreate({ name: 'Naujas', phone: '860055555' }, directory).canCreate).toBe(
      true,
    )
  })

  it('allows create with a name and an email', () => {
    expect(
      evaluateInlineCreate({ name: 'Naujas', email: 'naujas@example.lt' }, directory).canCreate,
    ).toBe(true)
  })

  it('rejects create with a name but no contact', () => {
    expect(evaluateInlineCreate({ name: 'Naujas' }, directory).canCreate).toBe(false)
  })

  it('rejects create with a contact but no name', () => {
    expect(evaluateInlineCreate({ phone: '860055555' }, directory).canCreate).toBe(false)
  })

  it('treats whitespace-only fields as empty', () => {
    expect(evaluateInlineCreate({ name: '   ', phone: '  ' }, directory).canCreate).toBe(false)
  })
})

describe('evaluateInlineCreate — duplicate hint', () => {
  it('flags an exact phone match (national vs international spelling)', () => {
    // '8 600 12345' national ≡ '+370 600 12345' international → same line.
    const { duplicate } = evaluateInlineCreate(
      { name: 'Kažkas Kitas', phone: '8 600 12345' },
      directory,
    )
    expect(duplicate?.id).toBe(1)
  })

  it('flags an exact email match when no phone is given', () => {
    const { duplicate } = evaluateInlineCreate({ name: 'Kažkas', email: 'ona@example.lt' }, directory)
    expect(duplicate?.id).toBe(2)
  })

  it('prefers a phone match over an email that points elsewhere (phone wins)', () => {
    const { duplicate } = evaluateInlineCreate(
      { name: 'X', phone: '+37061199999', email: 'ona@example.lt' },
      directory,
    )
    expect(duplicate?.id).toBe(3)
  })

  it('returns no duplicate for genuinely new contact details', () => {
    const { duplicate } = evaluateInlineCreate(
      { name: 'Visai Naujas', phone: '+37060099999', email: 'new@example.lt' },
      directory,
    )
    expect(duplicate).toBeNull()
  })

  it('does not dedup on name alone (same-name duplicates are allowed)', () => {
    const { duplicate } = evaluateInlineCreate({ name: 'Jonas Jonaitis' }, directory)
    expect(duplicate).toBeNull()
  })

  it('surfaces a duplicate even when the create is otherwise incomplete (no name)', () => {
    const { canCreate, duplicate } = evaluateInlineCreate({ phone: '+37060012345' }, directory)
    expect(canCreate).toBe(false)
    expect(duplicate?.id).toBe(1)
  })
})
