import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import Navigation from '@/components/Navigation'
import Footer from '@/components/Footer'
import { SITE_URL } from '@/lib/constants'
import { formatDateLT } from '@/lib/format'
import { loadGiftVoucherOffer } from '@/lib/giftVoucherOrder'
import { VOUCHER_ORDER_PATH, vilniusDay } from '@/lib/giftVoucherRules'
import { resolveProfile } from '@/lib/profile'
import form from '../atsiliepimai/rasyti/ReviewForm.module.css'
import OrderForm from './OrderForm'

export const dynamic = 'force-dynamic'

export function generateMetadata(): Metadata {
  const { giftCards, site } = resolveProfile()
  if (!giftCards) return {}
  return {
    title: `Dovanų kuponai | ${site.clinicName}`,
    description: `Dovanų kuponas ${giftCards.covers}. Užsakykite internetu, kuponą atsiųsime el. paštu.`,
    alternates: { canonical: `${SITE_URL}${VOUCHER_ORDER_PATH}` },
  }
}

/** Order a gift voucher (G3 #64). 404 while sales are closed, like the menu item and sitemap entry. */
export default async function GiftVoucherOrderPage() {
  const payload = await getPayload({ config: configPromise })
  const offer = await loadGiftVoucherOffer(payload)
  if (!offer) notFound()
  const settings = await payload.findGlobal({ slug: 'clinic-settings' })

  return (
    <>
      <Navigation />
      <main className={form.page}>
        <div className="container">
          <div className={form.inner}>
            <h1 className={form.title}>Dovanų kuponai</h1>
            <OrderForm
              amounts={offer.amounts}
              covers={offer.covers}
              validUntil={formatDateLT(vilniusDay(offer.validUntil))}
              clinicEmail={settings.email}
            />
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
