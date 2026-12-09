import path from 'path'
import type { Payload } from 'payload'
import { profiles } from '../profile'
import { seedServiceCatalog } from './service-catalog'

/**
 * Vilnius seed — DEMO dataset (T9 / #34).
 *
 * Stands up a working demo clinic on a fresh Vilnius DB: an admin login, clinic
 * settings, the shared podiatry service catalog (reused from Šiauliai as
 * placeholder content), two demo practitioners with a shared placeholder photo,
 * and a recurring weekly schedule each so the public booking calendar has
 * bookable slots.
 *
 * Runs ONLY under the `vilnius` profile — `onInit` dispatches to
 * `profile.seed`, so this is a dead code path under `siauliai` and the live
 * Šiauliai clinic is untouched (the hard invariant of map #14).
 *
 * All content is placeholder, changeable in `/admin`. Idempotent: every step
 * checks for existing rows (or upserts), so re-running on every boot is safe and
 * never duplicates.
 */

const PLACEHOLDER_PHOTO_ALT = 'Specialisto nuotraukos vietaženklis (demo)'

/** Minimal valid Lexical rich-text value wrapping a single paragraph. */
function bioRichText(text: string) {
  return {
    root: {
      type: 'root',
      format: '',
      indent: 0,
      version: 1,
      direction: 'ltr' as const,
      children: [
        {
          type: 'paragraph',
          format: '',
          indent: 0,
          version: 1,
          direction: 'ltr' as const,
          textFormat: 0,
          textStyle: '',
          children: [
            {
              type: 'text',
              text,
              format: 0,
              detail: 0,
              mode: 'normal',
              style: '',
              version: 1,
            },
          ],
        },
      ],
    },
  }
}

/** The vilnius-only collections are absent from the siauliai-generated
 *  CollectionSlug type, so slug/data calls against them are locally typed. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyData = Record<string, any>

const demoPractitioners: {
  name: string
  title: string
  bio: string
  credentials: string[]
  order: number
}[] = [
  {
    name: 'Rūta Kazlauskienė',
    title: 'Įkūrėja, podologė',
    bio: 'Daugiau nei dešimties metų patirtis podologijoje. Specializuojasi įaugusių nagų korekcijoje ir diabetinės pėdos priežiūroje, kiekvienam pacientui skiria individualų dėmesį.',
    credentials: [
      'Sertifikuota podologė',
      'Įaugusių nagų korekcija',
      'Diabetinės pėdos priežiūra',
    ],
    order: 1,
  },
  {
    name: 'Tomas Petrauskas',
    title: 'Podologas',
    bio: 'Podologas, besidomintis moderniais pėdų priežiūros metodais. Atlieka medicininį pedikiūrą bei grybelinių pažeidimų gydymą saugiai ir kruopščiai.',
    credentials: [
      'Sertifikuotas podologas',
      'Medicininis pedikiūras',
      'Grybelinių pažeidimų gydymas',
    ],
    order: 2,
  },
]

export async function vilniusSeed(payload: Payload): Promise<void> {
  const site = profiles.vilnius.site

  // ── Seed admin user ───────────────────────────────────────────────────────
  // The owner-requested Vilnius admin login. Password from env (never
  // hardcoded), matching the Šiauliai seed pattern; default is a throwaway the
  // owner changes in /admin on first login.
  const existingUsers = await payload.find({ collection: 'users', limit: 1 })
  if (existingUsers.totalDocs === 0) {
    await payload.create({
      collection: 'users',
      data: {
        name: 'Baltic Foot',
        email: 'balticfoot@gmail.com',
        password: process.env.SEED_VILNIUS_ADMIN_PASSWORD || 'ChangeMe123!',
        role: 'admin',
      },
    })
    payload.logger.info('Seeded Vilnius admin user: balticfoot@gmail.com')
  }

  // ── Seed ClinicSettings ───────────────────────────────────────────────────
  const settings = await payload.findGlobal({ slug: 'clinic-settings' })
  if (!settings.clinicName) {
    await payload.updateGlobal({
      slug: 'clinic-settings',
      data: {
        clinicName: site.clinicName,
        // Placeholder Vilnius contact details — changeable in /admin.
        phone: '+370 600 00000',
        email: 'info@podologija-vilnius.lt',
        address: 'Vilnius, Lietuva',
        workingHoursStart: '09:00',
        workingHoursEnd: '18:00',
        slotIntervalMinutes: '30',
        openDays: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'],
        notificationEmails: [{ email: 'balticfoot@gmail.com' }],
      },
    })
    payload.logger.info('Seeded Vilnius ClinicSettings')
  } else if (!settings.notificationEmails || settings.notificationEmails.length === 0) {
    await payload.updateGlobal({
      slug: 'clinic-settings',
      data: { notificationEmails: [{ email: 'balticfoot@gmail.com' }] },
    })
    payload.logger.info('Backfilled Vilnius ClinicSettings.notificationEmails')
  }

  // ── Seed Services ─────────────────────────────────────────────────────────
  // Shared demo catalog (reused from Šiauliai); idempotent upsert-by-slug.
  await seedServiceCatalog(payload)

  // ── Seed placeholder practitioner photo ───────────────────────────────────
  // Practitioners.photo is required (relationship → media). A single committed
  // placeholder SVG is uploaded once and shared by every demo practitioner.
  // Resolved via process.cwd() (the app root /app at runtime, repo root in the
  // devcontainer) because src/ is copied into the production image but the
  // module's own import.meta.url points into the bundled .next output, where the
  // asset is not present.
  let placeholderPhotoId: number | string
  const existingPhoto = await payload.find({
    collection: 'media',
    where: { alt: { equals: PLACEHOLDER_PHOTO_ALT } },
    limit: 1,
  })
  if (existingPhoto.totalDocs > 0) {
    placeholderPhotoId = existingPhoto.docs[0].id
  } else {
    const placeholderPath = path.join(
      process.cwd(),
      'src',
      'lib',
      'seeds',
      'assets',
      'practitioner-placeholder.svg',
    )
    const created = await payload.create({
      collection: 'media',
      data: { alt: PLACEHOLDER_PHOTO_ALT },
      filePath: placeholderPath,
    })
    placeholderPhotoId = created.id
    payload.logger.info('Seeded placeholder practitioner photo')
  }

  // ── Seed practitioners + their weekly schedules ───────────────────────────
  // Idempotent per practitioner (keyed by name) and per schedule (one band per
  // practitioner). A Pirm–Penkt 09:00–17:00 band gives the public booking
  // calendar bookable slots out of the box (grafikas mode).
  for (const p of demoPractitioners) {
    const existing = await payload.find({
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      collection: 'practitioners' as any,
      where: { name: { equals: p.name } },
      limit: 1,
    })

    let practitionerId: number | string
    if (existing.totalDocs > 0) {
      practitionerId = existing.docs[0].id
    } else {
      const createdPractitioner = await payload.create({
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        collection: 'practitioners' as any,
        data: {
          name: p.name,
          photo: placeholderPhotoId,
          title: p.title,
          bio: bioRichText(p.bio),
          credentials: p.credentials.map((credential) => ({ credential })),
          order: p.order,
          active: true,
          excludedServices: [],
        } as AnyData,
      })
      practitionerId = createdPractitioner.id
      payload.logger.info(`Seeded practitioner: ${p.name}`)
    }

    // Weekly schedule band — only if this practitioner has none yet.
    const existingSchedule = await payload.find({
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      collection: 'practitioner-schedules' as any,
      where: { practitioner: { equals: practitionerId } },
      limit: 1,
    })
    if (existingSchedule.totalDocs === 0) {
      await payload.create({
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        collection: 'practitioner-schedules' as any,
        data: {
          practitioner: practitionerId,
          days: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'],
          startTime: '09:00',
          endTime: '17:00',
        } as AnyData,
      })
      payload.logger.info(`Seeded weekly schedule for: ${p.name}`)
    }
  }

  payload.logger.info('Vilnius demo seed complete')
}
