import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import Navigation from '@/components/Navigation'
import Footer from '@/components/Footer'
import GiftVoucherTerms from '@/components/GiftVoucherTerms'
import { SITE_URL } from '@/lib/constants'
import { VOUCHER_TERMS_PATH } from '@/lib/giftVoucherRules'
import { loadGiftVoucherTerms } from '@/lib/giftVoucherTerms'
import { resolveProfile } from '@/lib/profile'
import styles from '../../privatumo-politika/PrivatumoPage.module.css'

export const dynamic = 'force-dynamic'

export function generateMetadata(): Metadata {
  const { giftCards, site } = resolveProfile()
  if (!giftCards) return {}
  return {
    title: `Dovanų kuponų taisyklės | ${site.clinicName}`,
    alternates: { canonical: `${SITE_URL}${VOUCHER_TERMS_PATH}` },
  }
}

/** Gift voucher terms (G2 #63). 404 where `loadGiftVoucherTerms` has none to show. */
export default async function GiftVoucherTermsPage() {
  const payload = await getPayload({ config: configPromise })
  const terms = await loadGiftVoucherTerms(payload)
  if (!terms) notFound()
  const settings = await payload.findGlobal({ slug: 'clinic-settings' })

  return (
    <>
      <Navigation />
      <main>
        <div className="container">
          <div className={styles.content}>
            <h1>Dovanų kuponų taisyklės</h1>
            <GiftVoucherTerms terms={terms} />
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
