import {
  Body, Container, Head, Heading, Hr, Html, Preview,
  Section, Text, Link,
} from '@react-email/components'
import type { BookingEmailData } from '../types'
import { emailStyles as s } from '../styles'
import { resolveProfile } from '../../profile'

export function BookingReceivedEmail({ patientName, serviceName, date, time, clinicPhone }: BookingEmailData) {
  const { site } = resolveProfile()
  return (
    <Html lang="lt">
      <Head />
      <Preview>{`Jūsų vizito užklausa gauta — ${site.brandName}`}</Preview>
      <Body style={s.body}>
        <Container style={s.container}>
          <Heading style={s.heading}>{site.brandName}</Heading>
          <Hr style={s.hr} />
          <Section>
            <Text style={s.text}>Sveiki, {patientName},</Text>
            <Text style={s.text}>
              gavome jūsų užklausą dėl vizito. Netrukus ją peržiūrėsime ir
              patvirtinsime arba susisieksime dėl tinkamiausio laiko.
            </Text>
            <Section style={s.detailBoxNeutral}>
              <Text style={s.detailRow}><strong>Paslauga:</strong> {serviceName}</Text>
              <Text style={s.detailRow}><strong>Data:</strong> {date}</Text>
              <Text style={s.detailRow}><strong>Laikas:</strong> {time}</Text>
            </Section>
            <Text style={s.text}>
              Jei turite klausimų, skambinkite:{' '}
              <Link href={`tel:${clinicPhone}`} style={s.link}>{clinicPhone}</Link>
            </Text>
          </Section>
          <Hr style={s.hr} />
          <Text style={s.footer}>{`${site.brandName} ${site.venue.nominative} · ${site.city}`}</Text>
        </Container>
      </Body>
    </Html>
  )
}
