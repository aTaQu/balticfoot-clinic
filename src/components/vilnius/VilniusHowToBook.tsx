import styles from './VilniusInfo.module.css'

/**
 * "Kaip registruotis" — client doc, with ONE deliberate change: the doc says a
 * day before the visit the patient gets an SMS with a link to confirm it. Neither
 * exists (SMS stays off until the SMS phase — profile `sms: false`, DECISIONS
 * #21 — and there is no confirm-by-link step), so this states what the site does
 * today: an email reminder the day before, when an email was given.
 */
const STEPS = [
  {
    title: 'Pasirinkite laiką',
    text: 'Vizitui registruokitės internetu arba telefonu. Internetu pasirinkite paslaugą, dieną ir laiką.',
  },
  {
    title: 'Gausite patvirtinimą',
    text: 'Registraciją peržiūrėsime ir patvirtinimą atsiųsime el. paštu.',
  },
  {
    title: 'Priminimas',
    text: 'Jei nurodėte el. pašto adresą, dieną prieš vizitą atsiųsime priminimą.',
  },
  {
    title: 'Atsiskaitymas vizito metu',
    text: 'Avanso mokėti nereikia, atsiskaitoma vizito metu grynaisiais arba pavedimu.',
  },
]

export default function VilniusHowToBook({ phone }: { phone: string }) {
  return (
    <section className={`${styles.section} ${styles.sand}`} id="kaip-registruotis" aria-labelledby="howto-heading">
      <div className="container">
        <div className={`${styles.header} reveal`}>
          <div className="section-label">Kaip registruotis</div>
          <h2 id="howto-heading">Registracija internetu arba telefonu</h2>
        </div>

        <ol className={styles.steps}>
          {STEPS.map((step, i) => (
            <li key={step.title} className={`${styles.step} reveal reveal-delay-${(i % 4) + 1}`}>
              <span className={styles.stepNumber} aria-hidden="true">{i + 1}</span>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </li>
          ))}
        </ol>

        <p className={`${styles.note} reveal`}>
          Registruotis ir užduoti klausimus galite ir telefonu{' '}
          <a href={`tel:${phone.replace(/\s/g, '')}`}>{phone}</a>.
        </p>
      </div>
    </section>
  )
}
