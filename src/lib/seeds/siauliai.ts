import type { Payload } from 'payload'
import { seedServiceCatalog } from './service-catalog'

/**
 * Šiauliai seed — the live clinic's initial dataset (admin users, ClinicSettings,
 * service catalog). Extracted verbatim from the original `onInit` body so a fresh
 * Šiauliai DB seeds identically to today. Idempotent: it upserts, so re-running on
 * every boot is safe.
 */
export async function siauliaiSeed(payload: Payload): Promise<void> {
  // ── Seed admin users ──────────────────────────────────────────────────────
  const existingUsers = await payload.find({ collection: 'users', limit: 1 })
  if (existingUsers.totalDocs === 0) {
    await payload.create({
      collection: 'users',
      data: {
        name: 'Veneta Liaudanskienė',
        email: 'veneta@podologija-siauliai.lt',
        password: process.env.SEED_VENETA_PASSWORD || 'ChangeMe123!',
        role: 'admin',
      },
    })
    await payload.create({
      collection: 'users',
      data: {
        name: 'Lina',
        email: 'lina@podologija-siauliai.lt',
        password: process.env.SEED_LINA_PASSWORD || 'ChangeMe123!',
        role: 'admin',
      },
    })
    payload.logger.info('Seeded admin users: Veneta & Lina')
  }

  // ── Seed ClinicSettings ───────────────────────────────────────────────────
  const settings = await payload.findGlobal({ slug: 'clinic-settings' })
  if (!settings.clinicName) {
    await payload.updateGlobal({
      slug: 'clinic-settings',
      data: {
        clinicName: 'Baltic Foot',
        phone: '+370 699 80980',
        email: 'info@podologija-siauliai.lt',
        address: 'Šiauliai, Lietuva',
        workingHoursStart: '09:00',
        workingHoursEnd: '18:00',
        slotIntervalMinutes: '30',
        openDays: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'],
        notificationEmails: [
          { email: 'veneta@podologija-siauliai.lt' },
          { email: 'lina@podologija-siauliai.lt' },
        ],
      },
    })
    payload.logger.info('Seeded ClinicSettings')
  } else if (!settings.notificationEmails || settings.notificationEmails.length === 0) {
    // Backfill notificationEmails on existing ClinicSettings rows so the new
    // required field isn't empty after deploy.
    await payload.updateGlobal({
      slug: 'clinic-settings',
      data: {
        notificationEmails: [
          { email: 'veneta@podologija-siauliai.lt' },
          { email: 'lina@podologija-siauliai.lt' },
        ],
      },
    })
    payload.logger.info('Backfilled ClinicSettings.notificationEmails')
  }

  // ── Seed Services ─────────────────────────────────────────────────────────
  // Mirrors Veneta's price list. Upsert-by-slug, idempotent. The catalog data
  // and loop now live in the shared `service-catalog` module (reused by the
  // Vilnius demo seed); behaviour and output are unchanged.
  await seedServiceCatalog(payload)
}
