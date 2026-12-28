import {
  Body, Container, Head, Heading, Hr, Html, Link, Preview,
  Section, Text,
} from '@react-email/components'
import { formatEuros } from '../../giftVoucherRules'
import type { GiftVoucherOrderAlertEmailData } from '../types'
import { emailStyles as s } from '../styles'
import { resolveProfile } from '../../profile'

/** Owner alert for a new online gift voucher order (G3 #64): expect a transfer. */
export function GiftVoucherOrderAlertEmail({
  number, amount, buyerName, buyerEmail, recipientName, adminUrl,
}: GiftVoucherOrderAlertEmailData) {
  const { site } = resolveProfile()
  return (
    <Html lang="lt">
      <Head />
      <Preview>{`${number}, ${formatEuros(amount)}`}</Preview>
      <Body style={s.body}>
        <Container style={s.container}>
          <Heading style={s.headingMd}>{`${site.brandName} — naujas dovanų kupono užsakymas`}</Heading>
          <Hr style={s.hr} />
          <Section>
            <Text style={s.text}>
              Svetainėje užsakytas dovanų kuponas. Laukite pavedimo su šiuo kupono numeriu.
            </Text>
            <Section style={s.detailBoxPlain}>
              <Text style={s.detailRow}><strong>Numeris:</strong> {number}</Text>
              <Text style={s.detailRow}><strong>Suma:</strong> {formatEuros(amount)}</Text>
              <Text style={s.detailRow}><strong>Pirkėjo vardas:</strong> {buyerName}</Text>
              <Text style={s.detailRow}><strong>El. paštas:</strong> {buyerEmail}</Text>
              <Text style={s.detailRow}><strong>Kam skiriamas:</strong> {recipientName}</Text>
            </Section>
            <Text style={s.text}>
              <Link href={adminUrl} style={s.link}>Peržiūrėti administravimo panelėje</Link>
            </Text>
          </Section>
          <Hr style={s.hr} />
          <Text style={s.footer}>{`${site.brandName} administracija`}</Text>
        </Container>
      </Body>
    </Html>
  )
}
