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
}

export interface ClinicProfile {
  key: ClinicKey
  scheduleMode: ScheduleMode
  multiPractitioner: boolean
  clients: boolean
  sms: boolean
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
    seed: siauliaiSeed,
    site: {
      clinicName: 'Baltic Foot',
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
    },
  },
  vilnius: {
    key: 'vilnius',
    scheduleMode: 'grafikas',
    multiPractitioner: true,
    clients: true,
    // SMS phase (map #14) is built: Messente send + reminder ladder + inbound
    // TAIP/NE webhook + tokenised confirm/cancel link. Enabled for Vilnius.
    // Šiauliai stays `sms:false` permanently and never enters the SMS branch.
    // Runtime note: the SMS only actually sends once the Messente account, LT
    // inbound number and MESSENTE_* env (username/password/sender/inbound-secret)
    // are provisioned on the Vilnius Railway service — until then sends log and
    // no-op (sendSms never throws), and the inbound webhook rejects unsigned
    // calls.
    sms: true,
    seed: vilniusSeed,
    site: {
      clinicName: 'Baltic Foot Vilnius',
      siteUrl: 'https://www.podologija-vilnius.lt',
      advertisedPhone: '',
      senderEmail: 'info@podologija-vilnius.lt',
      metaTitle: 'Baltic Foot Vilnius — podologijos kabinetai',
      metaDescription:
        'Profesionali podologijos priežiūra Vilniuje. Aparatinis pedikiūras, įaugusio nago korekcija, probleminių pėdų procedūros. Registruokitės internetu.',
    },
  },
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
