import {
  Body, Container, Head, Heading, Hr, Html, Link, Preview,
  Section, Text,
} from '@react-email/components'
import type { NewReviewAlertEmailData } from '../types'
import { emailStyles as s } from '../styles'
import { resolveProfile } from '../../profile'

/**
 * Owner alert for a newly published review (#40): the tripwire that lets staff
 * spot spam or abuse within minutes. Carries only what is public ("Vardas P.")
 * plus the text — never the reviewer's surname or email.
 */
export function NewReviewAlertEmail({
  practitionerName, reviewerName, text, adminUrl,
}: NewReviewAlertEmailData) {
  const { site } = resolveProfile()
  return (
    <Html lang="lt">
      <Head />
      <Preview>Naujas atsiliepimas apie {practitionerName}</Preview>
      <Body style={s.body}>
        <Container style={s.container}>
          <Heading style={s.headingMd}>{`${site.brandName} — naujas atsiliepimas`}</Heading>
          <Hr style={s.hr} />
          <Section>
            <Text style={s.text}>
              Svetainėje ką tik paskelbtas naujas atsiliepimas. Jei jis pažeidžia
              atsiliepimų taisykles, jį galima pašalinti administravimo panelėje.
            </Text>
            <Section style={s.detailBoxPlain}>
              <Text style={s.detailRow}><strong>Specialistas:</strong> {practitionerName}</Text>
              <Text style={s.detailRow}><strong>Autorius:</strong> {reviewerName}</Text>
              <Hr style={s.hrInner} />
              <Text style={s.label}>ATSILIEPIMAS</Text>
              <Text style={s.detailRow}>{text}</Text>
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
