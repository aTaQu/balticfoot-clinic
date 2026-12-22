import type { Payload } from 'payload'

/**
 * Šiauliai service catalog: seed data for an empty DB, plus the one-time
 * backfill below. After that the admin owns `services`, prices included, and
 * nothing here is written again.
 *
 * (The Vilnius seed used this list as placeholder content (T9/#34) until Vilnius
 * got its own, `services-catalog.vilnius.ts`; that is why its test still
 * compares the two.)
 */
export const serviceCatalog = [
  // Veneta-only — kept in DB so /paslaugos/[slug] pages render.
  {
    name: 'Įaugusio nago korekcija',
    slug: 'iaugusio-nago-gydymas',
    price: 50,
    duration: 30,
    description:
      'Įaugusio nago gydymas Titano siūlo korekcijos metodu — minimaliai invazyvus, neskausmingas sprendimas be operacijos. Procedūra trunka apie 30 minučių, taikoma vienam nagui.',
    shortDescription: 'Įaugusio nago korekcija Titano siūlu be operacijos.',
    icon: 'shield',
    active: true,
  },
  {
    name: 'Nago protezavimas',
    slug: 'nagu-protezavimas',
    price: 40,
    duration: 60,
    description:
      'Prarastos ar pažeistos nago plokštelės atkūrimas estetinio nagų protezavimo metodu. Rezultatas — natūraliai atrodantis nagas, kuris apsaugo pirštą ir leidžia normaliai gyventi.',
    shortDescription: 'Pažeisto nago plokštelės atkūrimas.',
    icon: 'smiley',
    active: true,
  },
  // Bookable (Lina available — appear in widget).
  {
    name: 'Pirminė podologo konsultacija',
    slug: 'konsultacija',
    price: 35,
    duration: 30,
    shortDescription:
      'Pėdų ir nagų būklės įvertinimas, individualios priežiūros plano sudarymas.',
    icon: 'heart',
    active: true,
  },
  {
    name: 'Prioritetinis vizitas esant skausmui',
    slug: 'skubioji-pagalba',
    price: 60,
    duration: 30,
    shortDescription: 'Greitas priėmimas esant ūmiam pėdų ar nagų skausmui.',
    icon: 'activity',
    active: true,
  },
  {
    name: 'Higieninė pėdų priežiūra',
    slug: 'higienine-pedu-prieziura',
    price: 50,
    duration: 60,
    shortDescription:
      'Saugus aparatinis pedikiūras su odos šveitimu (skirta sveikų pėdų profilaktikai).',
    icon: 'smiley',
    active: true,
  },
  {
    name: 'Probleminių pėdų priežiūra',
    slug: 'medicininis-pedikiuras',
    price: 70,
    duration: 120,
    description:
      'Medicininis pedikiūras (dar vadinamas gydomuoju pedikiūru) — profesionali pėdų priežiūra specializuotais aparatais. Procedūra saugi ir tinkama diabetikams, vyresnio amžiaus pacientams bei visiems, kuriems rūpi pėdų sveikata Šiauliuose.',
    shortDescription: 'Gydomasis pedikiūras specializuotais aparatais.',
    icon: 'heart',
    active: true,
  },
  {
    name: 'Grybelio pažeistos odos valdymas',
    slug: 'grybelio-odos-valdymas',
    price: 50,
    duration: 60,
    icon: 'activity',
    active: true,
  },
  {
    name: 'Įtrūkusių kulnų priežiūra',
    slug: 'itrukusiu-kulnu-prieziura',
    price: 50,
    duration: 60,
    icon: 'coffee',
    active: true,
  },
  {
    name: 'Hiperkeratozės priežiūra',
    slug: 'hiperkeratozes-prieziura',
    price: 70,
    duration: 60,
    icon: 'shield',
    active: true,
  },
  {
    name: 'Nuospaudų šalinimas',
    slug: 'nuospaudu-salinimas',
    price: 40,
    duration: 90,
    description:
      'Profesionalus nuospaudų, mozolinių ir kietėjimų šalinimas Šiauliuose. Nustatome ir šaliname pėdų problemų priežastis, o ne vien simptomus — taip pasiekiamas ilgalaikis rezultatas.',
    shortDescription: 'Nuospaudų ir kietėjimų šalinimas.',
    icon: 'coffee',
    active: true,
  },
  {
    name: 'Karpų priežiūra',
    slug: 'karpu-prieziura',
    price: 40,
    duration: 60,
    icon: 'shield',
    active: true,
  },
  {
    name: 'Hiperhidrozės valdymas',
    slug: 'hiperhidrozes-valdymas',
    price: 50,
    duration: 60,
    icon: 'activity',
    active: true,
  },
  {
    name: 'Tvarstymas ir iškrovos kompensacijos',
    slug: 'tvarstymas-iskrovos-kompensacijos',
    price: 20,
    duration: 30,
    icon: 'heart',
    active: true,
  },
  {
    name: 'Kitos odos būklės',
    slug: 'kitos-odos-bukles',
    price: 50,
    duration: 60,
    icon: 'activity',
    active: true,
  },
  {
    name: 'Grybelio pažeistų nagų valdymas',
    slug: 'nagu-grybelio-gydymas',
    price: 60,
    duration: 60,
    description:
      'Profesionali nagų grybelio diagnostika ir klinikinės procedūros Šiauliuose. Kai vaistinės priemonės nebepadeda — specialisto pagalba yra efektyviausia. Gydome nagų grybelį saugiai ir efektyviai specializuotomis priemonėmis.',
    shortDescription: 'Profesionalus nagų grybelio gydymas klinikoje.',
    icon: 'activity',
    active: true,
  },
  {
    name: 'Sustorėjusių nagų valdymas',
    slug: 'sustorejusiu-nagu-valdymas',
    price: 50,
    duration: 60,
    shortDescription: 'Onichogrifozės korekcija (1 nagas).',
    icon: 'shield',
    active: true,
  },
  {
    name: 'Tvarstymas ir tamponavimas',
    slug: 'tvarstymas-tamponavimas',
    price: 20,
    duration: 30,
    icon: 'heart',
    active: true,
  },
  {
    name: 'Kitos nagų būklės',
    slug: 'kitos-nagu-bukles',
    price: 50,
    duration: 60,
    icon: 'activity',
    active: true,
  },
  {
    name: 'Higieninis manikiūras su odos šveitimu',
    slug: 'higieninis-manikiuras',
    price: 25,
    duration: 30,
    icon: 'smiley',
    active: true,
  },
  {
    name: 'Probleminių rankų procedūra',
    slug: 'probleminiu-ranku-procedura',
    price: 40,
    duration: 60,
    icon: 'heart',
    active: true,
  },
]

/**
 * On the price list since launch, but never in the DB. All three are done by
 * Veneta only, so `VENETA_ONLY_SLUGS` keeps them out of the booking wizard.
 * The durations are placeholders for staff-made bookings: no page prints them.
 */
export const phoneOnlyServices = [
  {
    name: 'Vizitas į namus',
    slug: 'vizitas-i-namus',
    price: 150,
    duration: 60,
    shortDescription:
      'Profesionali pėdų priežiūra Jūsų namuose, kai apsilankymas klinikoje yra apsunkintas.',
    icon: 'heart',
    active: true,
  },
  {
    name: 'Traumuoto nago korekcija',
    slug: 'traumuoto-nago-korekcija',
    price: 50,
    duration: 30,
    icon: 'shield',
    active: true,
  },
  {
    name: 'Korekcinės nagų sistemos',
    slug: 'korekcines-nagu-sistemos',
    price: 40,
    duration: 30,
    icon: 'shield',
    active: true,
  },
]

/** What the price list printed around each price while it was still in code. */
export const priceListLabels: Record<
  string,
  { priceVeneta?: number; priceFrom?: boolean; priceNote?: string }
> = {
  'skubioji-pagalba': { priceFrom: true },
  'vizitas-i-namus': { priceFrom: true },
  'higienine-pedu-prieziura': { priceVeneta: 70 },
  'medicininis-pedikiuras': { priceVeneta: 120 },
  'grybelio-odos-valdymas': { priceVeneta: 100 },
  'itrukusiu-kulnu-prieziura': { priceVeneta: 100 },
  'hiperkeratozes-prieziura': { priceVeneta: 100 },
  'nuospaudu-salinimas': { priceFrom: true },
  'karpu-prieziura': { priceFrom: true },
  'hiperhidrozes-valdymas': { priceFrom: true },
  'tvarstymas-iskrovos-kompensacijos': { priceFrom: true },
  'kitos-odos-bukles': { priceFrom: true },
  'nagu-grybelio-gydymas': { priceFrom: true },
  'sustorejusiu-nagu-valdymas': { priceFrom: true, priceNote: '/ 1 nagas' },
  'iaugusio-nago-gydymas': { priceFrom: true, priceNote: '/ 1 nagas' },
  'traumuoto-nago-korekcija': { priceFrom: true, priceNote: '/ 1 nagas' },
  'korekcines-nagu-sistemos': { priceFrom: true, priceNote: '/ 1 nagas' },
  'tvarstymas-tamponavimas': { priceFrom: true },
  'nagu-protezavimas': { priceFrom: true },
  'kitos-nagu-bukles': { priceFrom: true },
  'probleminiu-ranku-procedura': { priceFrom: true },
}

const SEEDED_SERVICES = [...serviceCatalog, ...phoneOnlyServices].map((s, i) => ({
  ...s,
  ...priceListLabels[s.slug],
  order: i + 1,
}))

/**
 * Seed `services` once, then leave them to the admin.
 *
 * - Any service has an `order`: already seeded, nothing is written.
 * - Empty table: the whole catalog is created.
 * - Rows from before 2026-12-22 (no `order` anywhere): one-time backfill. It
 *   adds what the price list used to print from code (Veneta's price, "nuo",
 *   the note) and the three phone-only services. Name, price, duration and
 *   `active` stay as they are in the admin.
 *
 * `order` is only the "done" marker here (Šiauliai's list order lives in
 * `services-catalog.ts`), so it is written last: a backfill cut short by a crash
 * runs again in full on the next boot.
 */
export async function seedServiceCatalog(payload: Payload): Promise<void> {
  const seeded = await payload.count({
    collection: 'services',
    where: { order: { exists: true } },
  })
  if (seeded.totalDocs > 0) return

  const existing = await payload.find({ collection: 'services', limit: 0, pagination: false })
  const idBySlug = new Map(existing.docs.map((s) => [s.slug, s.id]))
  const phoneOnly = new Set(phoneOnlyServices.map((s) => s.slug))

  for (const { order: _order, ...service } of SEEDED_SERVICES) {
    const id = idBySlug.get(service.slug)
    const labels = priceListLabels[service.slug]
    if (id !== undefined) {
      if (labels) await payload.update({ collection: 'services', id, data: labels })
    } else if (existing.docs.length === 0 || phoneOnly.has(service.slug)) {
      const created = await payload.create({ collection: 'services', data: service })
      idBySlug.set(service.slug, created.id)
    }
  }
  for (const { slug, order } of SEEDED_SERVICES) {
    const id = idBySlug.get(slug)
    if (id !== undefined) await payload.update({ collection: 'services', id, data: { order } })
  }
  payload.logger.info(
    existing.docs.length === 0 ? 'Services seeded' : 'Services backfilled with price list labels',
  )
}
