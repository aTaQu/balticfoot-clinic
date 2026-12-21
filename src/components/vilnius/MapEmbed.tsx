'use client'

import { useState } from 'react'
import styles from './VilniusInfo.module.css'

const EMBED_URL =
  'https://maps.google.com/maps?q=Linkmen%C5%B3%20g.%2013%2C%20Vilnius&z=17&output=embed'

/**
 * Click-to-load Google map. The iframe (and Google's cookies/requests) loads
 * only after the visitor asks for it, so merely opening the homepage sends
 * nothing to Google — the site has no consent banner.
 */
export default function MapEmbed() {
  const [shown, setShown] = useState(false)

  if (shown) {
    return (
      <div className={styles.map}>
        <iframe
          src={EMBED_URL}
          title="PODOTORIUM, Linkmenų g. 13, Vilnius — Google žemėlapis"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          allowFullScreen
        />
      </div>
    )
  }

  return (
    <div className={`${styles.map} ${styles.mapPlaceholder}`}>
      <button type="button" className="btn btn-ghost" onClick={() => setShown(true)}>
        Rodyti žemėlapį
      </button>
      <p>Žemėlapis įkeliamas iš Google Maps tik jį atidarius.</p>
    </div>
  )
}
