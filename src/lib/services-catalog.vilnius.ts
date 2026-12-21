// Vilnius (PODOTORIUM) starting price list — the client's content doc of
// 2026-12-08, table "Paslaugos ir kainos", in the doc's order.
//
// SEED DATA ONLY. The admin (`services` collection) is the source of truth:
// the homepage "Paslaugos ir kainos" table and the booking wizard both read
// the database. The Vilnius seed creates a service from this list only when
// its slug is missing, and never overwrites an existing row, so prices edited
// in /admin survive every deploy. Editing a price here changes nothing on a
// live DB.
//
// Vilnius has ONE price per service. Šiauliai's per-specialist model
// (`services-catalog.ts`, Pas Venetą / Pas Liną) does not apply here.
//
// The doc's open-ended "nuo …" wording was dropped (David, 2026-12-21): the
// table shows "60 €" or, with `priceTo`/`durationTo` set in /admin, "60–80 €".
// `duration` is the doc's minimum ("nuo") where it gave one. `price` is what
// the client set in /admin on 2026-12-21 (six changed from the doc; snapshot in
// plans/vilnius-services-snapshot-2026-12-21.tsv), so a fresh seed matches.
//
// Slugs reuse the shared demo catalog's slugs wherever it is the same service,
// so the seed updated the live Vilnius rows in place instead of duplicating them.

export interface VilniusService {
  name: string
  slug: string
  /** Minutes — the booking slot length. */
  duration: number
  /** EUR. */
  price: number
  /** Printed after the price, e.g. "už nagą". */
  priceUnit?: string
  icon: string
}

export const VILNIUS_SERVICES: VilniusService[] = [
  { name: 'Pirminė podologo konsultacija', slug: 'konsultacija', duration: 30, price: 50, icon: 'heart' },
  { name: 'Prioritetinis vizitas esant skausmui', slug: 'skubioji-pagalba', duration: 30, price: 70, icon: 'activity' },
  { name: 'Higieninė pėdų priežiūra', slug: 'higienine-pedu-prieziura', duration: 60, price: 65, icon: 'smiley' },
  { name: 'Probleminių pėdų priežiūra', slug: 'medicininis-pedikiuras', duration: 120, price: 90, icon: 'heart' },
  { name: 'Hiperkeratozės priežiūra', slug: 'hiperkeratozes-prieziura', duration: 60, price: 70, icon: 'shield' },
  { name: 'Įtrūkusių kulnų priežiūra', slug: 'itrukusiu-kulnu-prieziura', duration: 60, price: 60, icon: 'coffee' },
  { name: 'Grybelio pažeistos odos valdymas', slug: 'grybelio-odos-valdymas', duration: 60, price: 60, icon: 'activity' },
  { name: 'Grybelio pažeistų nagų valdymas', slug: 'nagu-grybelio-gydymas', duration: 60, price: 50, icon: 'activity' },
  { name: 'Sustorėjusių nagų valdymas', slug: 'sustorejusiu-nagu-valdymas', duration: 60, price: 60, icon: 'shield' },
  { name: 'Kitos nagų būklės', slug: 'kitos-nagu-bukles', duration: 60, price: 60, icon: 'activity' },
  { name: 'Kitos odos būklės', slug: 'kitos-odos-bukles', duration: 60, price: 60, icon: 'activity' },
  { name: 'Hiperhidrozės valdymas', slug: 'hiperhidrozes-valdymas', duration: 60, price: 60, icon: 'activity' },
  { name: 'Nuospaudų šalinimas', slug: 'nuospaudu-salinimas', duration: 30, price: 50, icon: 'coffee' },
  { name: 'Karpų priežiūra', slug: 'karpu-prieziura', duration: 60, price: 50, icon: 'shield' },
  { name: 'Tvarstymas ir tamponavimas', slug: 'tvarstymas-tamponavimas', duration: 30, price: 25, icon: 'heart' },
  { name: 'Tvarstymas ir iškrovos kompensacijos', slug: 'tvarstymas-iskrovos-kompensacijos', duration: 30, price: 25, icon: 'heart' },
  { name: 'Įaugusio nago korekcija', slug: 'iaugusio-nago-gydymas', duration: 30, price: 60, priceUnit: 'už nagą', icon: 'shield' },
  { name: 'Traumuoto nago korekcija', slug: 'traumuoto-nago-korekcija', duration: 30, price: 60, priceUnit: 'už nagą', icon: 'shield' },
  { name: 'Korekcinės nagų sistemos', slug: 'korekcines-nagu-sistemos', duration: 40, price: 60, priceUnit: 'už nagą', icon: 'shield' },
  { name: 'Nago protezavimas', slug: 'nagu-protezavimas', duration: 40, price: 50, icon: 'smiley' },
]

/** Demo-catalog services Vilnius does not offer. The seed deactivated them once
 *  on the live Vilnius DB; reactivating one in /admin sticks. */
export const VILNIUS_RETIRED_SLUGS = ['higieninis-manikiuras', 'probleminiu-ranku-procedura']
