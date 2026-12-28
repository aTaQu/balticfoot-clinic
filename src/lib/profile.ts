import type { Payload } from 'payload'
import { siauliaiSeed } from './seeds/siauliai'
import { vilniusSeed } from './seeds/vilnius'

/**
 * Clinic profile mechanism (map #14 / ticket #15).
 *
 * A single `CLINIC_PROFILE` env var is resolved once at boot into a typed,
 * immutable `ClinicProfile` from the in-code `profiles` registry. Collection
 * registration, admin navigation, `onInit` seeding, and (in later tickets) the
 * availability engine, dashboard, booking creation, client directory and
 * reminder path all branch on the profile's flags — never on ad-hoc config.
 *
 * Identity is deploy-scoped and immutable: it lives in an env var, not a
 * mutable DB field, so no admin action can flip a clinic's behaviour. The
 * registry is the single source of truth, so incoherent flag combinations are
 * impossible and a third clinic is one new entry.
 *
 * This module is dependency-free and unit-testable: `resolveProfile` is pure
 * (env in → profile out), and the seed imports are type-erased / side-effect
 * free at load, so it can be imported without booting Payload.
 */

/** How bookable time is modelled. Šiauliai publishes opt-in windows; Vilnius
 *  runs default-open per-practitioner recurring schedules. */
export type ScheduleMode = 'windows' | 'grafikas'

export type ClinicKey = 'siauliai' | 'vilnius'

/** Installs a clinic's initial dataset on first boot. Idempotent. */
export type SeedFn = (payload: Payload) => Promise<void>

/** Per-clinic identity / advertising defaults. */
export interface ClinicSite {
  clinicName: string
  /** Short brand used in patient emails and page titles (`clinicName` can carry
   *  a tagline, e.g. "PODOTORIUM - pėdų sanatorija"). */
  brandName: string
  /** City, nominative ("Šiauliai"). */
  city: string
  /** What the clinic calls itself, in the two cases the email copy needs. */
  venue: { nominative: string; locative: string }
  /** Opens section 1 of the privacy policy, before „adresu …“. Carries its own
   *  „veikiantis/veikiantys“, which has to agree with the name. */
  dataController: string
  /** Meta description of `/blog`. */
  blogDescription: string
  siteUrl: string
  /** Advertised contact phone (footer "our hours" / marketing copy). */
  advertisedPhone: string
  /** Transactional-email "from" address. Must be a verified sender in the
   *  clinic's email provider (Brevo) or mail bounces. Previously hardcoded to the
   *  Šiauliai address in `notifications/email.ts`; sourced here so each clinic
   *  sends as itself. */
  senderEmail: string
  /** Root document `<title>` (src/app/(app)/layout.tsx). Kept in code, not
   *  ClinicSettings, matching the Phase 5 decision that SEO strings are a static
   *  source of truth, not admin-editable. */
  metaTitle: string
  /** Root document meta description (same file / rationale as metaTitle). */
  metaDescription: string
  /** Optional root `<meta name="keywords">`. Unset → no keywords tag (Šiauliai
   *  never had one, so leaving it unset keeps its `<head>` unchanged). */
  metaKeywords?: string[]
  /** "Atidaryti žemėlapyje" link in the homepage Contact section. Previously
   *  hardcoded to the Šiauliai map in `Contact.tsx`. */
  mapUrl: string
  /** Text wordmark shown instead of the Baltic Foot logo image in the nav and
   *  footer. Unset → the Baltic Foot logo/markup, unchanged (Šiauliai). */
  wordmark?: { name: string; tagline: string }
  /** Footer brand blurb. Unset → the original Šiauliai tagline. */
  footerTagline?: string
}

export interface ClinicProfile {
  key: ClinicKey
  scheduleMode: ScheduleMode
  /** Bookings and schedules are per-Specialistas (each booking names one
   *  practitioner; each practitioner has their own schedule and chair). It does
   *  NOT mean "the clinic has more than one Specialistas": Šiauliai has two
   *  (Veneta, Lina) and stays `false`, because its bookings are a single shared
   *  resource. */
  multiPractitioner: boolean
  clients: boolean
  sms: boolean
  /** Per-specialist patient reviews (Atsiliepimai, map #37). Each review points
   *  at a `practitioners` record, so this also registers `practitioners` (see
   *  `registersPractitioners`). */
  reviews: boolean
  /** Gift vouchers (Dovanų kuponai, spec #61), or `false`. On means the register
   *  exists; the public pages also wait for the payment and seller details in
   *  ClinicSettings. `numberPrefix` starts every coupon number (PD-2026-001). `covers` completes „Kuponas skirtas …“
   *  (dative) wherever a coupon says what it can be used for. */
  giftCards: { numberPrefix: string; covers: string } | false
  seed: SeedFn
  site: ClinicSite
}

/**
 * The single source of truth. Each entry is a complete, coherent flag set —
 * there is no way to express an incoherent combination because callers pick a
 * whole named profile, never individual booleans.
 */
export const profiles: Record<ClinicKey, ClinicProfile> = {
  siauliai: {
    key: 'siauliai',
    scheduleMode: 'windows',
    multiPractitioner: false,
    clients: false,
    sms: false,
    reviews: true,
    giftCards: false,
    seed: siauliaiSeed,
    site: {
      clinicName: 'Baltic Foot',
      brandName: 'Baltic Foot',
      city: 'Šiauliai',
      venue: { nominative: 'podologijos klinika', locative: 'podologijos klinikoje' },
      dataController: 'Baltic Foot podologijos kabinetai, veikiantys',
      blogDescription:
        'Patarimai pėdų sveikatai, procedūrų aprašymai ir naujienos iš Baltic Foot podologijos klinikos Šiauliuose.',
      // The live Šiauliai canonical domain (docs/current-phase.md, .env.example,
      // the Resend sender, the seeds). NOT the "balticfoot.lt" brand name — that
      // was never the live domain, and SITE_URL falling back here must reproduce
      // today's canonical URL exactly (the Šiauliai invariant).
      siteUrl: 'https://www.podologija-siauliai.lt',
      advertisedPhone: '+370 699 80980',
      // Verbatim the values previously hardcoded in notifications/email.ts and
      // app/(app)/layout.tsx — these must reproduce today's Šiauliai output
      // byte-for-byte (the Šiauliai invariant).
      senderEmail: 'info@podologija-siauliai.lt',
      metaTitle: 'Baltic Foot — Venetos Liaudanskienės podologijos kabinetai',
      metaDescription:
        'Profesionali podologijos priežiūra Lietuvoje. Saugus aparatinis pedikiūras, įaugusio nago korekcija Titano Siūlu, probleminių pėdų procedūros. Registruokitės: +370 699 80980',
      // Verbatim the link previously hardcoded in Contact.tsx.
      mapUrl: 'https://share.google/1uisUCxxuErwNiKbh',
    },
  },
  vilnius: {
    key: 'vilnius',
    scheduleMode: 'grafikas',
    multiPractitioner: true,
    clients: true,
    // SMS phase (map #14, Option A) is built: Brevo transactional SMS + reminder
    // ladder + tokenised confirm/cancel link (no SMS-reply path). Enabled for
    // Vilnius. Šiauliai stays `sms:false` permanently and never enters the SMS
    // branch. Runtime note: the SMS only actually sends once `BREVO_API_KEY` (and
    // an LT-permitted `BREVO_SMS_SENDER`) are set on the Vilnius Railway service —
    // until then sends log and no-op (sendSms never throws).
    sms: true,
    // Off until the clinic switches reviews on — a flag flip: its practitioners
    // (with photos) are already the review targets.
    reviews: false,
    giftCards: {
      numberPrefix: 'PD',
      // The client's answer (#59): her services only, not the centre's in general.
      covers: 'specialistės Lilijos Piruškos teikiamoms podologijos paslaugoms',
    },
    seed: vilniusSeed,
    site: {
      // The client's content doc (2026-12-08): the Vilnius centre is branded
      // PODOTORIUM, a Baltic Foot centre. Copy below is the doc's, verbatim.
      clinicName: 'PODOTORIUM - pėdų sanatorija',
      brandName: 'PODOTORIUM',
      city: 'Vilnius',
      venue: { nominative: 'podologijos centras', locative: 'podologijos centre' },
      dataController: 'PODOTORIUM podologijos centras, veikiantis',
      blogDescription:
        'Patarimai pėdų sveikatai, procedūrų aprašymai ir naujienos iš PODOTORIUM podologijos centro Vilniuje.',
      siteUrl: 'https://www.podotorium.lt',
      advertisedPhone: '+370 645 68691',
      senderEmail: 'info@podotorium.lt',
      metaTitle: 'Podologas Vilniuje | PODOTORIUM - pėdų sanatorija',
      metaDescription:
        'Podologijos centras Vilniuje, Linkmenų g. 13. Probleminių pėdų ir odos priežiūra. Įaugusių ir grybelio pažeistų nagų priežiūra. Nuospaudų šalinimas. Registracija internetu ir telefonu.',
      metaKeywords: [
        'podologas Vilnius',
        'podologijos klinika Vilnius',
        'medicininis pedikiūras Vilnius',
        'gydomasis pedikiūras Vilniuje',
        'pedikiūras Vilnius',
        'nagų grybelio gydymas Vilnius',
        'grybelio pažeistų nagų pedikiūras',
        'įaugęs nagas gydymas Vilnius',
        'nuospaudų šalinimas Vilnius',
        'mozolių gydymas Vilniuje',
        'pėdų priežiūra Vilnius',
        'probleminių pėdų pedikiūras',
        'pėdų priežiūros centras Vilnius',
        'higieninis pedikiūras Vilnius',
        'podologas Šnipiškės',
      ],
      mapUrl: 'https://maps.app.goo.gl/jMJA38u7oLrYrTjp7',
      wordmark: { name: 'PODOTORIUM', tagline: 'Pėdų sanatorija' },
      footerTagline:
        'Podologijos centras Vilniuje, priklausantis Baltic Foot. Profesionali pėdų, nagų ir odos priežiūra Linkmenų g. 13.',
    },
  },
}

/**
 * Clinic line for the booking wizard's confirmation summary: the wordmark
 * ("PODOTORIUM — pėdų sanatorija"), or undefined for a clinic without one,
 * which keeps the wizard's Šiauliai default.
 */
export function bookingClinicLabel(site: Pick<ClinicSite, 'wordmark'>): string | undefined {
  return site.wordmark
    ? `${site.wordmark.name} — ${site.wordmark.tagline.toLocaleLowerCase('lt')}`
    : undefined
}

/**
 * Whether the `practitioners` collection is registered for a profile.
 *
 * Needed when bookings are per-Specialistas (`multiPractitioner`) OR when
 * reviews are on (a review's required target is a Specialistas). The
 * booking-only parts — `bookings.practitioner`, `excludedServices` — stay gated
 * on `multiPractitioner` alone.
 */
export function registersPractitioners(
  profile: Pick<ClinicProfile, 'multiPractitioner' | 'reviews'>,
): boolean {
  return profile.multiPractitioner || profile.reviews
}

/**
 * Resolve the active clinic profile from the environment.
 *
 * - `CLINIC_PROFILE` unset or empty → `siauliai` (the live deploy needs no new
 *   configuration — zero-touch, which *is* the Šiauliai invariant).
 * - A recognised value → that profile.
 * - Any other value → throw, so a misconfigured clinic crashes at boot rather
 *   than running half-configured (fail loud).
 *
 * Pure: pass an explicit `env` to make it fully deterministic (tests do this).
 */
export function resolveProfile(
  env: Record<string, string | undefined> = process.env,
): ClinicProfile {
  const raw = env.CLINIC_PROFILE
  if (raw === undefined || raw === '') return profiles.siauliai
  if (Object.prototype.hasOwnProperty.call(profiles, raw)) {
    return profiles[raw as ClinicKey]
  }
  throw new Error(
    `Unrecognised CLINIC_PROFILE "${raw}". Valid values: ${Object.keys(profiles).join(', ')} (or leave unset for siauliai).`,
  )
}
