import Image from 'next/image'
import styles from '../Hero.module.css'

/**
 * Vilnius (PODOTORIUM) hero — copy from the client doc ("Pagrindinis blokas").
 * Reuses the shared Hero styles; the Šiauliai `Hero.tsx` is untouched.
 * No stat row: the doc gives none, and Šiauliai's (15+ years, 1900+ visitors)
 * are that clinic's numbers.
 */
export default function VilniusHero({ phone }: { phone: string }) {
  return (
    <section className={styles.hero} id="virsus" aria-labelledby="hero-heading">
      <div className={styles.heroBg} aria-hidden="true" />

      <div className="container">
        <div className={styles.heroInner}>
          <div className={styles.heroContent}>
            <div className={`${styles.heroEyebrow} ${styles.heroEnter}`}>
              PODOTORIUM · Pėdų sanatorija
            </div>

            <h1 id="hero-heading" className={`${styles.heroEnter} ${styles.heroEnterDelay1}`} style={{ marginBottom: '1.25rem' }}>
              Podologas <em className={styles.heroEm}>Vilniuje</em>
            </h1>

            <div className={`${styles.heroBody} ${styles.heroEnter} ${styles.heroEnterDelay2}`}>
              <p>
                Profesionali pėdų, nagų ir odos priežiūra naujame podologijos centre
                Linkmenų g. 13. Registracija internetu ir telefonu nuo sausio 18 d.
              </p>
            </div>

            <div className={`${styles.heroActions} ${styles.heroEnter} ${styles.heroEnterDelay3}`} style={{ marginBottom: '1rem' }}>
              <a href="#registracija" className="btn btn-primary">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                  <line x1="16" y1="2" x2="16" y2="6" />
                  <line x1="8" y1="2" x2="8" y2="6" />
                  <line x1="3" y1="10" x2="21" y2="10" />
                </svg>
                Registruotis vizitui
              </a>
              <a href="#paslaugos" className="btn btn-ghost">
                Paslaugos ir kainos
              </a>
            </div>

            <p className={`${styles.heroEnter} ${styles.heroEnterDelay3}`} style={{ fontSize: '0.875rem', color: 'var(--stone)' }}>
              Procedūros atliekamos tik iš anksto užsiregistravus.
            </p>

            <div className={`${styles.heroEnter} ${styles.heroEnterDelay4}`} style={{ marginTop: '1.75rem' }}>
              <a href={`tel:${phone.replace(/\s/g, '')}`} className={styles.heroPhone}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07A19.5 19.5 0 013.07 9.81 19.79 19.79 0 01.01 1.18 2 2 0 012 0h3a2 2 0 012 1.72c.127.96.361 1.903.7 2.81a2 2 0 01-.45 2.11L6.09 7.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0122 16.92z" />
                </svg>
                {phone}
              </a>
            </div>
          </div>

          <div className={`${styles.heroImageWrap} ${styles.heroEnter} ${styles.heroEnterDelay2}`} aria-hidden="true">
            <div className={styles.heroImageFrame}>
              <Image
                src="/images/vilnius/lilija-piruska.webp"
                alt="Lilija Piruška, PODOTORIUM pėdų ir nagų priežiūros specialistė"
                fill
                priority
                style={{ objectFit: 'cover', objectPosition: 'center 20%' }}
                sizes="(max-width: 480px) 100vw, (max-width: 900px) 520px, 45vw"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
