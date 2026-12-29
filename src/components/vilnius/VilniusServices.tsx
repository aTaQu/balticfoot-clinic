import { Fragment } from 'react'
import Link from 'next/link'
import type { Service } from '../../../payload-types'
import { serviceOptions, UNKNOWN_SERVICE_SLUG } from '@/lib/serviceOptions'
import { formatDurationLabel, formatOptionDuration, formatPriceLabel } from '@/lib/servicePriceLabels'
import styles from './VilniusServices.module.css'

/** The client's conditions under the price list, verbatim. */
const CONDITIONS = [
  'Nurodyta procedūrų trukmė yra orientacinė ir priklauso nuo individualios būklės bei procedūros sudėtingumo.',
  'Paslaugų, kurių kaina nurodyta „nuo“, galutinė kaina suderinama prieš atliekant procedūrą.',
  'Papildomos mokamos procedūros atliekamos tik klientui sutikus.',
]

/**
 * "Paslaugos ir kainos" — one price per service (no per-specialist split,
 * unlike Šiauliai's `Services`). Rendered from the admin's active `services`,
 * already sorted by `order`, so a price edited in /admin shows here on the next
 * page load and always matches the booking wizard. Each row links to the
 * booking page with the service preselected. A service priced by nail count or
 * size gets a line per option under its name. A `category` is printed as a
 * heading above the first of its services; a service with options outside any
 * category is a heading itself.
 */

export default function VilniusServices({
  phone,
  services,
}: {
  phone: string
  services: Service[]
}) {
  const listed = services.filter((s) => s.slug !== UNKNOWN_SERVICE_SLUG)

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
            {listed.map((s, i) => {
              const options = serviceOptions(s)
              const heading = s.category && s.category !== listed[i - 1]?.category ? (
                <tr className={styles.category}>
                  <th scope="rowgroup" colSpan={4}>{s.category}</th>
                </tr>
              ) : null
              const book = (
                <td className={styles.book}>
                  <Link href={`/rezervacija?service=${s.slug}`} aria-label={`Registruotis: ${s.name}`}>
                    Registruotis →
                  </Link>
                </td>
              )
              if (options.length > 0) {
                return (
                  <Fragment key={s.id}>
                    {heading}
                    <tr className={`${styles.optionsHead} ${s.category ? '' : styles.ownHeading}`}>
                      <th scope="row" colSpan={3} className={styles.name}>{s.name}</th>
                      {book}
                    </tr>
                    {options.map((o) => {
                      const price = formatPriceLabel(o)
                      return (
                        <tr key={o.label} className={styles.option}>
                          <th scope="row" className={styles.optionName}>{o.label}</th>
                          <td className={styles.duration}>{formatOptionDuration(o)}</td>
                          <td className={styles.price} colSpan={2}>
                            <span className={styles.amount}>{price.amount}</span>
                            {price.note ? <span className={styles.optionNote}> {price.note}</span> : null}
                          </td>
                        </tr>
                      )
                    })}
                  </Fragment>
                )
              }
              const price = formatPriceLabel(s)
              return (
                <Fragment key={s.id}>
                  {heading}
                  <tr>
                    <th scope="row" className={styles.name}>{s.name}</th>
                    <td className={styles.duration}>{formatDurationLabel(s.duration, s.durationTo)}</td>
                    <td className={styles.price}>
                      <span className={styles.amount}>{price.amount}</span>
                      {price.note ? <span className={styles.priceNote}>{price.note}</span> : null}
                    </td>
                    {book}
                  </tr>
                </Fragment>
              )
            })}
          </tbody>
        </table>

        <ul className={styles.conditions}>
          {CONDITIONS.map((text) => <li key={text}>{text}</li>)}
          <li>
            Jeigu nežinote, kuri procedūra Jums tinkamiausia, registracijos metu pasirinkite{' '}
            <Link href={`/rezervacija?service=${UNKNOWN_SERVICE_SLUG}`}>
              „Nežinau, kokios procedūros man reikia“
            </Link>
            . Specialistas vizito metu įvertins Jūsų pėdų ir nagų būklę bei pasiūlys tinkamiausią
            priežiūros sprendimą.
          </li>
        </ul>
      </div>
    </section>
  )
}
