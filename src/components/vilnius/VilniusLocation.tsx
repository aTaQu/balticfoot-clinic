import Image from 'next/image'
import MapEmbed from './MapEmbed'
import styles from './VilniusInfo.module.css'

/**
 * "Kaip mus rasti" + "Automobilio statymas" — client doc, verbatim, with the
 * client's photo of the street entrance under the directions (the building
 * number isn't on the building, so the shopfront is what people look for).
 */
const PARKING = [
  {
    name: '„Snabb“ SN11, Daugėliškio g. 34',
    walk: '4 min. pėsčiomis (300 m)',
    price: '0,40 € už 30 min., 5,90 € už parą arba 85 € per mėnesį. Patogus variantas visai darbo dienai.',
  },
  {
    name: 'Fanų stadionas, Linkmenų g. 8 (UNIPARK UP021)',
    walk: '3 min. pėsčiomis (240 m)',
    price: 'Pirmos 30 min. nemokamai, vėliau 0,60 €/val. Darbo dienomis 15–23 val., savaitgaliais 7–23 val.',
  },
  {
    name: 'JUDU aikštelė, Linkmenų g. 2A',
    walk: '8 min. pėsčiomis (600 m)',
    price: '0,80 €/val. (6,40 € už 8 val.) arba 80 € per mėnesį.',
  },
  {
    name: 'Pažymėtos vietos gatvėje prie centro',
    walk: 'Radus laisvą vietą, galima statyti geltonojoje zonoje',
    price: 'Darbo dienomis 8–20 val. – 1 €/val., savaitgaliais nemokamai.',
  },
  {
    name: '„Rimi“ aikštelė, Linkmenų g. 22',
    walk: '10 min. pėsčiomis (700 m)',
    price: 'Abonementas nuo 63 € per mėnesį.',
  },
]

export default function VilniusLocation({ mapUrl }: { mapUrl: string }) {
  return (
    <section className={styles.section} id="kaip-mus-rasti" aria-labelledby="location-heading">
      <div className="container">
        <div className={styles.locationGrid}>
          <div className="reveal">
            <div className="section-label">Kaip mus rasti</div>
            <h2 id="location-heading">Linkmenų g. 13, A2 korpusas</h2>
            <p className={styles.lead}>
              Centras yra A2 korpuse, įėjimas iš Daugėliškio g. pusės. Korpuso
              numeris ant pastato nepažymėtas, todėl vadovaukitės žemėlapio
              nuoroda:{' '}
              <a href={mapUrl} target="_blank" rel="noopener noreferrer">
                įėjimas Google žemėlapyje →
              </a>
            </p>
            <figure className={styles.entrance}>
              <div className={styles.entranceImage}>
                <Image
                  src="/images/vilnius/fasadas.webp"
                  alt="PODOTORIUM įėjimas: stiklinės durys ir vitrina su iškaba „PODOTORIUM – Pėdų sanatorija“"
                  fill
                  sizes="(max-width: 900px) 100vw, 45vw"
                />
              </div>
              <figcaption>Įėjimas iš Daugėliškio g. pusės</figcaption>
            </figure>
          </div>

          <div className="reveal reveal-delay-2">
            <MapEmbed />
            <h3 className={`${styles.subheading} ${styles.parkingHeading}`}>Automobilio statymas</h3>
            <ul className={styles.parking}>
              {PARKING.map((p) => (
                <li key={p.name}>
                  <div className={styles.parkingName}>{p.name}</div>
                  <div className={styles.parkingWalk}>{p.walk}</div>
                  <p>{p.price}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  )
}
