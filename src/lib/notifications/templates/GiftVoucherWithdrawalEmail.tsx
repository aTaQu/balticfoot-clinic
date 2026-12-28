import {
  Body, Container, Head, Heading, Hr, Html, Link, Preview,
  Section, Text,
} from '@react-email/components'
import { formatDateLT } from '../../format'
import { formatEuros } from '../../giftVoucherRules'
import type { GiftVoucherWithdrawalEmailData } from '../types'
import { emailStyles as s } from '../styles'
import { resolveProfile } from '../../profile'

/**
 * The buyer's proof that they withdrew (G5 #66). The law wants the statement
 * itself back in a lasting form, with the date and time it was received.
 */
export function GiftVoucherWithdrawalEmail({
  number, amount, name, date, time, refundDueDate, byTransfer, recipientName, throughStaff, clinicEmail,
}: GiftVoucherWithdrawalEmailData) {
  const { site } = resolveProfile()
  return (
    <Html lang="lt">
      <Head />
      <Preview>{refundDueDate ? `Pinigus grąžinsime iki ${formatDateLT(refundDueDate)}` : 'Mokėti nieko nereikia'}</Preview>
      <Body style={s.body}>
        <Container style={s.container}>
          <Heading style={s.heading}>{site.brandName}</Heading>
          <Hr style={s.hr} />
          <Section>
            <Text style={s.text}>
              {throughStaff
                ? 'Jūsų prašymu užregistravome sutarties atsisakymą.'
                : 'Gavome jūsų sutarties atsisakymą.'}
            </Text>
            <Section style={s.detailBoxNeutral}>
              <Text style={s.detailRow}>Atsisakoma dovanų kupono pirkimo sutarties.</Text>
              <Text style={s.detailRow}><strong>Kupono numeris:</strong> {number}</Text>
              <Text style={s.detailRow}><strong>Kupono suma:</strong> {formatEuros(amount)}</Text>
              <Text style={s.detailRow}><strong>Kam buvo skirtas:</strong> {recipientName}</Text>
              {name && <Text style={s.detailRow}><strong>Sutarties atsisako:</strong> {name}</Text>}
              <Text style={s.detailRow}>
                <strong>{throughStaff ? 'Užregistruota:' : 'Pateikta:'}</strong> {formatDateLT(date)}, {time}
              </Text>
            </Section>
            {refundDueDate ? (
              <Text style={s.text}>
                Visą sumą, {formatEuros(amount)}, grąžinsime{' '}
                {byTransfer ? 'į sąskaitą, iš kurios buvo sumokėta' : 'tokiu pačiu būdu, kokiu buvo sumokėta'},
                ne vėliau kaip iki <strong>{formatDateLT(refundDueDate)}</strong> Kuponas nebegalioja.
              </Text>
            ) : (
              <Text style={s.text}>
                Kuponas nebuvo apmokėtas, todėl mokėti nieko nereikia. Jei pavedimą jau išsiuntėte, gautus
                pinigus grąžinsime.
              </Text>
            )}
            <Text style={s.text}>
              Jei sutarties atsisakėte ne jūs arba turite klausimų, parašykite mums:{' '}
              <Link href={`mailto:${clinicEmail}`} style={s.link}>{clinicEmail}</Link>.
            </Text>
          </Section>
          <Hr style={s.hr} />
          <Text style={s.footer}>{`${site.brandName} ${site.venue.nominative}`}</Text>
        </Container>
      </Body>
    </Html>
  )
}
