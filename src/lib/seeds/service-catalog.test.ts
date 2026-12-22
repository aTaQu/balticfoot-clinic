import { describe, expect, it } from 'vitest'
import type { Payload } from 'payload'
import { ALL_SERVICE_ITEMS, VENETA_ONLY_SLUGS } from '../services-catalog'
import { formatPriceText } from '../servicePriceLabels'
import {
  phoneOnlyServices,
  priceListLabels,
  seedServiceCatalog,
  serviceCatalog,
} from './service-catalog'

type Row = Record<string, unknown> & { id: number; slug: string }

/** In-memory `services` table with only the calls the seed makes. The real DB is
 *  shared by every suite, so emptying or rewinding its services is not an option. */
function fakePayload(initial: Record<string, unknown>[]) {
  const rows = initial.map((r, i) => ({ ...r, id: i + 1 })) as Row[]
  const writes: string[] = []
  const payload = {
    logger: { info: () => {} },
    count: async () => ({
      totalDocs: rows.filter((r) => r.order !== undefined && r.order !== null).length,
    }),
    find: async () => ({ docs: rows.map((r) => ({ ...r })) }),
    create: async ({ data }: { data: Record<string, unknown> }) => {
      const row = { ...data, id: rows.length + 1 } as Row
      rows.push(row)
      writes.push(`create ${row.slug}`)
      return row
    },
    update: async ({ id, data }: { id: number; data: Record<string, unknown> }) => {
      const row = rows.find((r) => r.id === id)!
      Object.assign(row, data)
      writes.push(`update ${row.slug}`)
      return row
    },
  } as unknown as Payload
  return { payload, rows, writes, row: (slug: string) => rows.find((r) => r.slug === slug) }
}

const printed = (rows: Row[]) =>
  Object.fromEntries(
    ALL_SERVICE_ITEMS.map((item) => {
      const row = rows.find((r) => r.slug === item.slug)
      return [item.slug, row ? formatPriceText(row as never) : 'MISSING']
    }),
  )

/** The list exactly as it was printed while the prices were still in code. */
const PRINTED_BEFORE = {
  konsultacija: '35 €',
  'skubioji-pagalba': 'nuo 60 €',
  'vizitas-i-namus': 'nuo 150 €',
  'higienine-pedu-prieziura': 'Pas Venetą – 70 € / Pas Liną – 50 €',
  'medicininis-pedikiuras': 'Pas Venetą – 120 € / Pas Liną – 70 €',
  'grybelio-odos-valdymas': 'Pas Venetą – 100 € / Pas Liną – 50 €',
  'itrukusiu-kulnu-prieziura': 'Pas Venetą – 100 € / Pas Liną – 50 €',
  'hiperkeratozes-prieziura': 'Pas Venetą – 100 € / Pas Liną – 70 €',
  'nuospaudu-salinimas': 'nuo 40 €',
  'karpu-prieziura': 'nuo 40 €',
  'hiperhidrozes-valdymas': 'nuo 50 €',
  'tvarstymas-iskrovos-kompensacijos': 'nuo 20 €',
  'kitos-odos-bukles': 'nuo 50 €',
  'nagu-grybelio-gydymas': 'nuo 60 €',
  'sustorejusiu-nagu-valdymas': 'nuo 50 € / 1 nagas',
  'iaugusio-nago-gydymas': 'nuo 50 € / 1 nagas',
  'traumuoto-nago-korekcija': 'nuo 50 € / 1 nagas',
  'korekcines-nagu-sistemos': 'nuo 40 € / 1 nagas',
  'tvarstymas-tamponavimas': 'nuo 20 €',
  'nagu-protezavimas': 'nuo 40 €',
  'kitos-nagu-bukles': 'nuo 50 €',
  'higieninis-manikiuras': '25 €',
  'probleminiu-ranku-procedura': 'nuo 40 €',
}

describe('Šiauliai service seed', () => {
  it('backfills live rows so the list prints exactly what it did from code', async () => {
    const db = fakePayload(serviceCatalog)
    await seedServiceCatalog(db.payload)
    expect(printed(db.rows)).toEqual(PRINTED_BEFORE)
  })

  it('seeds an empty table to the same list', async () => {
    const db = fakePayload([])
    await seedServiceCatalog(db.payload)
    expect(db.rows).toHaveLength(serviceCatalog.length + phoneOnlyServices.length)
    expect(printed(db.rows)).toEqual(PRINTED_BEFORE)
  })

  it('keeps an admin price, name and deactivation through the backfill', async () => {
    const db = fakePayload(
      serviceCatalog.map((s) =>
        s.slug === 'karpu-prieziura' ? { ...s, name: 'Karpos', price: 45, active: false } : s,
      ),
    )
    await seedServiceCatalog(db.payload)
    expect(db.row('karpu-prieziura')).toMatchObject({ name: 'Karpos', price: 45, active: false })
  })

  it('does not bring back a service the admin deleted', async () => {
    const db = fakePayload(serviceCatalog.filter((s) => s.slug !== 'higieninis-manikiuras'))
    await seedServiceCatalog(db.payload)
    expect(db.row('higieninis-manikiuras')).toBeUndefined()
  })

  it('writes nothing on later boots', async () => {
    const db = fakePayload(serviceCatalog)
    await seedServiceCatalog(db.payload)
    Object.assign(db.row('konsultacija')!, { price: 99 })
    db.writes.length = 0
    await seedServiceCatalog(db.payload)
    expect(db.writes).toEqual([])
    expect(db.row('konsultacija')!.price).toBe(99)
  })

  it('keeps every phone-only addition out of the wizard, and labels only real services', () => {
    for (const s of phoneOnlyServices) expect(VENETA_ONLY_SLUGS.has(s.slug), s.slug).toBe(true)
    const known = new Set([...serviceCatalog, ...phoneOnlyServices].map((s) => s.slug))
    for (const slug of Object.keys(priceListLabels)) expect(known.has(slug), slug).toBe(true)
  })
})
