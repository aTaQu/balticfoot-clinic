import { VOUCHER_BLANK_MONTHS, VOUCHER_KEEP_YEARS } from '@/lib/giftVoucherRules'

/**
 * Privacy-policy section for gift vouchers (Dovanų kuponai) — spec #61, ticket
 * G7 (#68); legal basis and periods from #55 and #56. Rendered only where
 * `profile.giftCards` is on. The periods are the ones the daily clean-up uses.
 *
 * ⚠️ DRAFT WORDING — the clinic reviews it before launch (G8, #69).
 */
export default function GiftVouchersPrivacySection({
  number,
  email,
  sellerIdentity,
}: {
  /** Section number in the policy's running numbering. */
  number: number
  /** Clinic contact email from ClinicSettings — never hardcoded. */
  email: string
  sellerIdentity?: string | null
}) {
  return (
    <>
      {/* Anchor: the order form, the terms and the coupon lead here. */}
      <h2 id="dovanu-kuponai">{number}. Dovanų kuponai</h2>
      <p>
        Šiame skyriuje aprašoma, kaip tvarkome dovanų kuponų duomenis. Jie tvarkomi atskirai
        nuo vizitų registracijos duomenų, aprašytų 2–4 skyriuose.
        {sellerIdentity ? ` Kuponus parduoda ir už šiuos duomenis atsako ${sellerIdentity}.` : null}
      </p>

      <p>
        <strong>Kokie duomenys renkami.</strong>
      </p>
      <ul>
        <li>Pirkėjo vardas ir el. pašto adresas</li>
        <li>Gavėjo vardas ir pavardė</li>
        <li>Kupono numeris, suma, užsakymo, apmokėjimo ir panaudojimo datos, mokėjimo būdas</li>
        <li>Atsisakant sutarties – atsisakančio asmens vardas ir pavardė, atsisakymo ir pinigų grąžinimo datos</li>
      </ul>
      <p>
        Mokant pavedimu, mokėtojo duomenis matome banko sąskaitos išraše. Siekdami apsisaugoti
        nuo šlamšto, jūsų IP adresą trumpam (iki valandos) laikome serverio atmintyje; kartu su
        užsakymu jis nesaugomas.
      </p>

      <p>
        <strong>Jei kuponą gavote dovanų.</strong> Jūsų vardą ir pavardę mums nurodė kupono
        pirkėjas. Kitų duomenų apie jus iš jo negauname.
      </p>

      <p>
        <strong>Tikslai ir teisinis pagrindas.</strong>
      </p>
      <ul>
        <li>
          Pirkėjo duomenis naudojame užsakymui priimti, kuponui išsiųsti, sutarties atsisakymui
          ir pinigų grąžinimui – tai būtina sutarčiai vykdyti (BDAR 6 straipsnio 1 dalies
          b punktas).
        </li>
        <li>
          Gavėjo vardą ir pavardę įrašome į kuponą, kad jis būtų vardinis ir atvykus būtų aišku,
          kam skirtas – tai mūsų ir pirkėjo teisėtas interesas (BDAR 6 straipsnio 1 dalies
          f punktas). Galite su tuo nesutikti ir mums parašyti.
        </li>
        <li>
          Pardavimo duomenis saugome, nes to reikalauja apskaitos teisės aktai (BDAR
          6 straipsnio 1 dalies c punktas).
        </li>
      </ul>

      <p>
        <strong>Kam perduodami duomenys.</strong> Mūsų pavedimu juos tvarko tik svetainės
        talpinimo ir el. laiškų siuntimo paslaugų teikėjai.
      </p>

      <p>
        <strong>Kiek laiko saugome.</strong> Pirkėjo el. pašto adresą, gavėjo vardą ir pavardę
        bei sutarties atsisakiusio asmens vardą ir pavardę ištriname praėjus{' '}
        {VOUCHER_BLANK_MONTHS} mėnesiams po to, kai kuponas panaudojamas, baigiasi jo galiojimas,
        neapmokėtas užsakymas nustoja galioti arba atsisakoma sutarties. Jei reikia grąžinti
        pinigus, terminas skaičiuojamas nuo jų grąžinimo. Kitus kupono duomenis – numerį, sumą,
        datas, mokėjimo būdą ir pirkėjo vardą – apskaitos tikslais saugome{' '}
        {VOUCHER_KEEP_YEARS} metų, po to ištriname.
      </p>
      <p>
        Dėl kuponų duomenų rašykite <a href={`mailto:${email}`}>{email}</a>.
      </p>
    </>
  )
}
