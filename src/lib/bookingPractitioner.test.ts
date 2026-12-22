import { describe, it, expect, vi } from 'vitest'
import type { PayloadRequest } from 'payload'
import {
  PRACTITIONER_REQUIRED_MESSAGE,
  defaultBookingPractitioner,
  validateBookingPractitioner,
} from './bookingPractitioner'

function reqWith(ids: number[]) {
  const find = vi.fn(async ({ limit }: { limit: number }) => ({
    docs: ids.slice(0, limit).map((id) => ({ id })),
  }))
  return { req: { payload: { find } } as unknown as PayloadRequest, find }
}

describe('defaultBookingPractitioner', () => {
  it('fills in the only active practitioner', async () => {
    const { req, find } = reqWith([3])
    expect(await defaultBookingPractitioner(req)).toBe(3)
    expect(find.mock.calls[0][0]).toMatchObject({
      collection: 'practitioners',
      where: { active: { equals: true } },
    })
  })

  it('leaves the choice to staff when there are several', async () => {
    expect(await defaultBookingPractitioner(reqWith([3, 4, 5]).req)).toBeUndefined()
  })

  it('fills in nothing when there are none', async () => {
    expect(await defaultBookingPractitioner(reqWith([]).req)).toBeUndefined()
  })
})

describe('validateBookingPractitioner', () => {
  it('accepts a chosen practitioner', () => {
    expect(validateBookingPractitioner(3, { operation: 'create', hasUser: true })).toBe(true)
  })

  it('refuses a create without one, logged in or not', () => {
    for (const empty of [undefined, null, '']) {
      for (const hasUser of [true, false]) {
        expect(validateBookingPractitioner(empty, { operation: 'create', hasUser })).toBe(
          PRACTITIONER_REQUIRED_MESSAGE,
        )
      }
    }
  })

  it('refuses clearing it on the edit form', () => {
    expect(validateBookingPractitioner(null, { operation: 'update', hasUser: true })).toBe(
      PRACTITIONER_REQUIRED_MESSAGE,
    )
  })

  it('lets system updates through, so such a booking can still be cancelled', () => {
    expect(validateBookingPractitioner(null, { operation: 'update', hasUser: false })).toBe(true)
  })
})
