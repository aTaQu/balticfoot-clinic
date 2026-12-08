import type { Payload } from 'payload'

/**
 * Vilnius seed — stub. The real Vilnius dataset (practitioners, services, clinic
 * settings, team bios) is specified in a later ticket (T9), which is blocked on
 * client-supplied content. Until then a fresh Vilnius DB seeds nothing, so it
 * boots empty rather than self-seeding Šiauliai data.
 */
export async function vilniusSeed(payload: Payload): Promise<void> {
  payload.logger.info('Vilnius seed: no dataset yet (pending T9) — nothing seeded')
}
