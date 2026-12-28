import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { render } from '@react-email/render'
import GiftVoucherTerms from '../components/GiftVoucherTerms'
import { giftVoucherTerms, type GiftVoucherTermsValues } from './giftVoucherTerms'

/** Gift voucher terms — spec #61, ticket G2 (#63). */

const VALUES: GiftVoucherTermsValues = {
  covers: 'specialistės Vardenės Pavardenės teikiamoms paslaugoms',
  sellerIdentity: 'Vardenė Pavardenė, individualios veiklos pažyma Nr. 000000',
  address: 'Bandymų g. 1, Vilnius',
  phone: '+370 600 11111',
  email: 'kuponai@example.lt',
  validUntil: '2097-06-30T12:00:00.000Z',
  siteUrl: 'https://www.example.lt',
}

/** What a reader sees: tags and comments gone, entities decoded, whitespace collapsed. */
const textOf = (html: string) =>
  html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<!DOCTYPE[^>]*>/i, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&#160;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()

const hrefsOf = (html: string) => [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1])

const page = (values = VALUES) =>
  renderToStaticMarkup(<GiftVoucherTerms terms={giftVoucherTerms(values)} />)
const email = (values = VALUES) =>
  render(<GiftVoucherTerms terms={giftVoucherTerms(values)} variant="email" />)

describe('gift voucher terms', () => {
  it('carry the same text and links on the page and in the email', async () => {
    const [onPage, inEmail] = [page(), await email()]
    expect(textOf(onPage).length).toBeGreaterThan(1500)
    expect(textOf(inEmail)).toBe(textOf(onPage))
    expect(hrefsOf(inEmail)).toEqual(hrefsOf(onPage))
  })

  it('only use links that work from an email', async () => {
    for (const href of hrefsOf(await email())) expect(href).toMatch(/^(https:\/\/|mailto:|tel:)/)
  })

  it('show the values from the settings', () => {
    const text = textOf(page())
    for (const value of [VALUES.covers, VALUES.sellerIdentity, VALUES.address, VALUES.phone, VALUES.email]) {
      expect(text).toContain(value)
    }
    expect(text).toContain('2097 m. birželio 30 d.')
    expect(text).toContain('per 2 darbo dienas')
  })

  it('leave the date out, rather than show a blank, when none is set', () => {
    const text = textOf(page({ ...VALUES, validUntil: null }))
    expect(text).toContain('ant jo nurodytos dienos')
    expect(text).not.toMatch(/undefined|null|NaN|Invalid/)
  })

  it('cover what the law asks for before an order', () => {
    const text = textOf(page())
    expect(text).toMatch(/nuo 20 € iki 500 €/) // price
    expect(text).toMatch(/per 7 dienas nuo užsakymo/) // payment deadline
    expect(text).toMatch(/per 14 dienų nenurodydami jokios priežasties/) // withdrawal right
    expect(text).toMatch(/Pavyzdinė sutarties atsisakymo forma/) // model form
    expect(text).toMatch(/į pinigus nekeičiamas, išskyrus/) // exchange, without cancelling the right above
    expect(text).toMatch(/Valstybin\S+ vartotojų teisių apsaugos tarnyb/) // out-of-court complaints
    expect(hrefsOf(page())).toContain('https://www.example.lt/dovanu-kuponai/atsisakyti')
  })
})
