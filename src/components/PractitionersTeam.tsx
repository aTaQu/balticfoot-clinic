import { getPayload } from 'payload'
import configPromise from '@payload-config'
import { RichText } from '@payloadcms/richtext-lexical/react'
import styles from './PractitionersTeam.module.css'

/**
 * Vilnius "Mūsų komanda" section (map #14 / ticket #17).
 *
 * Renders the `practitioners` collection (active only, `order` ascending) at the
 * shared homepage `#apie` placement. Rendered ONLY under `multiPractitioner`
 * (see the branch in `src/app/(app)/page.tsx`); under `siauliai` the hardcoded
 * `About.tsx` renders instead and this component — and its `practitioners`
 * query — never runs.
 *
 * The `practitioners` collection is Vilnius-only, so it is absent from the
 * generated `CollectionSlug` type (which is built under `siauliai`); the find
 * call and the doc shape are therefore locally typed.
 */

interface PractitionerCard {
  id: number | string
  name: string
  title?: string | null
  bio?: unknown
  credentials?: { credential: string; id?: string | null }[] | null
  photo?: { url?: string | null; alt?: string | null } | null
}

export default async function PractitionersTeam() {
  const payload = await getPayload({ config: configPromise })
  const result = await payload.find({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    collection: 'practitioners' as any,
    where: { active: { equals: true } },
    sort: 'order',
    depth: 1,
    limit: 50,
  })
  const practitioners = result.docs as unknown as PractitionerCard[]
  // A team of one (the Vilnius launch) gets a photo-beside-bio layout and a
  // singular heading instead of a lone stretched card under "Mūsų komanda".
  const single = practitioners.length === 1

  return (
    <section className={styles.team} id="apie" aria-labelledby="team-heading">
      <div className="container">
        <div className={`${styles.header} reveal`}>
          <div className="section-label">{single ? 'Specialistė' : 'Mūsų komanda'}</div>
          <h2 id="team-heading">Patirtis, kuria galima pasitikėti</h2>
          {single ? null : (
            <p className={styles.intro}>
              Patirtis, kruopštumas ir individualus požiūris — vertybės, kuriomis
              mūsų specialistai vadovaujasi kiekvieną dieną.
            </p>
          )}
        </div>

        <div className={`${styles.grid} ${single ? styles.single : ''}`}>
          {practitioners.map((p, i) => (
            <article key={p.id} className={`${styles.card} reveal reveal-delay-${(i % 3) + 1}`}>
              {p.photo?.url ? (
                <div className={styles.photoFrame}>
                  {/* Media is served from R2; a plain img avoids coupling to
                      next/image remote-domain config. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={p.photo.url}
                    alt={p.photo.alt ?? p.name}
                    className={styles.photo}
                    loading="lazy"
                  />
                </div>
              ) : null}

              <div className={styles.body}>
                <h3>{p.name}</h3>
                {p.title ? <p className={styles.title}>{p.title}</p> : null}
                {p.bio ? (
                  <div className={styles.bio}>
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    <RichText data={p.bio as any} />
                  </div>
                ) : null}
                {p.credentials && p.credentials.length > 0 ? (
                  <ul className={styles.creds}>
                    {p.credentials.map((c, idx) => (
                      <li key={c.id ?? idx}>{c.credential}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
