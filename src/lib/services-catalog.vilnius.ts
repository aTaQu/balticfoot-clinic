// Vilnius (PODOTORIUM) price list — the client's content doc of 2026-12-08,
// table "Paslaugos ir kainos", in the doc's order.
//
// One source for both consumers, so they can't drift:
// - the homepage "Paslaugos ir kainos" table renders `durationLabel` /
//   `priceLabel` verbatim (they carry the doc's "nuo …" / "už nagą");
// - the Vilnius seed upserts `duration` / `price` (plain numbers, the floor of
//   each range) into the Payload `services` collection that the booking
//   wizard reads.
//
// Vilnius has ONE price per service. Šiauliai's per-specialist model
// (`services-catalog.ts`, Pas Venetą / Pas Liną) does not apply here.
//
// Slugs reuse the shared demo catalog's slugs wherever it is the same service,
// so the seed updates the live Vilnius rows in place instead of duplicating them.

export interface VilniusService {
  name: string
  slug: string
  /** Minutes — the booking slot length (the minimum where the doc says "nuo"). */
  duration: number
  /** EUR — shown by the booking wizard (the minimum where the doc says "nuo"). */
  price: number
  /** As printed in the doc's table. */
  durationLabel: string
  /** As printed in the doc's table. */
  priceLabel: string
  icon: string
}

export const VILNIUS_SERVICES: VilniusService[] = [
  { name: 'Pirminė podologo konsultacija', slug: 'konsultacija', duration: 30, price: 40, durationLabel: '30 min', priceLabel: '40 €', icon: 'heart' },
  { name: 'Prioritetinis vizitas esant skausmui', slug: 'skubioji-pagalba', duration: 30, price: 70, durationLabel: '30 min', priceLabel: '70 €', icon: 'activity' },
  { name: 'Higieninė pėdų priežiūra', slug: 'higienine-pedu-prieziura', duration: 60, price: 60, durationLabel: '1 h', priceLabel: '60 €', icon: 'smiley' },
  { name: 'Probleminių pėdų priežiūra', slug: 'medicininis-pedikiuras', duration: 120, price: 85, durationLabel: '2 h', priceLabel: '85 €', icon: 'heart' },
  { name: 'Hiperkeratozės priežiūra', slug: 'hiperkeratozes-prieziura', duration: 60, price: 85, durationLabel: '1 h', priceLabel: '85 €', icon: 'shield' },
  { name: 'Įtrūkusių kulnų priežiūra', slug: 'itrukusiu-kulnu-prieziura', duration: 60, price: 60, durationLabel: '1 h', priceLabel: '60 €', icon: 'coffee' },
  { name: 'Grybelio pažeistos odos valdymas', slug: 'grybelio-odos-valdymas', duration: 60, price: 60, durationLabel: '1 h', priceLabel: '60 €', icon: 'activity' },
  { name: 'Grybelio pažeistų nagų valdymas', slug: 'nagu-grybelio-gydymas', duration: 60, price: 70, durationLabel: '1 h', priceLabel: '70 €', icon: 'activity' },
  { name: 'Sustorėjusių nagų valdymas', slug: 'sustorejusiu-nagu-valdymas', duration: 60, price: 60, durationLabel: '1 h', priceLabel: '60 €', icon: 'shield' },
  { name: 'Kitos nagų būklės', slug: 'kitos-nagu-bukles', duration: 60, price: 60, durationLabel: '1 h', priceLabel: '60 €', icon: 'activity' },
  { name: 'Kitos odos būklės', slug: 'kitos-odos-bukles', duration: 60, price: 60, durationLabel: '1 h', priceLabel: '60 €', icon: 'activity' },
  { name: 'Hiperhidrozės valdymas', slug: 'hiperhidrozes-valdymas', duration: 60, price: 60, durationLabel: '1 h', priceLabel: '60 €', icon: 'activity' },
  { name: 'Nuospaudų šalinimas', slug: 'nuospaudu-salinimas', duration: 30, price: 50, durationLabel: 'nuo 30 min', priceLabel: '50 €', icon: 'coffee' },
  { name: 'Karpų priežiūra', slug: 'karpu-prieziura', duration: 60, price: 50, durationLabel: '1 h', priceLabel: '50 €', icon: 'shield' },
  { name: 'Tvarstymas ir tamponavimas', slug: 'tvarstymas-tamponavimas', duration: 30, price: 25, durationLabel: '30 min', priceLabel: '25 €', icon: 'heart' },
  { name: 'Tvarstymas ir iškrovos kompensacijos', slug: 'tvarstymas-iskrovos-kompensacijos', duration: 30, price: 25, durationLabel: '30 min', priceLabel: '25 €', icon: 'heart' },
  { name: 'Įaugusio nago korekcija', slug: 'iaugusio-nago-gydymas', duration: 30, price: 60, durationLabel: 'nuo 30 min', priceLabel: 'nuo 60 € už nagą', icon: 'shield' },
  { name: 'Traumuoto nago korekcija', slug: 'traumuoto-nago-korekcija', duration: 30, price: 60, durationLabel: 'nuo 30 min', priceLabel: 'nuo 60 € už nagą', icon: 'shield' },
  { name: 'Korekcinės nagų sistemos', slug: 'korekcines-nagu-sistemos', duration: 40, price: 50, durationLabel: 'nuo 40 min', priceLabel: 'nuo 50 € už nagą', icon: 'shield' },
  { name: 'Nago protezavimas', slug: 'nagu-protezavimas', duration: 40, price: 50, durationLabel: 'nuo 40 min', priceLabel: 'nuo 50 €', icon: 'smiley' },
]

/** Demo-catalog services Vilnius does not offer. The seed deactivates them on
 *  an existing Vilnius DB (only these: a service staff add in /admin is never
 *  touched). */
export const VILNIUS_RETIRED_SLUGS = ['higieninis-manikiuras', 'probleminiu-ranku-procedura']
