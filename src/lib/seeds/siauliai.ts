import path from 'path'
import type { Payload } from 'payload'
import { seedPassword } from './seedPassword'
import { seedServiceCatalog } from './service-catalog'

/**
 * The Šiauliai Specialistai (map #37 / #39) — the review targets. Seeded as
 * `practitioners` rows keyed by name. They feed review groups ONLY: the homepage
 * "Mūsų komanda" section stays hardcoded in `About.tsx`, so a name or photo
 * change must be made in both places (accepted drift).
 *
 * `credentials`/`bio` are deliberately left empty — `About.tsx` still owns them.
 * `email` is the specialist's existing admin login, used to link `user`.
 */
export const SIAULIAI_SPECIALISTS: readonly {
  name: string
  title: string
  order: number
  email: string
  photoFile: string
  photoAlt: string
}[] = [
  {
    name: 'Veneta Liaudanskienė',
    title: 'Įkūrėja, podologė',
    order: 1,
    email: 'veneta@podologija-siauliai.lt',
    photoFile: 'Veneta.jpg',
    photoAlt: 'Veneta Liaudanskienė — Baltic Foot podologė',
  },
  {
    name: 'Lina Bagarauskienė',
    title: 'Podologijos specialistė',
    order: 2,
    email: 'lina@podologija-siauliai.lt',
    photoFile: 'Lina.jpg',
    photoAlt: 'Lina Bagarauskienė — Baltic Foot podologijos specialistė',
  },
]

// `practitioners` is registered on Šiauliai only since the reviews flag; the
// generated CollectionSlug type predates that, so calls are locally typed (same
// approach as the Vilnius seed).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const PRACTITIONERS = 'practitioners' as any
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyData = Record<string, any>

/** Find the media row for a specialist photo (by alt), uploading it if absent.
 *  Keyed on alt so a re-run — or a retry after a failed practitioner create —
 *  never uploads a duplicate. */
async function ensureSpecialistPhoto(
  payload: Payload,
  specialist: (typeof SIAULIAI_SPECIALISTS)[number],
): Promise<number | string> {
  const existing = await payload.find({
    collection: 'media',
    where: { alt: { equals: specialist.photoAlt } },
    limit: 1,
  })
  if (existing.totalDocs > 0) return existing.docs[0].id

  // process.cwd() is the app root (/app in the image, which ships public/; the
  // repo root in the devcontainer) — same reasoning as the Vilnius seed.
  const created = await payload.create({
    collection: 'media',
    data: { alt: specialist.photoAlt },
    filePath: path.join(process.cwd(), 'public', 'images', specialist.photoFile),
  })
  payload.logger.info(`Seeded specialist photo: ${specialist.photoFile}`)
  return created.id
}

/**
 * Idempotently create Veneta and Lina as Specialistai, keyed by name. An
 * existing row is never overwritten (the owner may have edited it in /admin);
 * the only update is backfilling an empty `user` link once the login exists.
 */
export async function seedSiauliaiSpecialists(payload: Payload): Promise<void> {
  for (const s of SIAULIAI_SPECIALISTS) {
    const login = await payload.find({
      collection: 'users',
      where: { email: { equals: s.email } },
      limit: 1,
    })
    const userId = login.totalDocs > 0 ? login.docs[0].id : null

    const existing = await payload.find({
      collection: PRACTITIONERS,
      where: { name: { equals: s.name } },
      depth: 0,
      limit: 1,
    })

    if (existing.totalDocs > 0) {
      const row = existing.docs[0] as AnyData
      if (!row.user && userId !== null) {
        await payload.update({
          collection: PRACTITIONERS,
          id: row.id,
          data: { user: userId } as AnyData,
        })
        payload.logger.info(`Linked specialist ${s.name} to login ${s.email}`)
      }
      continue
    }

    const photoId = await ensureSpecialistPhoto(payload, s)
    await payload.create({
      collection: PRACTITIONERS,
      data: {
        name: s.name,
        photo: photoId,
        title: s.title,
        order: s.order,
        active: true,
        user: userId,
      } as AnyData,
    })
    payload.logger.info(`Seeded specialist: ${s.name}`)
  }
}

/**
 * Šiauliai seed — the live clinic's initial dataset (admin users, ClinicSettings,
 * service catalog, Specialistai). The users/settings/services steps are extracted
 * verbatim from the original `onInit` body so a fresh Šiauliai DB seeds
 * identically to before. Idempotent, so re-running on every boot is safe; services
 * are written once and belong to the admin after that (see `seedServiceCatalog`).
 */
export async function siauliaiSeed(payload: Payload): Promise<void> {
  // ── Seed admin users ──────────────────────────────────────────────────────
  const existingUsers = await payload.find({ collection: 'users', limit: 1 })
  if (existingUsers.totalDocs === 0) {
    // Both before the first create: one login alone would stop the next boot
    // from seeding the other.
    const venetaPassword = seedPassword('SEED_VENETA_PASSWORD')
    const linaPassword = seedPassword('SEED_LINA_PASSWORD')
    await payload.create({
      collection: 'users',
      data: {
        name: 'Veneta Liaudanskienė',
        email: 'veneta@podologija-siauliai.lt',
        password: venetaPassword,
        role: 'admin',
      },
    })
    await payload.create({
      collection: 'users',
      data: {
        name: 'Lina',
        email: 'lina@podologija-siauliai.lt',
        password: linaPassword,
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
  // Once only: after the first run the admin owns the services and their prices.
  await seedServiceCatalog(payload)

  // ── Seed Specialistai (review targets) ────────────────────────────────────
  // Only when `practitioners` is registered (siauliai has `reviews` on). Runs
  // after users so the email-based `user` link can resolve on a fresh DB.
  // A failure here (e.g. an R2 upload hiccup) is logged, not thrown: onInit
  // runs on every live boot, and a missing review target must not crash-loop
  // the Šiauliai site. The next boot retries (the step is idempotent).
  if ((payload.collections as Record<string, unknown>)['practitioners']) {
    try {
      await seedSiauliaiSpecialists(payload)
    } catch (err) {
      payload.logger.error({ err }, 'Seeding Šiauliai specialists failed; will retry on next boot')
    }
  }
}
