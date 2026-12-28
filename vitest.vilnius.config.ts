import { defineConfig, mergeConfig } from 'vitest/config'
import base, { VILNIUS_TESTS } from './vitest.config'

/**
 * Integration tests that need the Vilnius profile (`*.vilnius-db.test.ts`).
 *
 * The profile is read once at boot and decides which collections exist, so one
 * test process can only be one clinic: the default run is Šiauliai, this one is
 * Vilnius. Point DATABASE_URI at a database of its own (`npm run test:vilnius`
 * does): the two profiles push different schemas and must not share one.
 */
const config = mergeConfig(base, defineConfig({ test: { env: { CLINIC_PROFILE: 'vilnius' } } }))
config.test!.include = [VILNIUS_TESTS]
config.test!.exclude = config.test!.exclude!.filter((p: string) => p !== VILNIUS_TESTS)

export default config
