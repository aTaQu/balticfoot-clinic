import {
  Body, Container, Head, Heading, Hr, Html, Preview,
  Section, Text,
} from '@react-email/components'
import type { BookingCancelledAlertEmailData } from '../types'
import { emailStyles as s } from '../styles'
import { resolveProfile } from '../../profile'

export function BookingCancelledAlertEmail({
  patientName, serviceName, date, time, cancellationReason,
}: BookingCancelledAlertEmailData) {
  const { site } = resolveProfile()
  return (
    <Html lang="lt">
      <Head />
      <Preview>Vizitas atšauktas: {patientName} — {date} {time}</Preview>
      <Body style={s.body}>
        <Container style={s.container}>
          <Heading style={s.headingMd}>{`${site.brandName} — vizitas atšauktas`}</Heading>
          <Hr style={s.hr} />
          <Section>
            <Text style={s.text}>
              Vizitas buvo atšauktas. Laikas yra laisvas kitiems pacientams.
            </Text>
            <Section style={s.detailBoxRed}>
              <Text style={s.detailRow}><strong>Pacientas:</strong> {patientName}</Text>
              <Text style={s.detailRow}><strong>Paslauga:</strong> {serviceName}</Text>
              <Text style={s.detailRow}><strong>Data:</strong> {date}</Text>
              <Text style={s.detailRow}><strong>Laikas:</strong> {time}</Text>
              <Hr style={s.hrInner} />
              <Text style={s.detailRow}><strong>Priežastis:</strong> {cancellationReason}</Text>
            </Section>
          </Section>
          <Hr style={s.hr} />
          <Text style={s.footer}>{`${site.brandName} administracija`}</Text>
        </Container>
      </Body>
    </Html>
  )
}
