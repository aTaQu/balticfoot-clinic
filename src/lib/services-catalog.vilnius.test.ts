import { describe, expect, it } from 'vitest'
import { VILNIUS_SERVICES } from './services-catalog.vilnius'
import { formatPriceLabel } from './servicePriceLabels'
import { hasDuplicateLabels } from './serviceOptions'

const line = (name: string, s: { duration: number; price: number; priceFrom?: boolean | null }) =>
  `${name} - ${s.duration} min. - ${formatPriceLabel(s).amount}`

describe('Vilnius price list', () => {
  it('is the client\'s final list of 2026-12-29', () => {
    const lines = VILNIUS_SERVICES.flatMap((s) =>
      s.options ? [`# ${s.name}`, ...s.options.map((o) => line(o.label, o))] : [line(s.name, s)],
    )
    expect(lines).toEqual([
      'Pirminė podologo konsultacija - 30 min. - 50 €',
      'Prioritetinis vizitas esant skausmui - 30 min. - 70 €',
      'Higieninė pėdų priežiūra - 60 min. - 65 €',
      'Probleminių pėdų priežiūra - 90 min. - nuo 100 €',
      'Itin sudėtinga probleminių pėdų priežiūra - 120 min. - nuo 130 €',
      '# Įaugusių nagų tvarkymas (onichokriptozė)',
      '1 nagas - 45 min. - nuo 60 €',
      '2 nagai - 60 min. - nuo 90 €',
      '3 ir daugiau nagų - 90 min. - nuo 120 €',
      '# Traumuotų nagų tvarkymas',
      '1 nagas - 45 min. - nuo 60 €',
      '2 nagai - 60 min. - nuo 90 €',
      '3 ir daugiau nagų - 90 min. - nuo 120 €',
      '# Korekcinės nagų sistemos (ortoniksija)',
      'Tvirtinimas, 1 nagas - 40 min. - nuo 60 €',
      'Tvirtinimas, 2 nagai - 60 min. - nuo 110 €',
      'Tvirtinimas, 3 nagai - 90 min. - nuo 160 €',
      'Tvirtinimas, 4 nagai - 120 min. - nuo 210 €',
      'Individualios sąsagos gamyba ir tvirtinimas, 1 nagas - 60 min. - nuo 100 €',
      'Aktyvavimas - 30 min. - 40 €',
      'Nuėmimas ir nago priežiūra - 20 min. - 30 €',
      '# Nagų protezavimas',
      'Didžiojo piršto nagas - 40 min. - 60 €',
      '2 didžiųjų pirštų nagai - 60 min. - 110 €',
      'Mažasis nagas - 25 min. - 40 €',
      '2 mažieji nagai - 40 min. - 70 €',
      '3 mažieji nagai - 50 min. - 90 €',
      '4 mažieji nagai - 60 min. - 110 €',
      '# Sustorėjusių nagų tvarkymas (onichogrifozė)',
      '1 didžiojo piršto nagas - 30 min. - 50 €',
      '2 didžiųjų pirštų nagai - 45 min. - 80 €',
      '1 mažasis nagas - 20 min. - 30 €',
      '2 mažieji nagai - 30 min. - 50 €',
      '3 mažieji nagai - 40 min. - 65 €',
      '4 mažieji nagai - 50 min. - 80 €',
      'Kelių sustorėjusių nagų kompleksinė priežiūra (didelė arba mišri apimtis) - 90 min. - nuo 100 €',
      '# Grybelio pažeistų nagų priežiūra',
      '1–2 nagai - 40 min. - nuo 60 €',
      '3 ir daugiau nagų - 60 min. - nuo 80 €',
      'Didelės apimties abiejų pėdų nagų priežiūra - 90 min. - nuo 110 €',
      'Kitų nagų būklių priežiūra - 45 min. - nuo 60 €',
      'Hiperkeratozės (suragėjusios odos) priežiūra - 60 min. - nuo 70 €',
      'Nuospaudų šalinimas - 30 min. - 50 €',
      'Įtrūkusių kulnų priežiūra - 45 min. - nuo 60 €',
      '# Karpų priežiūra',
      'Viena karpa - 30 min. - nuo 50 €',
      'Kelios karpos - 60 min. - nuo 70 €',
      'Grybelio pažeistos odos priežiūra - 45 min. - nuo 60 €',
      'Hiperhidrozės (padidėjusio prakaitavimo) valdymas - 40 min. - 60 €',
      'Kitų odos būklių priežiūra - 45 min. - nuo 60 €',
      'Tvarstymas ir tamponavimas - 20 min. - 25 €',
      'Tvarstymas ir individualių iškrovos kompensacijų pritaikymas - 30 min. - nuo 40 €',
      'Nežinau, kokios procedūros man reikia - 60 min. - 50 €',
    ])
  })

  it('has unique slugs and, within a service, unique options', () => {
    expect(new Set(VILNIUS_SERVICES.map((s) => s.slug)).size).toBe(VILNIUS_SERVICES.length)
    for (const s of VILNIUS_SERVICES) expect(hasDuplicateLabels(s.options ?? []), s.name).toBe(false)
  })

  it('still answers to every slug that was live before it', () => {
    const slugs = new Set(VILNIUS_SERVICES.flatMap((s) => [s.slug, s.formerSlug]))
    for (const slug of [
      'konsultacija', 'skubioji-pagalba', 'higienine-pedu-prieziura', 'medicininis-pedikiuras',
      'hiperkeratozes-prieziura', 'itrukusiu-kulnu-prieziura', 'grybelio-odos-valdymas',
      'nagu-grybelio-gydymas', 'sustorejusiu-nagu-valdymas', 'kitos-nagu-bukles', 'kitos-odos-bukles',
      'hiperhidrozes-valdymas', 'nuospaudu-salinimas', 'karpu-prieziura', 'tvarstymas-tamponavimas',
      'tvarstymas-iskrovos-kompensacijos', 'iaugusio-nago-gydymas', 'traumuoto-nago-korekcija',
      'korekcines-nagu-sistemos', 'nagu-protezavimas',
    ]) expect(slugs.has(slug), slug).toBe(true)
  })
})
