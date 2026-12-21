import { getPayload } from 'payload'
import configPromise from '@payload-config'
import type { Service, ClinicSetting } from '../../../payload-types'
import Navigation from '@/components/Navigation'
import PractitionersTeam from '@/components/PractitionersTeam'
import Gallery, { type GalleryItem } from '@/components/Gallery'
import Contact from '@/components/Contact'
import BookingWizard from '@/components/BookingWizard/BookingWizard'
import Footer from '@/components/Footer'
import ScrollRevealInit from '@/components/ScrollRevealInit'
import { offeredServices, type RelationshipValue } from '@/lib/practitioners'
import { bookingClinicLabel, resolveProfile } from '@/lib/profile'
import VilniusHero from './VilniusHero'
import VilniusAbout from './VilniusAbout'
import VilniusServices from './VilniusServices'
import VilniusHowToBook from './VilniusHowToBook'
import VilniusLocation from './VilniusLocation'
import VilniusFaq from './VilniusFaq'

/**
 * The Vilnius (PODOTORIUM) homepage — the client's content doc of 2026-12-08.
 * Rendered by `app/(app)/page.tsx` only under the vilnius profile; the Šiauliai
 * homepage JSX there is unchanged.
 */

const GALLERY: GalleryItem[] = [
  { src: '/images/vilnius/proceduru-kabinetas.webp', alt: 'Procedūrų kabinetas su podologine kėde', span: 'normal' },
  { src: '/images/vilnius/registratura.webp', alt: 'Registratūra ir pėdų priežiūros priemonių lentynos', span: 'normal' },
  { src: '/images/vilnius/iejimas.webp', alt: 'Įėjimas ir laukiamasis', span: 'normal' },
]

interface VilniusHomepageProps {
  settings: ClinicSetting
  services: Service[]
  hoursDisplay: string
  mapUrl: string
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  jsonLd: Record<string, any>
}

export default async function VilniusHomepage({
  settings,
  services,
  hoursDisplay,
  mapUrl,
  jsonLd,
}: VilniusHomepageProps) {
  // Same booking set-up as /rezervacija in grafikas mode: auto-select the
  // launch team-of-one practitioner and offer only her services.
  const payload = await getPayload({ config: configPromise })
  const practitioners = await payload.find({
    // Vilnius-only collection — absent from the siauliai-built types.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    collection: 'practitioners' as any,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    where: { active: { equals: true } } as any,
    sort: 'order',
    limit: 50,
    depth: 0,
  })
  const selected = practitioners.docs[0] as
    | { id: string | number; excludedServices?: RelationshipValue[] | null }
    | undefined
  const bookable = offeredServices(services, selected?.excludedServices)

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <ScrollRevealInit />
      <Navigation />
      <main>
        <VilniusHero phone={settings.phone} />
        <VilniusAbout />
        <VilniusServices phone={settings.phone} />
        <PractitionersTeam />
        <Gallery items={GALLERY} />
        <VilniusHowToBook phone={settings.phone} />
        <BookingWizard
          services={bookable}
          phone={settings.phone}
          practitionerId={selected?.id ?? null}
          clinicLabel={bookingClinicLabel(resolveProfile().site)}
        />
        <VilniusFaq />
        <Contact
          phone={settings.phone}
          email={settings.email}
          address={settings.address}
          hoursDisplay={hoursDisplay}
          mapUrl={mapUrl}
        />
        <VilniusLocation mapUrl={mapUrl} />
      </main>
      <Footer
        phone={settings.phone}
        email={settings.email}
        address={settings.address}
        workingHoursStart={settings.workingHoursStart}
        workingHoursEnd={settings.workingHoursEnd}
        openDays={settings.openDays ?? []}
      />
    </>
  )
}
