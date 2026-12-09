import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// Manual staff booking (map #14 / ticket #18 / T7).
//
// Adds the backend-derived `source` discriminator (online/staff) and the
// optional per-booking `duration_override` (minutes) to the shared `bookings`
// collection. Both are nullable with no default, so every existing row on BOTH
// clinics stays valid with them left NULL (#15 invariant); `source` is stamped
// by the collection hooks on new writes, never backfilled.
//
// Also drops the DB default on `bookings.status`: the status field's
// defaultValue became a function (user-aware — staff-create pre-selects
// `confirmed`, online stays `pending`), which the Payload postgres adapter
// pushes as a column with NO default. Every insert path provides `status`
// explicitly (online `createBooking`, the admin form, and the beforeValidate
// hook), so the dropped default is inert at runtime.
//
// This ticket has NO profile flag — `source` runs on both clinics (the
// owner-signed-off Šiauliai narrowing). DDL mirrors exactly what the adapter
// pushes for the current config (verified by diffing a push dump).

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  CREATE TYPE "public"."enum_bookings_source" AS ENUM('online', 'staff');

  ALTER TABLE "bookings" ADD COLUMN "source" "enum_bookings_source";
  ALTER TABLE "bookings" ADD COLUMN "duration_override" numeric;
  ALTER TABLE "bookings" ALTER COLUMN "status" DROP DEFAULT;`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "bookings" ALTER COLUMN "status" SET DEFAULT 'pending';
  ALTER TABLE "bookings" DROP COLUMN IF EXISTS "duration_override";
  ALTER TABLE "bookings" DROP COLUMN IF EXISTS "source";
  DROP TYPE IF EXISTS "public"."enum_bookings_source";`)
}
