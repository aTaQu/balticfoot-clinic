import { getPayload } from 'payload'
import configPromise from '@payload-config'
import type { Metadata } from 'next'
import type { Service, ClinicSetting } from '../../../../payload-types'
import Navigation from '@/components/Navigation'
import Footer from '@/components/Footer'
import BookingWizard from '@/components/BookingWizard/BookingWizard'
import ScrollRevealInit from '@/components/ScrollRevealInit'
import { SITE_URL } from '@/lib/constants'
import { VENETA_ONLY_SLUGS } from '@/lib/services-catalog'
import { bookingClinicLabel, resolveProfile, type ClinicKey } from '@/lib/profile'
import { offeredServices, type RelationshipValue } from '@/lib/practitioners'

export const dynamic = 'force-dynamic'

// Per-clinic title/description. Šiauliai's are verbatim the strings this page
// always had; a new clinic must add its own entry (type-checked by ClinicKey).
const META: Record<ClinicKey, { title: string; description: string }> = {
  siauliai: {
    title: 'Registracija vizitui | Baltic Foot',
    description:
      'Užsiregistruokite vizitui Baltic Foot podologijos klinikoje Šiauliuose. Pasirinkite paslaugą ir patogų laiką.',
  },
  vilnius: {
    title: 'Registracija vizitui | PODOTORIUM - pėdų sanatorija',
    description:
      'Užsiregistruokite vizitui PODOTORIUM podologijos centre Vilniuje, Linkmenų g. 13. Pasirinkite paslaugą ir patogų laiką.',
  },
}

export function generateMetadata(): Metadata {
  const meta = META[resolveProfile().key]
  return {
    title: meta.title,
    description: meta.description,
    alternates: { canonical: `${SITE_URL}/rezervacija` },
  }
}

type Props = { searchParams: Promise<{ service?: string }> }

export default async function RezervacijaPage({ searchParams }: Props) {
  const { service: serviceSlug } = await searchParams
  const profile = resolveProfile()

  const payload = await getPayload({ config: configPromise })

  const [servicesResult, settings] = await Promise.all([
    payload.find({
      collection: 'services',
      where: { active: { equals: true } },
      // Vilnius: the admin's price-list order, as on its homepage. Šiauliai's
      // `order` is hidden in the admin, so it stays alphabetical.
      sort: profile.key === 'vilnius' ? ['order', 'name'] : 'name',
      limit: 200,
    }),
    payload.findGlobal({ slug: 'clinic-settings' }) as Promise<ClinicSetting>,
  ])

  const allServices = servicesResult.docs as Service[]
  const openDays = (settings.openDays ?? []) as string[]

  // Service list + selected practitioner, per schedule model.
  // - windows (Šiauliai): today's path — drop the Veneta-only services, no
  //   practitioner concept.
  // - grafikas (Vilnius): auto-select the launch team-of-one practitioner and
  //   show only the services they offer (opt-out set, ticket #17).
  let services: Service[]
  let practitionerId: string | number | null = null

  if (profile.multiPractitioner) {
    const practitioners = await payload.find({
      // Vilnius-only collection — absent from the siauliai-built types.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      collection: 'practitioners' as any,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      where: { active: { equals: true } } as any,
      sort: 'order',
      limit: 50,
    })
    const selected = practitioners.docs[0] as
      | { id: string | number; excludedServices?: RelationshipValue[] | null }
      | undefined
    practitionerId = selected?.id ?? null
    services = offeredServices(allServices, selected?.excludedServices)
  } else {
    services = allServices.filter((s) => !VENETA_ONLY_SLUGS.has(s.slug))
  }

  const clinicLabel = bookingClinicLabel(profile.site)

  return (
    <>
      <Navigation />
      <ScrollRevealInit />
      <main>
        <BookingWizard
          services={services}
          preselectedSlug={serviceSlug ?? null}
          phone={settings.phone}
          practitionerId={practitionerId}
          askNotes={profile.key !== 'vilnius'}
          // Only clinics with their own brand pass a label (Šiauliai keeps the
          // wizard's default and its props stay exactly as before).
          {...(clinicLabel ? { clinicLabel } : {})}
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
