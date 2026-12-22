import {
  Body, Container, Head, Heading, Hr, Html, Link, Preview,
  Section, Text,
} from '@react-email/components'
import { formatDateLT } from '../../format'
import { formatEuros } from '../../giftVoucherRules'
import type { GiftVoucherCouponEmailData } from '../types'
import { emailStyles as s } from '../styles'
import { resolveProfile } from '../../profile'

/**
 * Carries the coupon PDF to the buyer once it is paid (G4 #65). The withdrawal
 * link belongs here, not on the PDF, which the recipient gets to hold.
 */
export function GiftVoucherCouponEmail({
  number, amount, buyerName, recipientName, validUntil, clinicPhone, bookingUrl, withdrawal,
}: GiftVoucherCouponEmailData) {
  const { site } = resolveProfile()
  return (
    <Html lang="lt">
      <Head />
      <Preview>{`Kuponas ${number} pridėtas prie laiško`}</Preview>
      <Body style={s.body}>
        <Container style={s.container}>
          <Heading style={s.heading}>{site.brandName}</Heading>
          <Hr style={s.hr} />
          <Section>
            <Text style={s.text}>{buyerName ? `Sveiki, ${buyerName},` : 'Sveiki,'}</Text>
            <Text style={s.text}>
              gavome apmokėjimą, ačiū! Dovanų kuponą rasite šio laiško priede. Atspausdinkite jį arba
              persiųskite gavėjui.
            </Text>
            <Section style={s.detailBoxNeutral}>
              <Text style={s.detailRow}><strong>Kupono numeris:</strong> {number}</Text>
              <Text style={s.detailRow}><strong>Suma:</strong> {formatEuros(amount)}</Text>
              <Text style={s.detailRow}><strong>Kam skiriamas:</strong> {recipientName}</Text>
              <Text style={s.detailRow}><strong>Galioja iki:</strong> {formatDateLT(validUntil)}</Text>
            </Section>
            <Text style={s.text}>
              Vizitui registruojamasi telefonu {clinicPhone} arba{' '}
              <Link href={bookingUrl} style={s.link}>svetainėje</Link>.
            </Text>
            {withdrawal && (
              <Text style={s.text}>
                Sutarties galite atsisakyti iki {formatDateLT(withdrawal.lastDay)} (imtinai):{' '}
                <Link href={withdrawal.url} style={s.link}>Atsisakyti sutarties čia</Link>. Kad gavėjas
                šios nuorodos nematytų, persiųskite tik patį kuponą.
              </Text>
            )}
          </Section>
          <Hr style={s.hr} />
          <Text style={s.footer}>{`${site.brandName} ${site.venue.nominative}`}</Text>
        </Container>
      </Body>
    </Html>
  )
}
