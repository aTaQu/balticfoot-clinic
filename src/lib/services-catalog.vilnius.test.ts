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

  it('keeps the doc\'s per-nail unit on the three nail corrections', () => {
    expect(VILNIUS_SERVICES.filter((s) => s.priceUnit).map((s) => s.slug)).toEqual([
      'iaugusio-nago-gydymas',
      'traumuoto-nago-korekcija',
      'korekcines-nagu-sistemos',
    ])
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
