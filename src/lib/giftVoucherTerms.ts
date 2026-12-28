import type { Payload } from 'payload'
import { SITE_URL } from './constants'
import { formatDateLT } from './format'
import {
  COUPON_SENT_WITHIN,
  LAPSE_DAYS,
  ONLINE_AMOUNT_MAX,
  ONLINE_AMOUNT_MIN,
  PAYMENT_DAYS,
  REFUND_DAYS,
  VOUCHER_WITHDRAWAL_PATH,
  WITHDRAWAL_DAYS,
  vilniusDay,
} from './giftVoucherRules'
import { resolveProfile } from './profile'

/**
 * Gift voucher terms (Dovanų kuponų taisyklės) — spec #61, ticket G2 (#63).
 *
 * The one source of the text. The terms page and the order email both render it
 * through `GiftVoucherTerms`, so what the buyer read and what they were sent
 * can't disagree. Links are absolute for the same reason.
 *
 * ⚠️ DRAFT until the client has reviewed it (launch checklist #69). „Teisė
 * atsisakyti sutarties“ and the model form follow the official Lithuanian text of
 * Directive 2011/83/EU, Annex I, filled in for a service contract: keep that
 * wording. The legal reasoning is in research/gift-voucher-legal.md on the
 * `research/gift-voucher-legal` branch.
 */

/** Plain text, or a link. */
export type TermsText = string | { text: string; href: string }

export type TermsBlock =
  | { kind: 'paragraph'; text: TermsText[] }
  | { kind: 'list'; items: TermsText[][] }

export interface TermsSection {
  heading: string
  blocks: TermsBlock[]
}

export interface GiftVoucherTermsValues {
  /** Completes „skirta …“ (dative): what a coupon can be used for. */
  covers: string
  sellerIdentity: string
  address: string
  phone: string
  email: string
  /** The date set for coupons sold now; a sold coupon carries its own. */
  validUntil?: string | null
  siteUrl: string
}

const p = (...text: TermsText[]): TermsBlock => ({ kind: 'paragraph', text })
const ul = (...items: TermsText[][]): TermsBlock => ({ kind: 'list', items })

export function giftVoucherTerms(v: GiftVoucherTermsValues): TermsSection[] {
  const phone = { text: v.phone, href: `tel:${v.phone.replace(/[^\d+]/g, '')}` }
  const email = { text: v.email, href: `mailto:${v.email}` }

  return [
    {
      heading: 'Pardavėjas',
      blocks: [
        p(v.sellerIdentity),
        ul(['Adresas: ', v.address], ['Telefonas: ', phone], ['El. paštas: ', email]),
      ],
    },
    {
      heading: 'Kam skirtas kuponas',
      blocks: [
        p(`Dovanų kuponas – iš anksto apmokėta suma, skirta ${v.covers}. Prekėms kuponas netinka.`),
        p(
          'Kuponas išrašomas jūsų nurodytam gavėjui. Vizitui gavėjas registruojasi įprastai: svetainėje arba telefonu ',
          phone,
          '. Atvykus reikia pasakyti kupono numerį ir gavėjo vardą.',
        ),
      ],
    },
    {
      heading: 'Kaina ir apmokėjimas',
      blocks: [
        ul(
          [
            `Kupono sumą pasirenkate patys: nuo ${ONLINE_AMOUNT_MIN}\u00a0€ iki ${ONLINE_AMOUNT_MAX}\u00a0€, sveikais eurais. Mokate tik šią sumą, papildomų mokesčių nėra.`,
          ],
          [
            'Pateikdami užsakymą įsipareigojate sumokėti. Sutartis sudaroma, kai el. paštu išsiunčiame užsakymo patvirtinimą su kupono numeriu ir mokėjimo duomenimis.',
          ],
          [
            `Apmokėkite banko pavedimu per ${PAYMENT_DAYS} dienas nuo užsakymo. Mokėjimo paskirtyje įrašykite kupono numerį.`,
          ],
          [`Jei per ${LAPSE_DAYS} dienų nuo užsakymo apmokėjimo negauname, užsakymas nustoja galioti.`],
          [`Gavę apmokėjimą, kuponą ${COUPON_SENT_WITHIN} atsiųsime jūsų nurodytu el. paštu.`],
          ['Jei reikia sąskaitos faktūros, parašykite mums: ', email, '.'],
        ),
      ],
    },
    {
      heading: 'Galiojimas',
      blocks: [
        p(
          'Kuponas galioja iki ant jo nurodytos dienos imtinai.',
          ...(v.validUntil
            ? [` Šiuo metu nustatyta galiojimo data – ${formatDateLT(vilniusDay(v.validUntil))}`]
            : []),
          ' Jei šią datą pakeisime, jau parduotų kuponų galiojimas nesikeis.',
        ),
        p('Pasibaigus galiojimo laikui, kupono panaudoti nebegalima ir pinigai už jį negrąžinami.'),
      ],
    },
    {
      heading: 'Kupono panaudojimas',
      blocks: [
        ul(
          ['Visa kupono suma panaudojama iš karto, per vieną vizitą.'],
          [
            'Jei paslaugos kainuoja daugiau, skirtumą gavėjas sumoka klinikoje. Jei mažiau, likutis negrąžinamas ir kitam kartui nepaliekamas.',
          ],
          [
            `Kuponas į pinigus nekeičiamas, išskyrus pirkėjo teisę per ${WITHDRAWAL_DAYS} dienų atsisakyti sutarties.`,
          ],
          ['Jei kuponą pametėte, parašykite mums, ir atsiųsime jį dar kartą.'],
        ),
      ],
    },
    {
      heading: 'Teisė atsisakyti sutarties',
      blocks: [
        p(
          `Jūs turite teisę atsisakyti šios sutarties per ${WITHDRAWAL_DAYS} dienų nenurodydami jokios priežasties. Sutarties atsisakymo laikotarpis baigsis po ${WITHDRAWAL_DAYS} dienų nuo dienos, kurią sudaryta sutartis (užsakymo dienos). Šią teisę turi pirkėjas, o ne kupono gavėjas.`,
        ),
        p(
          `Norėdami pasinaudoti teise atsisakyti šios sutarties, turite mums (${v.sellerIdentity}, ${v.address}, tel. `,
          phone,
          ', el. paštas ',
          email,
          ') pranešti apie savo sprendimą atsisakyti šios sutarties pateikdami nedviprasmišką pareiškimą (pvz., paštu ar elektroniniu laišku). Galite pasinaudoti toliau pateikta pavyzdine forma, bet tai nėra privaloma.',
        ),
        p(
          'Pareiškimą taip pat galite užpildyti ir pateikti mūsų interneto svetainėje: ',
          { text: 'Atsisakyti sutarties čia', href: `${v.siteUrl}${VOUCHER_WITHDRAWAL_PATH}` },
          '. Jei pasinaudosite šia galimybe, nedelsdami atsiųsime jums el. paštu patvirtinimą, kad gavome sutarties atsisakymą.',
        ),
        p(
          'Kad būtų laikomasi atsisakymo termino, pakanka, jog išsiųstumėte pranešimą apie tai, kad pasinaudojate savo teise atsisakyti šios sutarties, prieš pasibaigiant atsisakymo laikotarpiui.',
        ),
        p(
          `Jei atsisakysite šios sutarties, mes nedelsdami ir bet kuriuo atveju ne vėliau kaip per ${REFUND_DAYS} dienų nuo tos dienos, kai pranešėte apie savo sprendimą, grąžinsime visus iš jūsų gautus pinigus. Pinigus grąžinsime tokiu pačiu mokėjimo būdu, kokį naudojote mokėdami, nebent aiškiai sutiksite su kitu būdu; jokių su grąžinimu susijusių mokesčių mokėti neturėsite. Jei kuponas dar neapmokėtas, jo apmokėti nebereikia.`,
        ),
      ],
    },
    {
      heading: 'Skundai ir ginčai',
      blocks: [
        p(
          'Jei esate nepatenkinti, pirmiausia parašykite mums: ',
          email,
          '. Atsakysime ne vėliau kaip per 14 dienų.',
        ),
        p(
          'Jei susitarti nepavyks, galite kreiptis į Valstybinę vartotojų teisių apsaugos tarnybą (',
          { text: 'vvtat.lrv.lt', href: 'https://vvtat.lrv.lt' },
          '), kuri vartojimo ginčus nagrinėja ne teisme, arba į teismą.',
        ),
      ],
    },
    {
      heading: 'Asmens duomenys',
      blocks: [
        p(
          'Pirkėjo ir gavėjo duomenis naudojame tik kuponui parduoti, išsiųsti ir panaudoti. Plačiau – ',
          { text: 'privatumo politikoje', href: `${v.siteUrl}/privatumo-politika#dovanu-kuponai` },
          '.',
        ),
      ],
    },
    {
      heading: 'Pavyzdinė sutarties atsisakymo forma',
      blocks: [
        p('(Šią formą pildyti ir grąžinti tik tada, jei norite atsisakyti sutarties.)'),
        ul(
          [`Kam: ${v.sellerIdentity}, ${v.address}, el. paštas ${v.email}`],
          ['Pranešu, kad atsisakau dovanų kupono Nr. ____________ pirkimo sutarties'],
          ['Užsakyta (data): ____________'],
          ['Vartotojo vardas, pavardė: ____________'],
          ['Vartotojo adresas: ____________'],
          ['Vartotojo parašas (tik jei forma pateikiama popieriuje): ____________'],
          ['Data: ____________'],
        ),
      ],
    },
  ]
}

/**
 * The terms as they stand now, or null where they must not be shown: the clinic
 * doesn't sell coupons, or the seller details aren't filled in yet. Deliberately
 * independent of the valid-until date — coupons already sold still need them
 * after sales stop.
 */
export async function loadGiftVoucherTerms(payload: Payload): Promise<TermsSection[] | null> {
  const { giftCards } = resolveProfile()
  if (!giftCards) return null

  const settings = await payload.findGlobal({ slug: 'clinic-settings', depth: 0 })
  const sellerIdentity = settings.giftVouchers?.sellerIdentity?.trim()
  if (!sellerIdentity) return null

  return giftVoucherTerms({
    covers: giftCards.covers,
    sellerIdentity,
    address: settings.address,
    phone: settings.phone,
    email: settings.email,
    validUntil: settings.giftVouchers?.validUntil,
    siteUrl: SITE_URL,
  })
}
