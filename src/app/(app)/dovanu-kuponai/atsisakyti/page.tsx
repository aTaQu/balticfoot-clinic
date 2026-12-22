import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import Navigation from '@/components/Navigation'
import Footer from '@/components/Footer'
import { loadGiftVoucherTerms } from '@/lib/giftVoucherTerms'
import { resolveProfile } from '@/lib/profile'
import form from '../../atsiliepimai/rasyti/ReviewForm.module.css'
import WithdrawalForm from './WithdrawalForm'

export const dynamic = 'force-dynamic'

export function generateMetadata(): Metadata {
  const { giftCards, site } = resolveProfile()
  if (!giftCards) return {}
  return {
    title: `Sutarties atsisakymas | ${site.clinicName}`,
    robots: { index: false, follow: false },
  }
}

/**
 * Withdraw from a gift voucher purchase (G5 #66). Up as long as the terms are,
 * not only while sales are open: coupons already sold still need it. Emails link
 * here with `?numeris=`; opening the page changes nothing.
 */
export default async function GiftVoucherWithdrawalPage({
  searchParams,
}: {
  searchParams: Promise<{ numeris?: string | string[] }>
}) {
  const payload = await getPayload({ config: configPromise })
  if (!(await loadGiftVoucherTerms(payload))) notFound()
  const settings = await payload.findGlobal({ slug: 'clinic-settings' })
  const { numeris } = await searchParams

  return (
    <>
      <Navigation />
      <main className={form.page}>
        <div className="container">
          <div className={form.inner}>
            <h1 className={form.title}>Sutarties atsisakymas</h1>
            <WithdrawalForm number={typeof numeris === 'string' ? numeris : ''} clinicEmail={settings.email} />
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
