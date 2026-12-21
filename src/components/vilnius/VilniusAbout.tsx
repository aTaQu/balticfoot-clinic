import styles from '../Trust.module.css'
import info from './VilniusInfo.module.css'

/**
 * "Apie centrą" — client doc, verbatim facts. Takes the slot and look of the
 * Šiauliai `Trust` strip (whose copy names Veneta), reusing its styles.
 */
const ITEMS = [
  {
    title: '3 darbo vietos',
    description: 'Centre įrengtos 3 darbo vietos su podologinėmis kėdėmis ir profesionalia įranga.',
    icon: (
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
        <polyline points="9 22 9 12 15 12 15 22" />
      </svg>
    ),
  },
  {
    title: 'Sterilūs įrankiai',
    description: 'Įrankiai sterilizuojami autoklave, kiekvienam klientui naudojami sterilūs įrankių rinkiniai.',
    icon: (
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        <polyline points="9 12 11 14 15 10" />
      </svg>
    ),
  },
  {
    title: 'Mokymai specialistams',
    description: 'Centre taip pat vyksta mokymai podologams ir pėdų priežiūros specialistams.',
    icon: (
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22 10L12 5 2 10l10 5 10-5z" />
        <path d="M6 12v5c3 2 9 2 12 0v-5" />
      </svg>
    ),
  },
]

export default function VilniusAbout() {
  return (
    <section className={styles.trust} id="centras" aria-labelledby="centre-heading">
      <div className="container">
        <div className={`${styles.trustIntro} reveal`} style={{ maxWidth: 680 }}>
          <div className={`section-label ${styles.centeredLabel}`}>Apie centrą</div>
          {/* Two lines, like the shopfront sign: name, then "Pėdų sanatorija". */}
          <h2 id="centre-heading" className={info.brandHeading}>
            <span className={info.brandName}>PODOTORIUM</span>{' '}
            <span className={info.brandSub}>Pėdų sanatorija</span>
          </h2>
          <p>
            PODOTORIUM – podologijos centras Vilniuje, priklausantis Baltic Foot.
            Baltic Foot jau 8 metus tiekia priemones ir įrangą podologams Baltijos
            šalyse, o Šiauliuose turi 2 podologijos kabinetus.
          </p>
        </div>

        <div className={styles.trustGrid}>
          {ITEMS.map((item, i) => (
            <div key={item.title} className={`${styles.trustItem} reveal reveal-delay-${i + 1}`}>
              <div className={styles.trustIcon} aria-hidden="true">{item.icon}</div>
              <h4>{item.title}</h4>
              <p>{item.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
