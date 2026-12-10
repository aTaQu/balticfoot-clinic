import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// SMS confirm/cancel (map #14 / SMS phase, Option B hybrid on Messente).
//
// Adds two optional columns to the shared `bookings` collection, for the
// Vilnius reminder-SMS confirm/cancel feature:
//   - `sms_action_token`  (varchar): unguessable token behind the SMS's
//     confirm/cancel link.
//   - `patient_confirmed_at` (timestamp): set when a patient confirms attendance
//     via TAIP / the link.
//
// Both are nullable with no default, so every existing row on BOTH clinics stays
// valid with them left NULL (#15 invariant). The Payload fields are registered
// ONLY under `profile.sms` (Vilnius), so Šiauliai never surfaces or writes them
// — the columns exist on its DB but stay empty and unused (same shared-chain
// pattern as the practitioner/client columns). No consent column is added:
// appointment reminders are transactional and the locked spec gates SMS on
// `profile.sms` + a patient phone only.

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "bookings" ADD COLUMN "sms_action_token" varchar;
  ALTER TABLE "bookings" ADD COLUMN "patient_confirmed_at" timestamp(3) with time zone;`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "bookings" DROP COLUMN IF EXISTS "patient_confirmed_at";
  ALTER TABLE "bookings" DROP COLUMN IF EXISTS "sms_action_token";`)
}
