import { describe, expect, it } from 'vitest'
import { VILNIUS_RETIRED_SLUGS, VILNIUS_SERVICES } from './services-catalog.vilnius'
import { formatFormPrice } from './servicePriceLabels'
import { serviceCatalog } from './seeds/service-catalog'

describe('Vilnius price list', () => {
  it('has the 20 services from the client doc, each slug unique', () => {
    expect(VILNIUS_SERVICES).toHaveLength(20)
    expect(new Set(VILNIUS_SERVICES.map((s) => s.slug)).size).toBe(20)
  })

  it('gives every service a bookable duration and price', () => {
    for (const s of VILNIUS_SERVICES) {
      expect(s.duration, s.name).toBeGreaterThan(0)
      expect(s.price, s.name).toBeGreaterThan(0)
    }
  })

  it('carries the client\'s 2026-12-21 price request', () => {
    const bySlug = new Map(VILNIUS_SERVICES.map((s) => [s.slug, s]))
    const pick = (slug: string) => {
      const s = bySlug.get(slug)!
      return { price: s.price, priceFrom: s.priceFrom ?? false, priceNote: s.priceNote ?? null }
    }
    expect(pick('konsultacija')).toEqual({
      price: 50,
      priceFrom: false,
      priceNote: 'įskaičiuojama į procedūros kainą, jei procedūra atliekama tą patį vizitą',
    })
    expect(pick('higienine-pedu-prieziura')).toEqual({ price: 65, priceFrom: false, priceNote: null })
    expect(pick('medicininis-pedikiuras')).toEqual({ price: 90, priceFrom: false, priceNote: null })
    expect(pick('hiperkeratozes-prieziura')).toEqual({ price: 70, priceFrom: false, priceNote: null })
  })

  it('carries the client\'s 2026-12-23 prices and reserved times by nail count', () => {
    const lines = Object.fromEntries(
      VILNIUS_SERVICES.filter((s) => s.options).map((s) => [
        s.slug,
        s.options!.map((o) => `${o.label}: ${formatFormPrice(o)}, ${o.duration} min`),
      ]),
    )
    expect(lines).toEqual({
      'iaugusio-nago-gydymas': ['1 nagas: nuo 60 €, 40 min', '2 nagai: 100 €, 50 min', '3–4 nagai: nuo 120 €, 80 min'],
      'nagu-grybelio-gydymas': ['1–2 nagai: nuo 60 €, 40 min', '3 ir daugiau nagų: 80 €, 60 min'],
      'traumuoto-nago-korekcija': ['1 nagas: nuo 60 €, 45 min', '2 nagai: 100 €, 60 min', '3 ir daugiau nagų: nuo 120 €, 90 min'],
      'sustorejusiu-nagu-valdymas': ['Mažas nagas: 50 €, 30 min', 'Didelis nagas: 100 €, 30 min', '2 dideli nagai: 100 € už nagą, 60 min'],
      'nagu-protezavimas': ['Mažas nagas: 40 €, 15 min', 'Nykštys: 70 €, 30 min', '2 nykščiai: 70 € už nagą, 60 min'],
      'korekcines-nagu-sistemos': ['1 nagas: 60 €, 45 min', '2 nagai: 120 €, 90 min', '3 nagai: 180 €, 135 min', '4 ir daugiau nagų: nuo 240 €, 180 min'],
    })
  })

  it('retires only demo-catalog services that Vilnius does not offer', () => {
    const demoSlugs = new Set(serviceCatalog.map((s) => s.slug))
    const vilniusSlugs = new Set(VILNIUS_SERVICES.map((s) => s.slug))
    for (const slug of VILNIUS_RETIRED_SLUGS) {
      expect(demoSlugs.has(slug), slug).toBe(true)
      expect(vilniusSlugs.has(slug), slug).toBe(false)
    }
    // Every demo service is either offered or retired — none left dangling.
    for (const slug of demoSlugs) {
      expect(vilniusSlugs.has(slug) || VILNIUS_RETIRED_SLUGS.includes(slug), slug).toBe(true)
    }
  })
})
