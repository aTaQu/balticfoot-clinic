/**
 * Privacy-policy section for per-specialist patient reviews (Atsiliepimai).
 * Spec #43 "Privacy policy", ticket R7 (#46); decisions #39–#42 in
 * docs/DECISIONS.md.
 *
 * Rendered by the privacy page only when `profile.reviews` is on. Plain h2/p/ul
 * so the page's `.content` descendant styles apply unchanged.
 *
 * ⚠️ DRAFT WORDING — pending the Lithuanian lawyer launch gate (R8, #52).
 * Do not treat as final legal text until R8 signs it off.
 */
export default function ReviewsPrivacySection({
  number,
  email,
}: {
  /** Section number in the policy's running numbering. */
  number: number
  /** Clinic contact email from ClinicSettings — never hardcoded. */
  email: string
}) {
  return (
    <>
      {/* Anchor: the review form links here (/privatumo-politika/#atsiliepimai). */}
      <h2 id="atsiliepimai">{number}. Atsiliepimai apie specialistes</h2>
      <p>
        Svetainėje galite palikti atsiliepimą apie mūsų specialistę. Šiame skyriuje
        aprašoma, kaip tvarkome atsiliepimų duomenis. Jie tvarkomi atskirai nuo vizitų
        registracijos duomenų, aprašytų 2–4 skyriuose.
      </p>

      <p>
        <strong>Kokie duomenys renkami.</strong> Pateikdami atsiliepimą nurodote:
      </p>
      <ul>
        <li>Vardą ir pavardę</li>
        <li>El. pašto adresą</li>
        <li>Atsiliepimo tekstą ir specialistę, apie kurią jis parašytas</li>
      </ul>
      <p>
        Taip pat išsaugome jūsų sutikimo laiką ir sutikimo teksto versiją. Siekdami
        apsisaugoti nuo šlamšto, jūsų IP adresą trumpam (iki valandos) laikome serverio
        atmintyje; kartu su atsiliepimu jis nesaugomas.
      </p>

      <p>
        <strong>Kas skelbiama.</strong> Svetainėje rodomas atsiliepimo tekstas,
        specialistė, atsiliepimo mėnuo ir metai bei jūsų vardas su pavardės pirmąja
        raide (pvz., &bdquo;Vardas P.&ldquo;). Pilna pavardė ir el. pašto adresas
        neskelbiami: pavardė naudojama tik inicialui, o el. paštu siunčiame patvirtinimo
        laišką su sutikimo atšaukimo nuoroda.
      </p>

      <p>
        <strong>Teisinis pagrindas.</strong> Atsiliepimas apie gydymą gali atskleisti
        informaciją apie jūsų sveikatą, todėl jį tvarkome ir skelbiame tik gavę jūsų aiškų
        sutikimą (BDAR 9 straipsnio 2 dalies a punktas ir 6 straipsnio 1 dalies a
        punktas). Sutikimą duodate pažymėdami atskirą, iš anksto nepažymėtą langelį
        atsiliepimo formoje. Sutikimą galite bet kada atšaukti; atšaukimas neturi įtakos
        iki tol vykdyto tvarkymo teisėtumui.
      </p>

      <p>
        <strong>Paskelbimas.</strong> Atsiliepimas paskelbiamas iš karto, kai jį
        pateikiate, — iš anksto jo neperžiūrime. Netikriname, ar tikrai lankėtės pas
        specialistę: tai, kad jums yra 18 ar daugiau metų ir kad lankėtės pas pasirinktą
        specialistę, patvirtinate patys. Paskelbtas atsiliepimas rodomas tol, kol
        neatšaukiate sutikimo. Atsiliepimo redaguoti negalima — norėdami jį pakeisti,
        atšaukite sutikimą ir parašykite naują.
      </p>

      <p>
        <strong>Kada atsiliepimas gali būti pašalintas.</strong> Atsiliepimų nešaliname dėl
        to, kad jie neigiami. Klinika gali pašalinti atsiliepimą tik dėl vienos iš šių
        priežasčių:
      </p>
      <ul>
        <li>netikras arba parašytas ne paciento;</li>
        <li>šlamštas arba reklama;</li>
        <li>įžeidžianti kalba;</li>
        <li>šmeižtas arba kitas neteisėtas turinys;</li>
        <li>jame yra trečiųjų asmenų duomenų;</li>
        <li>autorius atšaukė sutikimą.</li>
      </ul>
      <p>Specialistė negali pašalinti atsiliepimo apie save.</p>

      <p>
        <strong>Kas nutinka pašalintam atsiliepimui.</strong> Pašalintas atsiliepimas iš
        karto dingsta iš svetainės. Jo turinys — vardas, pavardė, el. pašto adresas,
        tekstas ir darbuotojų pastabos — ištrinamas po 30 dienų; per šį laiką klinika gali
        atšaukti klaidingą pašalinimą. Po ištrynimo lieka tik trumpas įrašas be jūsų
        asmens duomenų: specialistė, datos, pašalinimo priežastis, sutikimo laikas ir
        sutikimo teksto versija. Šį įrašą saugome neterminuotai, kad galėtume įrodyti, jog
        atsiliepimus tvarkome nešališkai.
      </p>

      <p>
        <strong>Kaip atšaukti sutikimą.</strong> Sutikimą galite atšaukti bet kada:
      </p>
      <ul>
        <li>
          paspaudę vienkartinę nuorodą patvirtinimo laiške &bdquo;Jūsų atsiliepimas
          paskelbtas&ldquo;, arba
        </li>
        <li>
          parašę mums el. paštu <a href={`mailto:${email}`}>{email}</a>.
        </li>
      </ul>
      <p>
        Atšaukus sutikimą, atsiliepimas iš karto pašalinamas iš svetainės, o jo turinys ir
        jūsų asmens duomenys nedelsiant ištrinami — be 30 dienų laikotarpio ir be
        galimybės atkurti. Lieka tik aukščiau aprašytas įrašas be asmens duomenų.
      </p>
    </>
  )
}
