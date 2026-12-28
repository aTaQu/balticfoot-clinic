// Layout of the Šiauliai price list: section headings, intros, item wording and
// order. Prices are NOT here: each item names its `services` row by slug, and the
// admin owns the price (see `servicePriceLabels.ts` for how it is printed).

export const VENETA_PHONE = '+370 6 998 0980'

export const PRICING_NOTE =
  'Kainos taikomos atsižvelgiant į būklės sudėtingumą ir progresą.'

export interface ServiceItem {
  name: string
  /** The `services` row this item takes its price from. */
  slug: string
  /** Done by Veneta only: booked by phone, never offered in the wizard. */
  venetaOnly: boolean
  /** Links to the item's /paslaugos/[slug] page from the price list. */
  hasPage?: boolean
  /** One-liner for service cards. */
  shortDescription?: string
}

export interface ServiceCategory {
  /** Section heading (e.g. "Pėdų priežiūra"). */
  label: string
  /** Optional intro paragraph rendered above the items. */
  intro?: string
  items: ServiceItem[]
}

export const SERVICE_CATEGORIES: ServiceCategory[] = [
  {
    label: 'Konsultacijos',
    items: [
      {
        name: 'Pirminė podologo konsultacija be procedūros',
        slug: 'konsultacija',
        venetaOnly: false,
        shortDescription:
          'Pėdų ir nagų būklės įvertinimas, individualios priežiūros plano sudarymas.',
      },
    ],
  },
  {
    label: 'Skubioji pagalba',
    items: [
      {
        name: 'Prioritetinis vizitas esant skausmui',
        slug: 'skubioji-pagalba',
        venetaOnly: false,
        shortDescription:
          'Greitas priėmimas esant ūmiam pėdų ar nagų skausmui.',
      },
    ],
  },
  {
    label: 'Atvykimas į namus',
    items: [
      {
        name: 'Vizitas į namus esant įvairioms būklėms',
        slug: 'vizitas-i-namus',
        venetaOnly: true,
        shortDescription:
          'Profesionali pėdų priežiūra Jūsų namuose, kai apsilankymas klinikoje yra apsunkintas.',
      },
    ],
  },
  {
    label: 'Pėdų priežiūra',
    intro:
      'Individualiai pritaikyta procedūra esant įvairioms pėdų būklėms: nuospaudoms, įtrūkimams, pažeistiems nagams, skausmingoms odos problemoms ar padidėjusiam suragėjimui. Procedūros apimtis ir kaina priklauso nuo būklės sudėtingumo.',
    items: [
      {
        name: 'Higieninė pėdų priežiūra',
        slug: 'higienine-pedu-prieziura',
        venetaOnly: false,
        shortDescription:
          'Saugus aparatinis pedikiūras su odos šveitimu (skirta sveikų pėdų profilaktikai).',
      },
      {
        name: 'Probleminių pėdų priežiūra',
        slug: 'medicininis-pedikiuras',
        venetaOnly: false,
        hasPage: true,
        shortDescription:
          'Pilna probleminių pėdų procedūra esant įvairioms būklėms.',
      },
    ],
  },
  {
    label: 'Lokali probleminės odos priežiūra',
    intro:
      'Profesionali pėdų odos priežiūra, pritaikyta įvairioms odos būklėms. Atliekama suragėjusios, pažeistos ar įtrūkusios odos korekcija, siekiant pagerinti odos būklę ir sumažinti diskomfortą.',
    items: [
      {
        name: 'Grybelio pažeistos odos valdymas',
        slug: 'grybelio-odos-valdymas',
        venetaOnly: false,
      },
      {
        name: 'Įtrūkusių kulnų priežiūra',
        slug: 'itrukusiu-kulnu-prieziura',
        venetaOnly: false,
      },
      {
        name: 'Hiperkeratozės (suragėjusio odos sluoksnio) priežiūra',
        slug: 'hiperkeratozes-prieziura',
        venetaOnly: false,
      },
      {
        name: 'Nuospaudų šalinimas',
        slug: 'nuospaudu-salinimas',
        venetaOnly: false,
        hasPage: true,
      },
      {
        name: 'Karpų priežiūra',
        slug: 'karpu-prieziura',
        venetaOnly: false,
      },
      {
        name: 'Hiperhidrozės (padidėjusio prakaitavimo) valdymas',
        slug: 'hiperhidrozes-valdymas',
        venetaOnly: false,
      },
      {
        name: 'Tvarstymas ir iškrovos kompensacijos (pakartotinai)',
        slug: 'tvarstymas-iskrovos-kompensacijos',
        venetaOnly: false,
      },
      {
        name: 'Kitos odos būklės',
        slug: 'kitos-odos-bukles',
        venetaOnly: false,
      },
    ],
  },
  {
    label: 'Lokali probleminių nagų priežiūra',
    intro:
      'Individualiai pritaikytos procedūros įvairioms nagų būklėms prižiūrėti ir koreguoti. Atliekama pažeistų, sustorėjusių, įaugusių ar traumuotų nagų priežiūra, siekiant sumažinti diskomfortą, pagerinti nagų būklę ir atkurti estetinį vaizdą.',
    items: [
      {
        name: 'Grybelio pažeistų nagų valdymas',
        slug: 'nagu-grybelio-gydymas',
        venetaOnly: false,
        hasPage: true,
      },
      {
        name: 'Sustorėjusių nagų valdymas (onichogrifozė)',
        slug: 'sustorejusiu-nagu-valdymas',
        venetaOnly: false,
      },
      {
        name: 'Įaugusio nago korekcija',
        slug: 'iaugusio-nago-gydymas',
        venetaOnly: true,
        hasPage: true,
      },
      {
        name: 'Traumuoto nago korekcija',
        slug: 'traumuoto-nago-korekcija',
        venetaOnly: true,
      },
      {
        name: 'Korekcinės nagų sistemos',
        slug: 'korekcines-nagu-sistemos',
        venetaOnly: true,
      },
      {
        name: 'Tvarstymas ir tamponavimas (pakartotinai)',
        slug: 'tvarstymas-tamponavimas',
        venetaOnly: false,
      },
      {
        name: 'Nago protezavimas',
        slug: 'nagu-protezavimas',
        venetaOnly: true,
        hasPage: true,
      },
      {
        name: 'Kitos nagų būklės',
        slug: 'kitos-nagu-bukles',
        venetaOnly: false,
      },
    ],
  },
  {
    label: 'Rankų priežiūra',
    intro:
      'Profesionali rankų priežiūra, orientuota į rankų odos ir nagų būklės palaikymą. Atliekamos higieninės arba individualiai pritaikytos procedūros, siekiant užtikrinti tvarkingą išvaizdą, komfortą arba reikalingą priežiūrą.',
    items: [
      {
        name: 'Higieninis manikiūras su odos šveitimu',
        slug: 'higieninis-manikiuras',
        venetaOnly: false,
      },
      {
        name: 'Probleminių rankų procedūra',
        slug: 'probleminiu-ranku-procedura',
        venetaOnly: false,
      },
    ],
  },
]

/** Flat list of all items. */
export const ALL_SERVICE_ITEMS: ServiceItem[] = SERVICE_CATEGORIES.flatMap(
  (c) => c.items,
)

/** Slugs booked by phone only (Veneta), kept out of the booking wizard. */
export const VENETA_ONLY_SLUGS: ReadonlySet<string> = new Set(
  ALL_SERVICE_ITEMS.filter((i) => i.venetaOnly).map((i) => i.slug),
)
