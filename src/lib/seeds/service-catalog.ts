import type { Payload } from 'payload'

/**
 * Shared demo service catalog + idempotent upsert loop.
 *
 * Extracted verbatim from the original Šiauliai seed so both clinics seed the
 * same generic podiatry catalog. Šiauliai keeps it as its live price list. (The
 * Vilnius seed used it as placeholder content (T9/#34) until Vilnius got its own
 * price list, `services-catalog.vilnius.ts`.) The data and the
 * upsert behaviour are unchanged from the inline version `siauliaiSeed` used, so
 * the Šiauliai seed output stays byte-identical.
 *
 * Upsert-by-slug: creates missing entries, updates
 * name/price/duration/icon/shortDescription on existing ones so the catalog
 * remains the source of truth. The long `description` is left to admin editing —
 * only set on create / when the catalog carries one.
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
 * Idempotently sync the service catalog into the `services` collection.
 * Verbatim copy of the loop that previously lived inline in `siauliaiSeed`.
 */
export async function seedServiceCatalog(payload: Payload): Promise<void> {
  let created = 0
  let updated = 0
  for (const service of serviceCatalog) {
    const existing = await payload.find({
      collection: 'services',
      where: { slug: { equals: service.slug } },
      limit: 1,
    })
    if (existing.totalDocs === 0) {
      await payload.create({ collection: 'services', data: service })
      created++
    } else {
      // Don't overwrite admin-edited long description if we don't have one.
      const { description, ...catalogFields } = service
      const data = description ? service : catalogFields
      await payload.update({
        collection: 'services',
        id: existing.docs[0].id,
        data,
      })
      updated++
    }
  }
  payload.logger.info(`Services synced: ${created} created, ${updated} updated`)
}
