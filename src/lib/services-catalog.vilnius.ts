// Vilnius (PODOTORIUM) price list: the client's final list of 2026-12-29, in
// her order and with her section headings.
//
// SEED DATA ONLY. The admin (`services` collection) is the source of truth: the
// homepage table and the booking form both read the database. The Vilnius seed
// writes this list once (see `applyPriceList`) and never touches a service again,
// so prices edited in /admin survive every deploy. Editing a price here changes
// nothing on a live DB.
//
// Vilnius has ONE price per service. Šiauliai's per-specialist model
// (`services-catalog.ts`, Pas Venetą / Pas Liną) does not apply here.
//
// Her sections 2–7 are one service each, with a price and time per option. The
// other sections are several services under a `category` heading.
//
// Slugs are what bookings and shared links hang on, so existing ones stay. The
// one she renamed keeps its row, found by `formerSlug`; the old address
// redirects (`next.config.ts`).

import { CONSULTATION_SLUG, UNKNOWN_SERVICE_SLUG, type ServiceOption } from './serviceOptions'

export interface VilniusService {
  name: string
  slug: string
  /** The slug this service had before 2026-12-29. */
  formerSlug?: string
  category?: string
  /** Minutes reserved in the calendar. */
  duration: number
  /** EUR. */
  price: number
  /** Show "nuo 60 €". */
  priceFrom?: boolean
  /** Printed under the price. */
  priceNote?: string
  /** Shown to the patient in the booking form ("Nežinau" only). */
  shortDescription?: string
  icon: string
  /** Prices by nail count, size or procedure. */
  options?: ServiceOption[]
  optionsQuestion?: string
}

const MAIN = 'Konsultacijos ir pagrindinė pėdų priežiūra'
const OTHER_NAILS = 'Kitos nagų būklės'
const SKIN = 'Lokali probleminės pėdų odos priežiūra'
const FOLLOW_UP = 'Papildomos ir tęstinės priežiūros procedūros'

const from = (label: string, duration: number, price: number): ServiceOption => ({ label, duration, price, priceFrom: true })
const fixed = (label: string, duration: number, price: number): ServiceOption => ({ label, duration, price })

/** A service priced by option; its own price and time mirror the first one. */
function withOptions(
  s: Omit<VilniusService, 'price' | 'duration' | 'options'>,
  options: ServiceOption[],
): VilniusService {
  return { ...s, price: options[0].price, duration: options[0].duration, options }
}

export const VILNIUS_SERVICES: VilniusService[] = [
  // 1
  { category: MAIN, name: 'Pirminė podologo konsultacija', slug: CONSULTATION_SLUG, duration: 30, price: 50, priceNote: 'įskaičiuojama į procedūros kainą, jei procedūra atliekama to paties vizito metu', icon: 'heart' },
  { category: MAIN, name: 'Prioritetinis vizitas esant skausmui', slug: 'skubioji-pagalba', duration: 30, price: 70, icon: 'activity' },
  { category: MAIN, name: 'Higieninė pėdų priežiūra', slug: 'higienine-pedu-prieziura', duration: 60, price: 65, icon: 'smiley' },
  { category: MAIN, name: 'Probleminių pėdų priežiūra', slug: 'medicininis-pedikiuras', duration: 90, price: 100, priceFrom: true, icon: 'heart' },
  { category: MAIN, name: 'Itin sudėtinga probleminių pėdų priežiūra', slug: 'itin-sudetinga-probleminiu-pedu-prieziura', duration: 120, price: 130, priceFrom: true, icon: 'heart' },
  // 2
  withOptions(
    { name: 'Įaugusių nagų tvarkymas (onichokriptozė)', slug: 'iaugusio-nago-tvarkymas', formerSlug: 'iaugusio-nago-gydymas', icon: 'shield' },
    [from('1 nagas', 45, 60), from('2 nagai', 60, 90), from('3 ir daugiau nagų', 90, 120)],
  ),
  // 3
  withOptions(
    { name: 'Traumuotų nagų tvarkymas', slug: 'traumuoto-nago-korekcija', icon: 'shield' },
    [from('1 nagas', 45, 60), from('2 nagai', 60, 90), from('3 ir daugiau nagų', 90, 120)],
  ),
  // 4
  withOptions(
    { name: 'Korekcinės nagų sistemos (ortoniksija)', slug: 'korekcines-nagu-sistemos', optionsQuestion: 'Ką reikia atlikti?', icon: 'shield' },
    [
      from('Tvirtinimas, 1 nagas', 40, 60),
      from('Tvirtinimas, 2 nagai', 60, 110),
      from('Tvirtinimas, 3 nagai', 90, 160),
      from('Tvirtinimas, 4 nagai', 120, 210),
      from('Individualios sąsagos gamyba ir tvirtinimas, 1 nagas', 60, 100),
      fixed('Aktyvavimas', 30, 40),
      fixed('Nuėmimas ir nago priežiūra', 20, 30),
    ],
  ),
  // 5
  withOptions(
    { name: 'Nagų protezavimas', slug: 'nagu-protezavimas', optionsQuestion: 'Kokius nagus reikia protezuoti?', icon: 'smiley' },
    [
      fixed('Didžiojo piršto nagas', 40, 60),
      fixed('2 didžiųjų pirštų nagai', 60, 110),
      fixed('Mažasis nagas', 25, 40),
      fixed('2 mažieji nagai', 40, 70),
      fixed('3 mažieji nagai', 50, 90),
      fixed('4 mažieji nagai', 60, 110),
    ],
  ),
  // 6
  withOptions(
    { name: 'Sustorėjusių nagų tvarkymas (onichogrifozė)', slug: 'sustorejusiu-nagu-valdymas', optionsQuestion: 'Kokius nagus reikia tvarkyti?', icon: 'shield' },
    [
      fixed('1 didžiojo piršto nagas', 30, 50),
      fixed('2 didžiųjų pirštų nagai', 45, 80),
      fixed('1 mažasis nagas', 20, 30),
      fixed('2 mažieji nagai', 30, 50),
      fixed('3 mažieji nagai', 40, 65),
      fixed('4 mažieji nagai', 50, 80),
      from('Kelių sustorėjusių nagų kompleksinė priežiūra (didelė arba mišri apimtis)', 90, 100),
    ],
  ),
  // 7
  withOptions(
    { name: 'Grybelio pažeistų nagų priežiūra', slug: 'nagu-grybelio-gydymas', icon: 'activity' },
    [
      from('1–2 nagai', 40, 60),
      from('3 ir daugiau nagų', 60, 80),
      from('Didelės apimties abiejų pėdų nagų priežiūra', 90, 110),
    ],
  ),
  // 8
  { category: OTHER_NAILS, name: 'Kitų nagų būklių priežiūra', slug: 'kitos-nagu-bukles', duration: 45, price: 60, priceFrom: true, icon: 'activity' },
  // 9
  { category: SKIN, name: 'Hiperkeratozės (suragėjusios odos) priežiūra', slug: 'hiperkeratozes-prieziura', duration: 60, price: 70, priceFrom: true, icon: 'shield' },
  { category: SKIN, name: 'Nuospaudų šalinimas', slug: 'nuospaudu-salinimas', duration: 30, price: 50, icon: 'coffee' },
  { category: SKIN, name: 'Įtrūkusių kulnų priežiūra', slug: 'itrukusiu-kulnu-prieziura', duration: 45, price: 60, priceFrom: true, icon: 'coffee' },
  // One service, so the old "Karpų priežiūra" link opens the choice.
  withOptions(
    { category: SKIN, name: 'Karpų priežiūra', slug: 'karpu-prieziura', optionsQuestion: 'Kiek karpų reikia tvarkyti?', icon: 'shield' },
    [from('Viena karpa', 30, 50), from('Kelios karpos', 60, 70)],
  ),
  { category: SKIN, name: 'Grybelio pažeistos odos priežiūra', slug: 'grybelio-odos-valdymas', duration: 45, price: 60, priceFrom: true, icon: 'activity' },
  { category: SKIN, name: 'Hiperhidrozės (padidėjusio prakaitavimo) valdymas', slug: 'hiperhidrozes-valdymas', duration: 40, price: 60, icon: 'activity' },
  { category: SKIN, name: 'Kitų odos būklių priežiūra', slug: 'kitos-odos-bukles', duration: 45, price: 60, priceFrom: true, icon: 'activity' },
  // 10
  { category: FOLLOW_UP, name: 'Tvarstymas ir tamponavimas', slug: 'tvarstymas-tamponavimas', duration: 20, price: 25, icon: 'heart' },
  { category: FOLLOW_UP, name: 'Tvarstymas ir individualių iškrovos kompensacijų pritaikymas', slug: 'tvarstymas-iskrovos-kompensacijos', duration: 30, price: 40, priceFrom: true, icon: 'heart' },
  // Booking form only.
  {
    name: 'Nežinau, kokios procedūros man reikia',
    slug: UNKNOWN_SERVICE_SLUG,
    duration: 60,
    price: 50,
    shortDescription:
      'Jeigu nežinote, kokia procedūra Jums reikalinga, specialistas įvertins Jūsų pėdų ir nagų būklę bei rekomenduos tinkamiausią priežiūrą. Esant galimybei, procedūra atliekama to paties vizito metu. Tokiu atveju konsultacijos kaina įskaičiuojama į procedūros kainą.',
    icon: 'heart',
  },
]
