export const dynamic = 'force-dynamic'

import { getPayload } from 'payload'
import configPromise from '@payload-config'
import type { Metadata } from 'next'
import type { Service, ClinicSetting } from '../../../payload-types'
import Navigation from '@/components/Navigation'
import Hero from '@/components/Hero'
import Services from '@/components/Services'
import Trust from '@/components/Trust'
import Quote from '@/components/Quote'
import About from '@/components/About'
import PractitionersTeam from '@/components/PractitionersTeam'
import Gallery from '@/components/Gallery'
import ReviewsSection from '@/components/ReviewsSection'
import Contact from '@/components/Contact'
import BookingWizard from '@/components/BookingWizard/BookingWizard'
import Footer from '@/components/Footer'
import ScrollRevealInit from '@/components/ScrollRevealInit'
import { SITE_URL } from '@/lib/constants'
import { ALL_SERVICE_ITEMS } from '@/lib/services-catalog'
import { resolveProfile } from '@/lib/profile'
import VilniusHomepage from '@/components/vilnius/VilniusHomepage'

export const metadata: Metadata = {
  alternates: { canonical: `${SITE_URL}/` },
}

const DAY_SCHEMA: Record<string, string> = {
  monday: 'Mo', tuesday: 'Tu', wednesday: 'We',
  thursday: 'Th', friday: 'Fr', saturday: 'Sa',
}

const DAY_LONG_LT: Record<string, string> = {
  monday: 'Pirmadienis', tuesday: 'Antradienis', wednesday: 'Trečiadienis',
  thursday: 'Ketvirtadienis', friday: 'Penktadienis', saturday: 'Šeštadienis',
}

export default async function Home() {
  const payload = await getPayload({ config: configPromise })

  // Team section is profile-gated (map #14 / ticket #17): Vilnius renders the
  // `practitioners` collection; Šiauliai renders the hardcoded `About` section,
  // byte-for-byte as before.
  const profile = resolveProfile()

  const [servicesResult, settings] = await Promise.all([
    payload.find({
      collection: 'services',
      where: { active: { equals: true } },
      limit: 20,
      sort: 'name',
    }),
    payload.findGlobal({ slug: 'clinic-settings' }) as Promise<ClinicSetting>,
  ])

  const allServices = servicesResult.docs as Service[]

  // Veneta-only services are bookable by phone only — exclude from the wizard.
  const venetaOnlySlugs = new Set(
    ALL_SERVICE_ITEMS.filter((i) => i.venetaOnly && i.slug).map((i) => i.slug as string),
  )
  const bookableServices = allServices.filter((s) => !venetaOnlySlugs.has(s.slug))

  const openDays = settings.openDays ?? []

  // schema.org openingHours: ["Mo 09:00-18:00", "Tu 09:00-18:00", ...]
  const openingHours = openDays.map(
    (d) => `${DAY_SCHEMA[d] ?? d} ${settings.workingHoursStart}-${settings.workingHoursEnd}`,
  )

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'MedicalBusiness',
    name: settings.clinicName,
    telephone: settings.phone,
    email: settings.email,
    address: {
      '@type': 'PostalAddress',
      streetAddress: settings.address,
    },
    openingHours,
  }

  // Pre-format hours label for Contact (client component)
  const firstDay = DAY_LONG_LT[openDays[0]] ?? openDays[0] ?? ''
  const lastDay = DAY_LONG_LT[openDays[openDays.length - 1]] ?? openDays[openDays.length - 1] ?? ''
  const daysLabel = openDays.length > 1 ? `${firstDay}–${lastDay}` : firstDay
  const hoursDisplay = `${daysLabel}\n${settings.workingHoursStart}–${settings.workingHoursEnd}`

  // Vilnius (PODOTORIUM) has its own homepage content (client doc 2026-12-08).
  // Everything below this branch is the Šiauliai homepage, unchanged.
  if (profile.key === 'vilnius') {
    return (
      <VilniusHomepage
        settings={settings}
        services={allServices}
        hoursDisplay={hoursDisplay}
        mapUrl={profile.site.mapUrl}
        jsonLd={jsonLd}
      />
    )
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <ScrollRevealInit />
      <Navigation />
      <main>
        <Hero phone={settings.phone} />
        <Services />
        <Trust />
        {profile.multiPractitioner ? (
          <PractitionersTeam />
        ) : (
          <About phone={settings.phone} />
        )}
        {/* Per-specialist reviews (spec #43, R3 #48) in the slot the placeholder
            Testimonials left (R0, #44). No section at all with `reviews` off. */}
        {profile.reviews ? <ReviewsSection /> : null}
        <Gallery />
        <Quote />
        <BookingWizard services={bookableServices} phone={settings.phone} />
        <Contact
          phone={settings.phone}
          email={settings.email}
          address={settings.address}
          hoursDisplay={hoursDisplay}
          mapUrl={profile.site.mapUrl}
        />
      </main>
      <Footer
        phone={settings.phone}
        email={settings.email}
        address={settings.address}
        workingHoursStart={settings.workingHoursStart}
        workingHoursEnd={settings.workingHoursEnd}
        openDays={openDays}
      />
    </>
  )
}
