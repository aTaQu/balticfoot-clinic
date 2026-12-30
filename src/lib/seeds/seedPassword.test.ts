import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Payload } from 'payload'
import { seedPassword } from './seedPassword'
import { siauliaiSeed } from './siauliai'
import { vilniusSeed } from './vilnius'

/** A Payload whose users table is empty: the only state in which logins are seeded. */
function emptyDatabase() {
  const create = vi.fn()
  const payload = {
    find: vi.fn().mockResolvedValue({ totalDocs: 0, docs: [] }),
    create,
    logger: { info: vi.fn(), error: vi.fn() },
  } as unknown as Payload
  return { payload, create }
}

describe('seedPassword', () => {
  it('returns the variable when it is set', () => {
    const env = { NODE_ENV: 'production', SEED_X_PASSWORD: 'from-env' }
    expect(seedPassword('SEED_X_PASSWORD', env)).toBe('from-env')
  })

  it('throws in production when the variable is missing or empty', () => {
    expect(() => seedPassword('SEED_X_PASSWORD', { NODE_ENV: 'production' })).toThrow(
      /SEED_X_PASSWORD/,
    )
    expect(() =>
      seedPassword('SEED_X_PASSWORD', { NODE_ENV: 'production', SEED_X_PASSWORD: '' }),
    ).toThrow(/SEED_X_PASSWORD/)
  })

  it('falls back to a local default outside production', () => {
    expect(seedPassword('SEED_X_PASSWORD', { NODE_ENV: 'development' })).toBeTruthy()
  })
})

describe('seeding an empty production database without passwords', () => {
  beforeEach(() => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('SEED_VENETA_PASSWORD', undefined)
    vi.stubEnv('SEED_LINA_PASSWORD', undefined)
    vi.stubEnv('SEED_VILNIUS_ADMIN_PASSWORD', undefined)
  })
  afterEach(() => vi.unstubAllEnvs())

  it('Vilnius: fails before creating anything', async () => {
    const { payload, create } = emptyDatabase()
    await expect(vilniusSeed(payload)).rejects.toThrow(/SEED_VILNIUS_ADMIN_PASSWORD/)
    expect(create).not.toHaveBeenCalled()
  })

  // One login without the other would stick: the next boot finds a user and
  // skips the step.
  it('Šiauliai: creates neither login when only one password is set', async () => {
    vi.stubEnv('SEED_VENETA_PASSWORD', 'set')
    const { payload, create } = emptyDatabase()
    await expect(siauliaiSeed(payload)).rejects.toThrow(/SEED_LINA_PASSWORD/)
    expect(create).not.toHaveBeenCalled()
  })
})
