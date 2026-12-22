import Link from 'next/link'
import {
  SERVICE_CATEGORIES,
  VENETA_PHONE,
  PRICING_NOTE,
} from '@/lib/services-catalog'
import { formatPriceText, specialistPrices } from '@/lib/servicePriceLabels'
import type { Service } from '../../payload-types'
import styles from './Services.module.css'

function PriceLabel({ service }: { service: Service }) {
  const split = specialistPrices(service)
  if (split) {
    return (
      <ul className={styles.priceSplitList}>
        <li>
          <span className={styles.priceSplitWho}>Pas Venetą</span>
          <span className={styles.priceSplitAmount}>{split.veneta}</span>
        </li>
        <li>
          <span className={styles.priceSplitWho}>Pas Liną</span>
          <span className={styles.priceSplitAmount}>{split.lina}</span>
        </li>
      </ul>
    )
  }
  return <span className={styles.serviceCardPrice}>{formatPriceText(service)}</span>
}

/**
 * Šiauliai price list. The layout and wording come from `services-catalog.ts`,
 * the prices from the admin's active `services`. An item whose service was
 * deactivated or deleted is left out, so the list never shows a price that
 * nobody can edit.
 */
export default function Services({ services }: { services: Service[] }) {
  const bySlug = new Map(services.map((s) => [s.slug, s]))
  const categories = SERVICE_CATEGORIES.map((category) => ({
    ...category,
    items: category.items.flatMap((item) => {
      const service = bySlug.get(item.slug)
      return service ? [{ ...item, service }] : []
    }),
  })).filter((category) => category.items.length > 0)

  return (
    <section className={styles.services} id="paslaugos" aria-labelledby="services-heading">
      <div className="container">
        <div className={`${styles.servicesHeader} reveal`}>
          <div className={styles.servicesHeaderLeft}>
            <div className="section-label">Mūsų paslaugos</div>
            <h2 id="services-heading">Profesionali pėdų priežiūra</h2>
            <p>Visos procedūros atliekamos steriliai, specializuotais aparatais, individualiai kiekvienam pacientui.</p>
          </div>
          <div className={styles.headerActions}>
            <a href="#registracija" className="btn btn-ghost">Registruotis →</a>
            <a href={`tel:${VENETA_PHONE.replace(/\s/g, '')}`} className="btn btn-ghost">
              Skambinti Venetai {VENETA_PHONE}
            </a>
          </div>
        </div>

        {categories.map((category) => (
          <div key={category.label} className={`${styles.category} reveal`}>
            <h3 className={styles.categoryTitle}>{category.label}</h3>
            {category.intro && <p className={styles.categoryIntro}>{category.intro}</p>}

            <ul className={styles.itemList}>
              {category.items.map((item) => (
                <li key={item.name} className={styles.item}>
                  <div className={styles.itemBody}>
                    <h4 className={styles.itemName}>
                      {item.name}
                      {item.venetaOnly && (
                        <span className={styles.venetaBadge}>Tik telefonu</span>
                      )}
                    </h4>
                    {item.shortDescription && (
                      <p className={styles.itemDescription}>{item.shortDescription}</p>
                    )}
                  </div>

                  <div className={styles.itemMeta}>
                    <PriceLabel service={item.service} />
                    {item.venetaOnly ? (
                      <a href={`tel:${VENETA_PHONE.replace(/\s/g, '')}`} className={styles.phoneLink}>
                        {VENETA_PHONE}
                      </a>
                    ) : item.hasPage ? (
                      <Link href={`/paslaugos/${item.slug}`} className={styles.readMore}>
                        Skaityti daugiau →
                      </Link>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}

        <p className={styles.pricingNote}>{PRICING_NOTE}</p>
      </div>
    </section>
  )
}
