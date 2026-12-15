import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import Navigation from '@/components/Navigation'
import Footer from '@/components/Footer'
import { SITE_URL } from '@/lib/constants'
import { formatMonthYearLT } from '@/lib/format'
import { resolveProfile } from '@/lib/profile'
import { getReviewPageGroups } from '@/lib/reviewQueries'
import {
  REVIEWS_PATH,
  firstNameAccusativeLT,
  readReviewPages,
  reviewPageHref,
  reviewPageParamKeys,
  reviewsCountLabel,
  specialistAnchor,
} from '@/lib/reviewPaging'
import ReviewsDisclosure from './ReviewsDisclosure'
import styles from './page.module.css'

export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: `Atsiliepimai — ${resolveProfile().site.clinicName}`,
    description:
      'Atsiliepimai apie mūsų specialistes, paskelbti iš karto ir nefiltruoti. Kaip tvarkome atsiliepimus.',
    alternates: { canonical: `${SITE_URL}${REVIEWS_PATH}` },
  }
}

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

/**
 * `/atsiliepimai` — every published review, per Specialistas (spec #43 "Public
 * UI", ticket R3 #48; decision #42, prototype variant D's page).
 *
 * - The full "Kaip tvarkome atsiliepimus" disclosure first (`#kaip-tvarkome`).
 * - Jump links, then one section per active Specialistas
 *   (`#specialistas-<id>`, which R2's thank-you page links to).
 * - 10 reviews per page, newest first, with plain numbered server-rendered
 *   links: each Specialistas has her own param (`?veneta=2`), so paging one
 *   never resets another. No JavaScript.
 * - A Specialistas with no reviews keeps her section, with the write button.
 *
 * Indexable and in the sitemap; no Review/AggregateRating schema (#38). The H1
 * never says "pacientai" (visits are not checked). 404 unless `profile.reviews`.
 */
export default async function AtsiliepimaiPage({ searchParams }: Props) {
  if (!resolveProfile().reviews) notFound()
  const params = await searchParams

  const payload = await getPayload({ config: configPromise })
  // Page params are keyed by first name (`?veneta=2`), so they are read once
  // the query module has loaded the active Specialistai.
  let keys = new Map<number, string>()
  let pages: Record<number, number> = {}
  const [groups, settings] = await Promise.all([
    getReviewPageGroups(payload, (specialists) => {
      keys = reviewPageParamKeys(specialists)
      pages = readReviewPages(params, keys)
      return pages
    }),
    payload.findGlobal({ slug: 'clinic-settings' }),
  ])

  return (
    <>
      <Navigation />
      <main className={styles.page}>
        <div className="container">
          <div className="section-label">Atsiliepimai</div>
          <h1 className={styles.title}>Atsiliepimai</h1>
          <p className={styles.intro}>Atsiliepimai apie mūsų specialistes.</p>

          <ReviewsDisclosure clinicEmail={settings.email} />

          {groups.length > 1 ? (
            <nav className={styles.jump} aria-label="Specialistės">
              {groups.map(({ specialist, count }) => (
                <a key={specialist.id} href={`#${specialistAnchor(specialist.id)}`}>
                  {specialist.photo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={specialist.photo.url} alt="" width={36} height={36} className={styles.jumpAvatar} />
                  ) : null}
                  {specialist.name.split(/\s+/)[0]} ({count})
                </a>
              ))}
            </nav>
          ) : null}

          {groups.map(({ specialist, count, reviews, page, totalPages }) => {
            const writeHref = `${REVIEWS_PATH}/rasyti?specialistas=${specialist.id}`
            const headingId = `${specialistAnchor(specialist.id)}-heading`
            return (
              <section
                key={specialist.id}
                id={specialistAnchor(specialist.id)}
                className={styles.specialist}
                aria-labelledby={headingId}
              >
                <div className={styles.specialistHead}>
                  {specialist.photo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={specialist.photo.url}
                      alt=""
                      width={110}
                      height={110}
                      className={styles.avatar}
                    />
                  ) : null}
                  <div className={styles.grow}>
                    <h2 id={headingId} className={styles.specialistName}>
                      {specialist.name}
                    </h2>
                    <div className={styles.meta}>{reviewsCountLabel(count)}</div>
                  </div>
                  {/* With no reviews the empty state below carries the button. */}
                  {count > 0 ? (
                    <Link href={writeHref} className="btn btn-primary">
                      Parašyti atsiliepimą
                    </Link>
                  ) : null}
                </div>

                {reviews.length > 0 ? (
                  <div className={styles.list}>
                    {reviews.map((r) => (
                      <figure key={r.id} className={styles.item}>
                        <figcaption className={styles.meta}>
                          <b>{r.reviewerName}</b>
                          <br />
                          {formatMonthYearLT(r.createdAt)}
                        </figcaption>
                        <blockquote className={styles.text}>{r.text}</blockquote>
                      </figure>
                    ))}
                  </div>
                ) : (
                  <div className={styles.empty}>
                    <p>Apie {firstNameAccusativeLT(specialist.name)} atsiliepimų dar nėra.</p>
                    <Link href={writeHref} className="btn btn-ghost">
                      Parašyti atsiliepimą
                    </Link>
                  </div>
                )}

                {totalPages > 1 ? (
                  <nav className={styles.pager} aria-label={`${specialist.name}: atsiliepimų puslapiai`}>
                    {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) =>
                      n === page ? (
                        <span key={n} className={styles.pageCurrent} aria-current="page">
                          {n}
                        </span>
                      ) : (
                        // A plain link: a full server render that lands on
                        // her section's anchor, no client JS involved.
                        <a
                          key={n}
                          href={reviewPageHref(pages, keys, specialist.id, n)}
                          className={styles.pageLink}
                        >
                          {n}
                        </a>
                      ),
                    )}
                  </nav>
                ) : null}
              </section>
            )
          })}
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
