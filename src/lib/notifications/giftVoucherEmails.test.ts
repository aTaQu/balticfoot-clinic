import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { sendEmail } from './email'
import type { GiftVoucherOrderAlertEmailData, GiftVoucherOrderEmailData } from './types'
import { giftVoucherTerms } from '../giftVoucherTerms'

/** What the gift voucher emails say — spec #61 "Email", ticket G3 (#64). */

const TERMS = giftVoucherTerms({
  covers: 'podologijos paslaugoms',
  sellerIdentity: 'Vardenė Pavardenė, pažyma Nr. 000000',
  address: 'Gatvė 1, Vilnius', phone: '+370 600 00001', email: 'info@example.lt',
  siteUrl: 'https://example.lt',
})
const ORDER: GiftVoucherOrderEmailData = {
  number: 'PD-2099-001', amount: 60, recipientName: 'Rūta Žukauskienė',
  payee: 'Vardenė Pavardenė', iban: 'LT121000011101001000',
  reference: 'Dovanų kuponas PD-2099-001',
  paymentDueDate: '2099-01-12', withdrawalDate: '2099-01-19',
  withdrawalUrl: 'https://example.lt/dovanu-kuponai/atsisakyti',
  covers: 'podologijos paslaugoms', validUntil: '2099-06-30', terms: TERMS,
}
const ALERT: GiftVoucherOrderAlertEmailData = {
  number: 'PD-2099-001', amount: 60, buyerName: 'Ieva', buyerEmail: 'ieva@example.lt',
  recipientName: 'Rūta Žukauskienė', adminUrl: 'https://example.lt/admin/collections/gift-vouchers/1',
}

async function sent(...args: Parameters<typeof sendEmail>) {
  const fetchMock = vi.fn(async (_url: string, _init: { body: string }) => new Response('{}'))
  vi.stubGlobal('fetch', fetchMock)
  await sendEmail(...args)
  const { subject, htmlContent } = JSON.parse(fetchMock.mock.calls[0][1].body)
  const text = (htmlContent as string)
    .replace(/<!--.*?-->/g, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|\u00a0/g, ' ').replace(/\s+/g, ' ')
  return { subject, html: htmlContent as string, text }
}

beforeEach(() => vi.stubEnv('CLINIC_PROFILE', 'vilnius'))
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('gift voucher emails', () => {
  it('the order email says what to pay, to whom, by when, and carries the terms', async () => {
    const { subject, html, text } = await sent('gift-voucher-order', 'ieva@example.lt', ORDER)
    expect(subject).toBe('Dovanų kupono užsakymas PD-2099-001')
    for (const part of ['60 €', 'Vardenė Pavardenė', 'LT12 1000 0111 0100 1000', 'Dovanų kuponas PD-2099-001',
      'Rūta Žukauskienė', '2099 m. sausio 12 d.', '2099 m. sausio 19 d.', '2099 m. birželio 30 d.', 'kuponą per 2 darbo dienas atsiųsime']) {
      expect(text).toContain(part)
    }
    for (const section of TERMS) expect(text).toContain(section.heading)
    expect(html).toContain(`href="${ORDER.withdrawalUrl}"`)
  })

  it('the alert names the order and links to it', async () => {
    const { subject, html, text } = await sent('gift-voucher-order-alert', 'x@example.lt', ALERT)
    expect(subject).toBe('Naujas dovanų kupono užsakymas PD-2099-001')
    for (const part of ['60 €', 'Ieva', 'ieva@example.lt', 'Rūta Žukauskienė']) expect(text).toContain(part)
    expect(html).toContain(`href="${ALERT.adminUrl}"`)
  })
})
