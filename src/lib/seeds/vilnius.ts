import path from 'path'
import type { Payload } from 'payload'
import { profiles } from '../profile'
import { VILNIUS_SERVICES } from '../services-catalog.vilnius'

/**
 * Vilnius seed — PODOTORIUM, real launch content.
 *
 * Started as the T9 (#34) demo dataset; now carries the client's content doc
 * (2026-12-08): the centre's contact details and hours, its own price list
 * (`services-catalog.vilnius.ts`) and its specialist, Lilija Piruška.
 *
 * Runs ONLY under the `vilnius` profile — `onInit` dispatches to
 * `profile.seed`, so this is a dead code path under `siauliai` and the live
 * Šiauliai clinic is untouched (the hard invariant of map #14).
 *
 * Idempotent: every step checks for existing rows, so re-running on every boot
 * is safe and never duplicates. On the already-seeded live Vilnius DB it also
 * replaces what the demo seed left behind, and nothing an admin changed:
 * - ClinicSettings: only while the phone is still the demo placeholder (proof
 *   nobody has edited the settings yet).
 * - Services: the price list is written once and never again: the admin owns
 *   prices (see `applyPriceList`).
 * - Practitioners: Lilija is added; the two fictional demo practitioners are
 *   deactivated (not deleted — any test booking keeps its reference).
 */

/** What the demo seed wrote into ClinicSettings.phone. */
const DEMO_PHONE = '+370 600 00000'

/** The fictional practitioners the demo seed created. */
const DEMO_PRACTITIONER_NAMES = ['Rūta Kazlauskienė', 'Tomas Petrauskas']

const WEEKDAYS: ('monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday')[] = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
]

/** Centre details from the client doc ("Kontaktai ir kaip mus rasti"). */
const CENTRE = {
  phone: '+370 645 68691',
  address: 'Linkmenų g. 13 (A2 korpusas), Vilnius',
  workingHoursStart: '08:00',
  workingHoursEnd: '19:00',
  openDays: WEEKDAYS,
}

/** Minimal valid Lexical rich-text value, one paragraph per string. */
function bioRichText(paragraphs: string[]) {
  return {
    root: {
      type: 'root',
      format: '',
      indent: 0,
      version: 1,
      direction: 'ltr' as const,
      children: paragraphs.map((text) => ({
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
      })),
    },
  }
}

/** The vilnius-only collections are absent from the siauliai-generated
 *  CollectionSlug type, so slug/data calls against them are locally typed. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyData = Record<string, any>
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const PRACTITIONERS = 'practitioners' as any
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const PRACTITIONER_SCHEDULES = 'practitioner-schedules' as any

/** The specialist, from the client doc ("Specialistė"). */
const LILIJA = {
  name: 'Lilija Piruška',
  title: 'Pėdų ir nagų priežiūros specialistė',
  photoFile: 'lilija-piruska.webp',
  photoAlt: 'Lilija Piruška, pėdų ir nagų priežiūros specialistė',
  bio: [
    'Esu Lilija, pėdų ir nagų priežiūros specialistė, turinti 8 metų darbo patirtį pėdų priežiūros srityje. Ypač domiuosi problemine pėdų ir nagų priežiūra, nuolat gilinu savo žinias ir tobulėju podologijos srityje.',
    'Savo darbe daug dėmesio skiriu kruopštumui, higienai, saugumui bei individualiems kiekvieno kliento poreikiams. Man svarbu ne tik kokybiškai atlikti procedūrą, bet ir sukurti jaukią, pasitikėjimu grįstą atmosferą, kurioje klientas jaustųsi išgirstas, suprastas ir galėtų drąsiai kalbėti apie savo pėdų problemas. Savo darbą atlieku su atsakomybe, nuoširdžiu rūpesčiu ir meile profesijai.',
    'Nuolat keliu kvalifikaciją mokymuose:',
  ],
  credentials: [
    'Podologijos pagrindai',
    'Nagų ligos ir jų prevencija',
    'Karpų priežiūra',
    'Hiperkeratozės, nuospaudų ir įtrūkusios pėdų odos priežiūra',
    'Šiuolaikinės pedikiūro technikos',
  ],
  order: 1,
}

async function seedClinicSettings(payload: Payload): Promise<void> {
  const site = profiles.vilnius.site
  const settings = await payload.findGlobal({ slug: 'clinic-settings' })

  if (!settings.clinicName) {
    await payload.updateGlobal({
      slug: 'clinic-settings',
      data: {
        clinicName: site.clinicName,
        ...CENTRE,
        email: 'info@podotorium.lt',
        slotIntervalMinutes: '30',
        notificationEmails: [{ email: 'balticfoot@gmail.com' }],
      },
    })
    payload.logger.info('Seeded Vilnius ClinicSettings')
    return
  }

  if (settings.phone === DEMO_PHONE) {
    await payload.updateGlobal({
      slug: 'clinic-settings',
      data: { clinicName: site.clinicName, ...CENTRE },
    })
    payload.logger.info('Replaced the demo Vilnius ClinicSettings with the centre details')
  }

  if (!settings.notificationEmails || settings.notificationEmails.length === 0) {
    await payload.updateGlobal({
      slug: 'clinic-settings',
      data: { notificationEmails: [{ email: 'balticfoot@gmail.com' }] },
    })
    payload.logger.info('Backfilled Vilnius ClinicSettings.notificationEmails')
  }
}

/**
 * Gift voucher defaults (spec #61), each only while empty. The payee, IBAN,
 * seller identity and valid-until date are deliberately NOT seeded: the owner
 * enters them in /admin, which is what makes the public page appear.
 */
async function seedGiftVoucherSettings(payload: Payload): Promise<void> {
  const { giftVouchers } = await payload.findGlobal({ slug: 'clinic-settings', depth: 0 })
  const amounts = giftVouchers?.amounts?.length ? null : [40, 60, 85].map((amount) => ({ amount }))
  const alertEmails = giftVouchers?.alertEmails?.length ? null : [{ email: 'info@balticfoot.lt' }]
  if (!amounts && !alertEmails) return

  await payload.updateGlobal({
    slug: 'clinic-settings',
    data: {
      giftVouchers: { ...giftVouchers, ...(amounts && { amounts }), ...(alertEmails && { alertEmails }) },
    },
  })
  payload.logger.info('Seeded Vilnius gift voucher defaults')
}

/**
 * Services: the admin owns them, so this runs once and never again.
 *
 * It writes the client's final price list (2026-12-29) while no service has a
 * `category` yet: on a fresh DB, and on the live one straight after the migration
 * that added the column. Services are matched by slug and updated in place, so
 * bookings stay attached to them; the ones she added are created. Every price,
 * time, name and place in the list is replaced; descriptions are left alone. In
 * one transaction, so it is all or nothing.
 *
 * Once a service has a category nothing here runs, so whatever the admin edits,
 * deactivates or deletes later stays that way.
 *
 * It replaces the earlier one-time steps (order and notes of 2026-12-21, options
 * of 2026-12-23), which are done on the live DB.
 */
export async function applyPriceList(payload: Payload): Promise<void> {
  const done = await payload.count({
    collection: 'services',
    where: { category: { exists: true } },
  })
  if (done.totalDocs > 0) return

  const transactionID = await payload.db.beginTransaction()
  const req = transactionID ? { transactionID } : undefined
  let created = 0
  try {
    for (const [i, { formerSlug, ...s }] of VILNIUS_SERVICES.entries()) {
      const data = {
        name: s.name,
        slug: s.slug,
        category: s.category ?? null,
        order: i + 1,
        price: s.price,
        priceFrom: s.priceFrom ?? false,
        priceTo: null,
        priceNote: s.priceNote ?? null,
        duration: s.duration,
        durationTo: null,
        options: s.options ?? [],
        optionsQuestion: s.optionsQuestion ?? null,
        active: true,
        ...(s.shortDescription ? { shortDescription: s.shortDescription } : {}),
      }
      const existing = await payload.find({
        collection: 'services',
        where: { slug: { in: formerSlug ? [s.slug, formerSlug] : [s.slug] } },
        limit: 1,
        depth: 0,
        req,
      })
      if (existing.docs.length > 0) {
        await payload.update({ collection: 'services', id: existing.docs[0].id, data, req })
      } else {
        await payload.create({ collection: 'services', data: { ...data, icon: s.icon }, req })
        created++
      }
    }
    if (transactionID) await payload.db.commitTransaction(transactionID)
  } catch (err) {
    if (transactionID) await payload.db.rollbackTransaction(transactionID)
    throw err
  }
  payload.logger.info(
    `Vilnius price list applied: ${VILNIUS_SERVICES.length} services, ${created} of them new`,
  )
}

/** Lilija + her weekly schedule; the demo practitioners deactivated. */
async function seedPractitioners(payload: Payload): Promise<void> {
  const existing = await payload.find({
    collection: PRACTITIONERS,
    where: { name: { equals: LILIJA.name } },
    limit: 1,
  })

  let practitionerId: number | string
  if (existing.totalDocs > 0) {
    // Never overwrite: the owner may have edited her card in /admin.
    practitionerId = existing.docs[0].id
  } else {
    // Keyed on alt, so a retry after a failed practitioner create never
    // uploads the photo twice.
    const photo = await payload.find({
      collection: 'media',
      where: { alt: { equals: LILIJA.photoAlt } },
      limit: 1,
    })
    const photoId =
      photo.totalDocs > 0
        ? photo.docs[0].id
        : (
            await payload.create({
              collection: 'media',
              data: { alt: LILIJA.photoAlt },
              // The Docker image ships public/; process.cwd() is the app root.
              filePath: path.join(process.cwd(), 'public', 'images', 'vilnius', LILIJA.photoFile),
            })
          ).id

    const created = await payload.create({
      collection: PRACTITIONERS,
      data: {
        name: LILIJA.name,
        photo: photoId,
        title: LILIJA.title,
        bio: bioRichText(LILIJA.bio),
        credentials: LILIJA.credentials.map((credential) => ({ credential })),
        order: LILIJA.order,
        active: true,
        excludedServices: [],
      } as AnyData,
    })
    practitionerId = created.id
    payload.logger.info(`Seeded practitioner: ${LILIJA.name}`)
  }

  // Weekly schedule: the centre's hours (I–V 08:00–19:00), only if she has none.
  const schedule = await payload.find({
    collection: PRACTITIONER_SCHEDULES,
    where: { practitioner: { equals: practitionerId } },
    limit: 1,
  })
  if (schedule.totalDocs === 0) {
    await payload.create({
      collection: PRACTITIONER_SCHEDULES,
      data: {
        practitioner: practitionerId,
        days: WEEKDAYS,
        startTime: CENTRE.workingHoursStart,
        endTime: CENTRE.workingHoursEnd,
      } as AnyData,
    })
    payload.logger.info(`Seeded weekly schedule for: ${LILIJA.name}`)
  }

  const demo = await payload.update({
    collection: PRACTITIONERS,
    where: { name: { in: DEMO_PRACTITIONER_NAMES }, active: { equals: true } } as AnyData,
    data: { active: false } as AnyData,
  })
  if (demo.docs.length > 0) {
    payload.logger.info(`Deactivated ${demo.docs.length} demo practitioner(s)`)
  }
}

export async function vilniusSeed(payload: Payload): Promise<void> {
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

  await seedClinicSettings(payload)
  await seedGiftVoucherSettings(payload)
  await applyPriceList(payload)

  // The photo upload goes to R2 on the live deploy. A failure there must not
  // crash-loop the site on boot; the step is idempotent, so the next boot
  // retries (same rule as the Šiauliai specialists).
  try {
    await seedPractitioners(payload)
  } catch (err) {
    payload.logger.error({ err }, 'Seeding Vilnius practitioners failed; will retry on next boot')
  }

  payload.logger.info('Vilnius seed complete')
}
