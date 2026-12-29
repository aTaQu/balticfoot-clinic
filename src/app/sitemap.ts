export const dynamic = 'force-dynamic'

import type { MetadataRoute } from 'next'
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import { SITE_URL } from '@/lib/constants'
import { loadGiftVoucherOffer } from '@/lib/giftVoucherOrder'
import { VOUCHER_ORDER_PATH } from '@/lib/giftVoucherRules'
import { resolveProfile } from '@/lib/profile'
import { UNKNOWN_SERVICE_SLUG } from '@/lib/serviceOptions'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const payload = await getPayload({ config: configPromise })

  const [servicesResult, postsResult, giftVoucherOffer] = await Promise.all([
    payload.find({
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      collection: 'services' as any,
      // "Nežinau" is a choice in the booking form, not a page to find.
      where: { active: { equals: true }, slug: { not_equals: UNKNOWN_SERVICE_SLUG } },
      depth: 0,
      limit: 100,
    }),
    payload.find({
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      collection: 'blog-posts' as any,
      where: { status: { equals: 'published' } },
      depth: 0,
      limit: 1000,
    }),
    loadGiftVoucherOffer(payload),
  ])

  return [
    { url: SITE_URL, changeFrequency: 'weekly', priority: 1.0 },
    { url: `${SITE_URL}/blog`, changeFrequency: 'weekly', priority: 0.6 },
    // Indexable reviews page (R3 #48) — only where the reviews feature is on.
    ...(resolveProfile().reviews
      ? [{ url: `${SITE_URL}/atsiliepimai`, changeFrequency: 'weekly' as const, priority: 0.6 }]
      : []),
    // Gift vouchers (G3 #64) — only while they are on sale.
    ...(giftVoucherOffer
      ? [{ url: `${SITE_URL}${VOUCHER_ORDER_PATH}`, changeFrequency: 'monthly' as const, priority: 0.8 }]
      : []),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ...servicesResult.docs.map((s: any) => ({
      url: `${SITE_URL}/paslaugos/${s.slug}`,
      changeFrequency: 'monthly' as const,
      priority: 0.8,
    })),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ...postsResult.docs.map((p: any) => ({
      url: `${SITE_URL}/blog/${p.slug}`,
      changeFrequency: 'weekly' as const,
      priority: 0.7,
      lastModified: p.updatedAt ? new Date(p.updatedAt) : undefined,
    })),
  ]
}
