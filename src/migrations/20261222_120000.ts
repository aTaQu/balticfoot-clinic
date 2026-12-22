import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// Šiauliai prices from the admin (2026-12-22).
//
// Adds Veneta's own price to the shared `services` collection, for the services
// that cost a different amount with Veneta than with Lina. Nullable, so every
// existing row on both clinics stays valid (#15 invariant). The field is hidden
// in the Vilnius admin and stays unset there.
//
// No data is written here: the Šiauliai seed fills it once, on the first boot
// after this migration (see `seedServiceCatalog` in src/lib/seeds/service-catalog.ts).

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "services" ADD COLUMN "price_veneta" numeric;`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "services" DROP COLUMN IF EXISTS "price_veneta";`)
}
