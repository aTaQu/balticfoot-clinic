import {
  Body, Container, Head, Heading, Hr, Html, Link, Preview,
  Section, Text,
} from '@react-email/components'
import type { ReviewPublishedEmailData } from '../types'
import { emailStyles as s } from '../styles'
import { resolveProfile } from '../../profile'

/**
 * Receipt to the reviewer (R5 #50; decisions #41): confirms publication and
 * carries the single-use Sutikimo atšaukimas link, so withdrawing consent is as
 * easy as giving it (GDPR Art. 7(3)). Opening the link only shows a confirm
 * button; nothing is erased until the reviewer confirms on the page.
 */
export function ReviewPublishedEmail({
  reviewerFirstName, practitionerName, text, withdrawalUrl, clinicEmail,
}: ReviewPublishedEmailData) {
  const { site } = resolveProfile()
  return (
    <Html lang="lt">
      <Head />
      <Preview>{`Jūsų atsiliepimas paskelbtas — ${site.brandName}`}</Preview>
      <Body style={s.body}>
        <Container style={s.container}>
          <Heading style={s.heading}>{site.brandName}</Heading>
          <Hr style={s.hr} />
          <Section>
            <Text style={s.text}>Sveiki, {reviewerFirstName},</Text>
            <Text style={s.text}>
              ačiū, kad pasidalijote nuomone. Jūsų atsiliepimas paskelbtas svetainėje. Viešai
              rodomas tik jūsų vardas ir pavardės pirmoji raidė.
            </Text>
            <Section style={s.detailBoxNeutral}>
              <Text style={s.detailRow}><strong>Specialistas:</strong> {practitionerName}</Text>
              <Hr style={s.hrInner} />
              <Text style={s.label}>JŪSŲ ATSILIEPIMAS</Text>
              <Text style={s.detailRow}>{text}</Text>
            </Section>
            <Text style={s.text}>
              Sutikimą skelbti atsiliepimą galite atšaukti bet kada. Atidarę nuorodą ir patvirtinę,
              atsiliepimą iš karto pašalinsite, o jūsų duomenys bus ištrinti.
            </Text>
            <Text style={s.text}>
              <Link href={withdrawalUrl} style={s.link}>Atšaukti sutikimą ir ištrinti atsiliepimą</Link>
            </Text>
            <Text style={s.text}>
              Nuoroda veikia vieną kartą, todėl šio laiško nepersiųskite kitiems. Jei nuoroda
              neveikia, parašykite mums:{' '}
              <Link href={`mailto:${clinicEmail}`} style={s.link}>{clinicEmail}</Link>
            </Text>
          </Section>
          <Hr style={s.hr} />
          <Text style={s.footer}>{`${site.brandName} ${site.venue.nominative}`}</Text>
        </Container>
      </Body>
    </Html>
  )
}
