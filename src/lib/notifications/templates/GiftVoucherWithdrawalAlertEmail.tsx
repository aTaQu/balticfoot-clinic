import {
  Body, Container, Head, Heading, Hr, Html, Link, Preview,
  Section, Text,
} from '@react-email/components'
import { formatDateLT } from '../../format'
import { formatEuros } from '../../giftVoucherRules'
import type { GiftVoucherWithdrawalAlertEmailData } from '../types'
import { emailStyles as s } from '../styles'
import { resolveProfile } from '../../profile'

/** Owner alert for a withdrawal (G5 #66): what to refund, and by when. */
export function GiftVoucherWithdrawalAlertEmail({
  number, amount, name, date, time, refundDueDate, byTransfer, adminUrl,
}: GiftVoucherWithdrawalAlertEmailData) {
  const { site } = resolveProfile()
  const next = refundDueDate
    ? `Grąžinkite ${formatEuros(amount)} iki ${formatDateLT(refundDueDate)}`
    : 'Grąžinti nieko nereikia'
  return (
    <Html lang="lt">
      <Head />
      <Preview>{next}</Preview>
      <Body style={s.body}>
        <Container style={s.container}>
          <Heading style={s.headingMd}>{`${site.brandName} — atsisakyta dovanų kupono`}</Heading>
          <Hr style={s.hr} />
          <Section>
            <Text style={s.text}><strong>{next}</strong></Text>
            <Text style={s.text}>
              {refundDueDate
                ? `Grąžinkite ${byTransfer ? 'į sąskaitą, iš kurios buvo sumokėta' : 'tokiu pačiu būdu, kokiu buvo sumokėta'}, ir administravimo panelėje pažymėkite „Pažymėti grąžintu“.`
                : 'Kuponas nebuvo pažymėtas apmokėtu. Jei pavedimas vis dėlto ateis, grąžinkite jį pirkėjui.'}
            </Text>
            <Section style={s.detailBoxPlain}>
              <Text style={s.detailRow}><strong>Numeris:</strong> {number}</Text>
              <Text style={s.detailRow}><strong>Suma:</strong> {formatEuros(amount)}</Text>
              {name && <Text style={s.detailRow}><strong>Sutarties atsisako:</strong> {name}</Text>}
              <Text style={s.detailRow}><strong>Gauta:</strong> {formatDateLT(date)}, {time}</Text>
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
