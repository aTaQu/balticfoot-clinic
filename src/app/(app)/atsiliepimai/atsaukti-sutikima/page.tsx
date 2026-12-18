import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import Navigation from '@/components/Navigation'
import Footer from '@/components/Footer'
import { resolveProfile } from '@/lib/profile'
import WithdrawConsent from './WithdrawConsent'
import styles from './WithdrawConsent.module.css'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Sutikimo atšaukimas — Baltic Foot',
  // A per-reviewer page reached only from the receipt email.
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
}

/**
 * `/atsiliepimai/atsaukti-sutikima#<token>` — Sutikimo atšaukimas (spec #43,
 * ticket R5 #50), linked from the `review-published` receipt email.
 *
 * Opening it erases NOTHING: the token is in the URL fragment, which a GET never
 * sends to the server, and the page only shows a confirm button. The client
 * component POSTs the token to `/api/reviews/withdraw` on that click. Gated by
 * `profile.reviews`.
 */
export default async function AtsauktiSutikimaPage() {
  if (!resolveProfile().reviews) notFound()

  const payload = await getPayload({ config: configPromise })
  const settings = await payload.findGlobal({ slug: 'clinic-settings' })

  return (
    <>
      <Navigation />
      <main className={styles.page}>
        <div className="container">
          <div className={styles.inner}>
            <div className="section-label">Atsiliepimai</div>
            <WithdrawConsent clinicEmail={settings.email} />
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
