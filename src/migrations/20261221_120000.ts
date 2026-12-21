import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// Vilnius price table from the admin (2026-12-21).
//
// Adds the price "nuo" flag, optional price/duration range, the note printed
// after the price and the table order to the shared `services` collection. All
// are nullable (price_from defaults to false), so every existing row on BOTH
// clinics stays valid (#15 invariant). The fields are hidden in the Šiauliai
// admin and read only by the Vilnius homepage table; on Šiauliai they stay
// unset.
//
// No data is written here: the Vilnius seed backfills `order`, "nuo" and the
// notes once, on the first boot after this migration (see `seedServices` in
// src/lib/seeds/vilnius.ts), so nothing touches Šiauliai rows.

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "services" ADD COLUMN "price_from" boolean DEFAULT false;
  ALTER TABLE "services" ADD COLUMN "price_to" numeric;
  ALTER TABLE "services" ADD COLUMN "price_note" varchar;
  ALTER TABLE "services" ADD COLUMN "duration_to" numeric;
  ALTER TABLE "services" ADD COLUMN "order" numeric;`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "services" DROP COLUMN IF EXISTS "order";
  ALTER TABLE "services" DROP COLUMN IF EXISTS "duration_to";
  ALTER TABLE "services" DROP COLUMN IF EXISTS "price_note";
  ALTER TABLE "services" DROP COLUMN IF EXISTS "price_to";
  ALTER TABLE "services" DROP COLUMN IF EXISTS "price_from";`)
}
