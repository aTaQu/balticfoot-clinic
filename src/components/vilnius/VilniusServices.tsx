import Link from 'next/link'
import { VILNIUS_SERVICES } from '@/lib/services-catalog.vilnius'
import styles from './VilniusServices.module.css'

/**
 * "Paslaugos ir kainos" — the client doc's price table: one price per service
 * (no per-specialist split, unlike Šiauliai's `Services`). Each row links to the
 * booking page with the service preselected.
 */
export default function VilniusServices({ phone }: { phone: string }) {
  return (
    <section className={styles.services} id="paslaugos" aria-labelledby="services-heading">
      <div className="container">
        <div className={`${styles.header} reveal`}>
          <div>
            <div className="section-label">Paslaugos ir kainos</div>
            <h2 id="services-heading">Pėdų, nagų ir odos priežiūra</h2>
            <p>
              Avanso mokėti nereikia, atsiskaitoma vizito metu grynaisiais arba
              pavedimu.
            </p>
          </div>
          <div className={styles.headerActions}>
            <a href="#registracija" className="btn btn-primary">Registruotis vizitui</a>
            <a href={`tel:${phone.replace(/\s/g, '')}`} className="btn btn-ghost">{phone}</a>
          </div>
        </div>

        <table className={`${styles.table} reveal`}>
          <thead>
            <tr>
              <th scope="col">Paslauga</th>
              <th scope="col">Trukmė</th>
              <th scope="col">Kaina</th>
              <th scope="col"><span className={styles.srOnly}>Registracija</span></th>
            </tr>
          </thead>
          <tbody>
            {VILNIUS_SERVICES.map((s) => (
              <tr key={s.slug}>
                <th scope="row" className={styles.name}>{s.name}</th>
                <td className={styles.duration}>{s.durationLabel}</td>
                <td className={styles.price}>{s.priceLabel}</td>
                <td className={styles.book}>
                  <Link href={`/rezervacija?service=${s.slug}`} aria-label={`Registruotis: ${s.name}`}>
                    Registruotis →
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
