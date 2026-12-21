import { describe, expect, it } from 'vitest'
import { VILNIUS_RETIRED_SLUGS, VILNIUS_SERVICES } from './services-catalog.vilnius'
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
    expect(pick('nagu-grybelio-gydymas')).toEqual({
      price: 50,
      priceFrom: false,
      priceNote: '(1-2 nagai), 70 € (3 ir daugiau)',
    })
    expect(pick('iaugusio-nago-gydymas')).toEqual({
      price: 60,
      priceFrom: true,
      priceNote: 'antras nagas +30 €',
    })
    expect(pick('korekcines-nagu-sistemos')).toEqual({ price: 60, priceFrom: true, priceNote: 'už nagą' })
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
