import {
  Body, Container, Head, Heading, Hr, Html, Link, Preview,
  Section, Text,
} from '@react-email/components'
import GiftVoucherTerms from '@/components/GiftVoucherTerms'
import { formatDateLT } from '../../format'
import { COUPON_SENT_WITHIN, formatEuros, formatIban } from '../../giftVoucherRules'
import type { GiftVoucherOrderEmailData } from '../types'
import { emailStyles as s } from '../styles'
import { resolveProfile } from '../../profile'

/**
 * Payment instructions after a gift voucher order (G3 #64), in the client's own
 * wording. The full terms and the model withdrawal form are in the body, not
 * behind a link: this email is the buyer's lasting copy of the contract.
 */
export function GiftVoucherOrderEmail({
  number, amount, recipientName, payee, iban, reference, paymentDueDate,
  withdrawalDate, withdrawalUrl, covers, validUntil, terms,
}: GiftVoucherOrderEmailData) {
  const { site } = resolveProfile()
  return (
    <Html lang="lt">
      <Head />
      <Preview>{`Apmokėkite iki ${formatDateLT(paymentDueDate)}`}</Preview>
      <Body style={s.body}>
        <Container style={s.container}>
          <Heading style={s.heading}>{site.brandName}</Heading>
          <Hr style={s.hr} />
          <Section>
            <Text style={s.text}>Ačiū už užsakymą!</Text>
            <Section style={s.detailBoxPlain}>
              <Text style={s.detailRow}><strong>Kupono numeris:</strong> {number}</Text>
              <Text style={s.detailRow}><strong>Kupono suma:</strong> {formatEuros(amount)}</Text>
              <Text style={s.detailRow}><strong>Kam skiriamas:</strong> {recipientName}</Text>
              <Text style={s.detailRow}><strong>Skirtas:</strong> {covers}</Text>
              <Text style={s.detailRow}><strong>Galios iki:</strong> {formatDateLT(validUntil)}</Text>
            </Section>
            <Text style={s.text}>
              Apmokėkite pavedimu iki <strong>{formatDateLT(paymentDueDate)}</strong>:
            </Text>
            <Section style={s.detailBoxNeutral}>
              <Text style={s.detailRow}><strong>Mokėjimo gavėja:</strong> {payee}</Text>
              <Text style={s.detailRow}><strong>Sąskaita:</strong> {formatIban(iban)}</Text>
              <Text style={s.detailRow}><strong>Suma:</strong> {formatEuros(amount)}</Text>
              <Text style={s.detailRow}><strong>Mokėjimo paskirtis:</strong> {reference}</Text>
            </Section>
            <Text style={s.text}>{`Gavus apmokėjimą, kuponą ${COUPON_SENT_WITHIN} atsiųsime el. paštu.`}</Text>
            <Text style={s.text}>
              Jei persigalvosite, sutarties galite atsisakyti iki {formatDateLT(withdrawalDate)}{' '}
              (imtinai): <Link href={withdrawalUrl} style={s.link}>Atsisakyti sutarties čia</Link>
            </Text>
          </Section>
          <Hr style={s.hr} />
          <Heading as="h1" style={s.headingMd}>Dovanų kuponų taisyklės</Heading>
          <GiftVoucherTerms terms={terms} variant="email" />
          <Hr style={s.hr} />
          <Text style={s.footer}>{`${site.brandName} ${site.venue.nominative}`}</Text>
        </Container>
      </Body>
    </Html>
  )
}
