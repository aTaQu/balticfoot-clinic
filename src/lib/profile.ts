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
    },
  },
  vilnius: {
    key: 'vilnius',
    scheduleMode: 'grafikas',
    multiPractitioner: true,
    clients: true,
    // Flips to true only once the SMS-sending phase (Messente) lands; until
    // then the reminder path never enters the SMS branch.
    sms: false,
    seed: vilniusSeed,
    site: {
      clinicName: 'Baltic Foot Vilnius',
      siteUrl: 'https://www.podologija-vilnius.lt',
      advertisedPhone: '',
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
