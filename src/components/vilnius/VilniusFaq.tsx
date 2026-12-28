import styles from './VilniusInfo.module.css'

/** "DUK" — client doc, verbatim. Native <details>, no JS. */
const FAQ = [
  {
    q: 'Kuo podologas skiriasi nuo pedikiūro meistro?',
    a: 'Podologas prižiūri probleminę pėdų odą ir nagus: įaugusius ir sustorėjusius nagus, nuospaudas, grybelio pažeistą odą ir nagus. Įprastas pedikiūras daugiausia skirtas estetikai.',
  },
  {
    q: 'Ar reikia gydytojo siuntimo?',
    a: 'Ne, registruotis galite patys.',
  },
  {
    q: 'Kiek trunka vizitas?',
    a: 'Nuo 30 min iki 2 h, priklausomai nuo paslaugos. Trukmė nurodyta kainų lentelėje.',
  },
  {
    q: 'Ką daryti, jei skauda dabar?',
    a: 'Rinkitės prioritetinį vizitą esant skausmui.',
  },
  {
    q: 'Kaip atsiskaityti?',
    a: 'Grynaisiais arba pavedimu. Avanso mokėti nereikia.',
  },
]

export default function VilniusFaq() {
  return (
    <section className={styles.section} id="duk" aria-labelledby="faq-heading">
      <div className="container">
        <div className={`${styles.header} reveal`}>
          <div className="section-label">DUK</div>
          <h2 id="faq-heading">Dažniausi klausimai</h2>
        </div>

        <div className={`${styles.faq} reveal`}>
          {FAQ.map((item) => (
            <details key={item.q} className={styles.faqItem}>
              <summary>{item.q}</summary>
              <p>{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}
