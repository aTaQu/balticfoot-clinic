import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import Navigation from '@/components/Navigation'
import Footer from '@/components/Footer'
import { SITE_URL } from '@/lib/constants'
import { resolveProfile } from '@/lib/profile'
import ReviewForm, { type ReviewFormPractitioner } from './ReviewForm'
import styles from './ReviewForm.module.css'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Parašyti atsiliepimą — Baltic Foot',
  description: 'Parašykite atsiliepimą apie mūsų specialistę.',
  alternates: { canonical: `${SITE_URL}/atsiliepimai/rasyti/` },
}

type Props = { searchParams: Promise<{ specialistas?: string }> }

/**
 * `/atsiliepimai/rasyti?specialistas=<practitioner id>` — the review form (spec
 * #43, ticket R2 #47). The stable URL that the review groups (R3) and the
 * clinic's QR card link to; the id preselects the Specialistas. Only active
 * Specialistai are offered. Gated by `profile.reviews`.
 */
export default async function RasytiAtsiliepimaPage({ searchParams }: Props) {
  if (!resolveProfile().reviews) notFound()
  const { specialistas } = await searchParams

  const payload = await getPayload({ config: configPromise })
  const [practitionersResult, settings] = await Promise.all([
    payload.find({
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      collection: 'practitioners' as any,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      where: { active: { equals: true } } as any,
      sort: 'order',
      depth: 0,
      limit: 50,
    }),
    payload.findGlobal({ slug: 'clinic-settings' }),
  ])

  const practitioners: ReviewFormPractitioner[] = practitionersResult.docs.map((d) => {
    const doc = d as unknown as { id: number; name: string }
    return { id: doc.id, name: doc.name }
  })
  // Preselect only a currently active Specialistas; anything else → the picker.
  const preselected = practitioners.find((p) => String(p.id) === specialistas)?.id ?? null

  return (
    <>
      <Navigation />
      <main className={styles.page}>
        <div className="container">
          <div className={styles.inner}>
            <div className="section-label">Atsiliepimai</div>
            <h1 className={styles.title}>Parašyti atsiliepimą</h1>
            <ReviewForm practitioners={practitioners} preselectedId={preselected} />
          </div>
        </div>
      </main>
      <Footer
        phone={settings.phone}
        email={settings.email}
        address={settings.address}
        workingHoursStart={settings.workingHoursStart}
        workingHoursEnd={settings.workingHoursEnd}
        openDays={(settings.openDays ?? []) as string[]}
      />
    </>
  )
}
