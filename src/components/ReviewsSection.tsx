import Link from 'next/link'
import { getPayload } from 'payload'
import configPromise from '@payload-config'
import { HOMEPAGE_REVIEWS_PER_SPECIALIST, getHomepageReviewGroups } from '@/lib/reviewQueries'
import {
  REVIEWS_PATH,
  firstNameAccusativeLT,
  reviewsCountLabel,
  specialistAnchor,
} from '@/lib/reviewPaging'
import { formatMonthYearLT } from '@/lib/format'
import styles from './ReviewsSection.module.css'

/**
 * Homepage "Atsiliepimai" section (spec #43 "Public UI", ticket R3 #48;
 * decision #42, prototype variant B). Takes the slot the placeholder
 * `Testimonials` left (R0, #44), between "Mūsų komanda" and the gallery.
 *
 * One column per active Specialistas (`practitioners.order`), wrapping into a
 * grid beyond two: photo, name, published count, her 3 newest reviews, then
 * "Visi N atsiliepimų →" (only when there are more than 3) and "Parašyti
 * atsiliepimą". A one-line disclosure links to the full rules on
 * `/atsiliepimai`. Rendered by the homepage only under `profile.reviews`.
 *
 * Wording rules (#38/#41/#42): headings never claim "pacientai" (visits are not
 * checked), no average or rating, no Review schema markup, newest first with
 * nothing featured.
 */
export default async function ReviewsSection() {
  const payload = await getPayload({ config: configPromise })
  const groups = await getHomepageReviewGroups(payload)
  if (groups.length === 0) return null

  return (
    <section className={styles.reviews} id="atsiliepimai" aria-labelledby="reviews-heading">
      <div className="container">
        <div className={`${styles.header} reveal`}>
          <div className="section-label">Atsiliepimai</div>
          <h2 id="reviews-heading">Atsiliepimai apie mūsų specialistes</h2>
        </div>

        <div className={styles.columns}>
          {groups.map(({ specialist, count, reviews }, i) => {
            const writeHref = `${REVIEWS_PATH}/rasyti?specialistas=${specialist.id}`
            return (
              <div key={specialist.id} className={`${styles.column} reveal reveal-delay-${(i % 2) + 1}`}>
                <div className={styles.columnHead}>
                  {specialist.photo ? (
                    // Media may be served from R2; a plain img avoids coupling
                    // to next/image remote-domain config (as PractitionersTeam).
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={specialist.photo.url}
                      alt=""
                      className={styles.avatar}
                      width={68}
                      height={68}
                      loading="lazy"
                    />
                  ) : null}
                  <div>
                    <h3 className={styles.name}>{specialist.name}</h3>
                    <div className={styles.meta}>{reviewsCountLabel(count)}</div>
                  </div>
                </div>

                {reviews.length > 0 ? (
                  reviews.map((r) => (
                    <figure key={r.id} className={styles.review}>
                      <blockquote className={styles.text}>{r.text}</blockquote>
                      <figcaption className={styles.meta}>
                        <b>{r.reviewerName}</b> · {formatMonthYearLT(r.createdAt)}
                      </figcaption>
                    </figure>
                  ))
                ) : (
                  <p className={styles.empty}>
                    Apie {firstNameAccusativeLT(specialist.name)} atsiliepimų dar nėra.
                  </p>
                )}

                <div className={styles.columnFoot}>
                  {count > HOMEPAGE_REVIEWS_PER_SPECIALIST ? (
                    <Link
                      href={`${REVIEWS_PATH}#${specialistAnchor(specialist.id)}`}
                      className={styles.allLink}
                    >
                      Visi {reviewsCountLabel(count)} →
                    </Link>
                  ) : null}
                  <Link href={writeHref} className="btn btn-ghost">
                    Parašyti atsiliepimą
                  </Link>
                </div>
              </div>
            )
          })}
        </div>

        <p className={styles.disclosure}>
          Skelbiame visus atsiliepimus iš karto ir nešaliname dėl to, kad jie neigiami.{' '}
          <Link href={`${REVIEWS_PATH}#kaip-tvarkome`}>Kaip tvarkome atsiliepimus</Link>
        </p>
      </div>
    </section>
  )
}
