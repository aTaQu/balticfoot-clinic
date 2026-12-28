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
// `price` is what the client set in /admin on 2026-12-21 (six changed from the
// doc; snapshot in plans/vilnius-services-snapshot-2026-12-21.tsv), and
// `priceFrom` / `priceNote` carry her price request of the same day
// (plans/vilnius-client-price-request-2026-12-21.md) plus the doc's "nuo … už
// nagą" on the rows she left unchanged. The one-time backfill in the seed writes
// them to the live rows. `duration` is the doc's minimum where it said "nuo";
// duration "nuo" was dropped (David, 2026-12-21).
//
// Slugs reuse the shared demo catalog's slugs wherever it is the same service,
// so the seed updated the live Vilnius rows in place instead of duplicating them.

// `options` are the client's prices and times by nail count of 2026-12-23. The
// upper end of each time range is what gets reserved, at her request. Not in her
// message, worked out from it: correction systems for 2+ nails (60 € and 30–45
// min for each nail), and "už nagą" for two big nails or thumbs, where she gave
// a time but no price for the pair.

import type { ServiceOption } from './serviceOptions'

export interface VilniusService {
  name: string
  slug: string
  /** Minutes — the booking slot length. */
  duration: number
  /** EUR. */
  price: number
  /** Show "nuo 60 €". */
  priceFrom?: boolean
  /** Printed under the price, e.g. "už nagą". */
  priceNote?: string
  icon: string
  /** Prices by nail count or size; `price`/`duration` then mirror the first. */
  options?: ServiceOption[]
  optionsQuestion?: string
}

export const VILNIUS_SERVICES: VilniusService[] = [
  { name: 'Pirminė podologo konsultacija', slug: 'konsultacija', duration: 30, price: 50, priceNote: 'įskaičiuojama į procedūros kainą, jei procedūra atliekama tą patį vizitą', icon: 'heart' },
  { name: 'Prioritetinis vizitas esant skausmui', slug: 'skubioji-pagalba', duration: 30, price: 70, icon: 'activity' },
  { name: 'Higieninė pėdų priežiūra', slug: 'higienine-pedu-prieziura', duration: 60, price: 65, icon: 'smiley' },
  { name: 'Probleminių pėdų priežiūra', slug: 'medicininis-pedikiuras', duration: 120, price: 90, icon: 'heart' },
  { name: 'Hiperkeratozės priežiūra', slug: 'hiperkeratozes-prieziura', duration: 60, price: 70, icon: 'shield' },
  { name: 'Įtrūkusių kulnų priežiūra', slug: 'itrukusiu-kulnu-prieziura', duration: 60, price: 60, icon: 'coffee' },
  { name: 'Grybelio pažeistos odos valdymas', slug: 'grybelio-odos-valdymas', duration: 60, price: 60, icon: 'activity' },
  {
    name: 'Grybelio pažeistų nagų valdymas', slug: 'nagu-grybelio-gydymas', duration: 40, price: 60, icon: 'activity',
    options: [
      { label: '1–2 nagai', price: 60, priceFrom: true, durationFrom: 30, duration: 40 },
      { label: '3 ir daugiau nagų', price: 80, durationFrom: 50, duration: 60 },
    ],
  },
  {
    name: 'Sustorėjusių nagų valdymas', slug: 'sustorejusiu-nagu-valdymas', duration: 30, price: 50, icon: 'shield',
    optionsQuestion: 'Kokius nagus reikia tvarkyti?',
    options: [
      { label: 'Mažas nagas', price: 50, duration: 30 },
      { label: 'Didelis nagas', price: 100, duration: 30 },
      { label: '2 dideli nagai', price: 100, priceNote: 'už nagą', duration: 60 },
    ],
  },
  { name: 'Kitos nagų būklės', slug: 'kitos-nagu-bukles', duration: 60, price: 60, icon: 'activity' },
  { name: 'Kitos odos būklės', slug: 'kitos-odos-bukles', duration: 60, price: 60, icon: 'activity' },
  { name: 'Hiperhidrozės valdymas', slug: 'hiperhidrozes-valdymas', duration: 60, price: 60, icon: 'activity' },
  { name: 'Nuospaudų šalinimas', slug: 'nuospaudu-salinimas', duration: 30, price: 50, icon: 'coffee' },
  { name: 'Karpų priežiūra', slug: 'karpu-prieziura', duration: 60, price: 50, icon: 'shield' },
  { name: 'Tvarstymas ir tamponavimas', slug: 'tvarstymas-tamponavimas', duration: 30, price: 25, icon: 'heart' },
  { name: 'Tvarstymas ir iškrovos kompensacijos', slug: 'tvarstymas-iskrovos-kompensacijos', duration: 30, price: 25, icon: 'heart' },
  {
    name: 'Įaugusio nago korekcija', slug: 'iaugusio-nago-gydymas', duration: 40, price: 60, icon: 'shield',
    options: [
      { label: '1 nagas', price: 60, priceFrom: true, durationFrom: 15, duration: 40 },
      { label: '2 nagai', price: 100, durationFrom: 30, duration: 50 },
      { label: '3–4 nagai', price: 120, priceTo: 140, durationFrom: 60, duration: 80 },
    ],
  },
  {
    name: 'Traumuoto nago korekcija', slug: 'traumuoto-nago-korekcija', duration: 45, price: 60, icon: 'shield',
    options: [
      { label: '1 nagas', price: 60, priceFrom: true, durationFrom: 40, duration: 45 },
      { label: '2 nagai', price: 100, duration: 60 },
      { label: '3 ir daugiau nagų', price: 120, priceTo: 150, duration: 90 },
    ],
  },
  {
    name: 'Korekcinės nagų sistemos', slug: 'korekcines-nagu-sistemos', duration: 45, price: 60, icon: 'shield',
    options: [
      { label: '1 nagas', price: 60, durationFrom: 30, duration: 45 },
      { label: '2 nagai', price: 120, durationFrom: 60, duration: 90 },
      { label: '3 nagai', price: 180, durationFrom: 90, duration: 135 },
      { label: '4 ir daugiau nagų', price: 240, priceFrom: true, durationFrom: 120, duration: 180 },
    ],
  },
  {
    name: 'Nago protezavimas', slug: 'nagu-protezavimas', duration: 15, price: 40, icon: 'smiley',
    optionsQuestion: 'Kokius nagus reikia protezuoti?',
    options: [
      { label: 'Mažas nagas', price: 40, duration: 15 },
      { label: 'Nykštys', price: 70, duration: 30 },
      { label: '2 nykščiai', price: 70, priceNote: 'už nagą', durationFrom: 45, duration: 60 },
    ],
  },
]

/** Demo-catalog services Vilnius does not offer. The seed deactivated them once
 *  on the live Vilnius DB; reactivating one in /admin sticks. */
export const VILNIUS_RETIRED_SLUGS = ['higieninis-manikiuras', 'probleminiu-ranku-procedura']
