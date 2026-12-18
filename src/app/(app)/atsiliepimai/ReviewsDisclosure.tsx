import Link from 'next/link'
import styles from './page.module.css'

/**
 * "Kaip tvarkome atsiliepimus" — the full review-handling disclosure at the top
 * of `/atsiliepimai` (spec #43, ticket R3 #48; content settled in #42 from the
 * #38 legal research). The homepage section and the review form link here via
 * `#kaip-tvarkome`, so the id is part of the contract.
 *
 * ⚠️ DRAFT wording — pending the lawyer launch gate (R8, #52), together with the
 * consent texts (`REVIEW_CONSENT_TEXTS`) and the privacy-policy section.
 *
 * Must keep saying: everything is published immediately and nothing is removed
 * for being negative; visits are NOT checked (self-declaration only); no
 * incentives; the removal grounds; withdrawal via the emailed link erases the
 * review; only "Vardas P." is shown; link to the privacy policy. No average —
 * there are no ratings (#41).
 */

/** Public phrasing of the five neutral removal grounds (#40). The sixth, the author's own withdrawal, is explained separately below. */
const REMOVAL_GROUNDS = [
  'netikras atsiliepimas arba parašytas ne paciento',
  'šlamštas ar reklama',
  'įžeidžianti kalba',
  'šmeižtas ar kitas neteisėtas turinys',
  'kitų žmonių asmens ar sveikatos duomenys',
] as const

export default function ReviewsDisclosure({ clinicEmail }: { clinicEmail: string }) {
  return (
    <section className={styles.disclosure} id="kaip-tvarkome" aria-labelledby="kaip-tvarkome-heading">
      <h2 id="kaip-tvarkome-heading" className={styles.disclosureTitle}>
        Kaip tvarkome atsiliepimus
      </h2>
      <p>
        Skelbiame <b>visus</b> atsiliepimus — teigiamus ir neigiamus — iš karto, be atrankos.
        Atsiliepimas niekada nešalinamas dėl to, kad jis neigiamas. Rodome juos nuo naujausio;
        nė vieno neiškeliame ir neprisegame.
      </p>
      <p>
        Netikriname, ar autorius tikrai lankėsi klinikoje: autorius pats patvirtina, kad jam ne
        mažiau kaip 18 metų ir kad lankėsi pas šią specialistę. Už atsiliepimus nieko nesiūlome ir
        nemokame.
      </p>
      <p>Atsiliepimą pašaliname tik dėl šių priežasčių:</p>
      <ul>
        {REMOVAL_GROUNDS.map((ground) => (
          <li key={ground}>{ground}</li>
        ))}
      </ul>
      <p>
        Autorius bet kada gali atšaukti sutikimą paspaudęs nuorodą el. laiške, kurį gavo paskelbus
        atsiliepimą (arba parašęs mums <a href={`mailto:${clinicEmail}`}>{clinicEmail}</a>) — tada
        atsiliepimas iškart ištrinamas.
      </p>
      <p>
        Rodome tik autoriaus vardą ir pavardės pirmąją raidę („Vardas P.“); el. paštas
        neskelbiamas.{' '}
        <Link href="/privatumo-politika/#atsiliepimai">Privatumo politika</Link>
      </p>
    </section>
  )
}
