import { describe, expect, it } from 'vitest'
import { extractText, getDocumentProxy } from 'unpdf'
import { renderGiftVoucherPdf, type GiftVoucherPdfData } from '.'

/** The printed coupon — spec #61 "Coupon PDF", ticket G4 (#65). */

const COUPON: GiftVoucherPdfData = {
  number: 'PD-2099-001',
  amount: 60,
  recipientName: 'Rūta Žąsytė-Šėškienė',
  covers: 'podologijos paslaugoms',
  validUntil: '2099-06-30',
  phone: '+370 600 00001',
  address: 'Gatvė 1, Vilnius',
  sellerIdentity: 'Vardenė Pavardenė, pažyma Nr. 000000',
  siteUrl: 'https://www.example.lt',
  brand: { name: 'PODOTORIUM', tagline: 'Pėdų sanatorija' },
}

async function open(change: Partial<GiftVoucherPdfData> = {}) {
  const pdf = await getDocumentProxy(new Uint8Array(await renderGiftVoucherPdf({ ...COUPON, ...change })))
  const { text } = await extractText(pdf, { mergePages: true })
  return { pdf, text: text.replace(/\s+/g, ' ') }
}

describe('coupon PDF', () => {
  it('is one A5 landscape page', async () => {
    const { pdf } = await open()
    expect(pdf.numPages).toBe(1)
    const [, , width, height] = (await pdf.getPage(1)).view
    expect([Math.round((width / 72) * 25.4), Math.round((height / 72) * 25.4)]).toEqual([210, 148])
  })

  it('says who it is for, how much, for what, until when and how to use it', async () => {
    const { text } = await open()
    for (const part of ['PD-2099-001', '60 €', 'Rūta Žąsytė-Šėškienė', 'podologijos paslaugoms', '2099 m. birželio 30 d.',
      '+370 600 00001', 'Gatvė 1, Vilnius', 'Vardenė Pavardenė, pažyma Nr. 000000', 'www.example.lt/rezervacija',
      'Gavėjo vardą nurodė pirkėjas', 'www.example.lt/privatumo-politika']) {
      expect(text).toContain(part)
    }
  })

  it('stays on one page, complete, with a very long name', async () => {
    const recipientName = 'Aleksandra Konstancija Kazimieraitytė-Jankauskienė ir Žygimantas Augustinas Kazimieraitis-Jankauskas'
    const { pdf, text } = await open({ recipientName })
    expect(pdf.numPages).toBe(1)
    expect(text).toContain(recipientName)
    expect(text).toContain('pažyma Nr. 000000')
    expect(text).toContain('www.example.lt/privatumo-politika')
  })

  it('leaves out the opening hours, at the client\'s request', async () => {
    expect((await open()).text).not.toContain('Darbo laikas')
  })

  it('manages without the seller details', async () => {
    expect((await open({ sellerIdentity: null })).text).toContain('PD-2099-001')
  })
})
