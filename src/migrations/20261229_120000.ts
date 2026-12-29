import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// `services.category`: the heading a service is listed under in the Vilnius
// price list (2026-12-29). Nullable, so existing rows on BOTH clinics stay valid
// (#15 invariant); hidden and empty on Šiauliai.
//
// No data is written here: the Vilnius seed applies the client's final price
// list once, on the first boot after this migration (see `applyPriceList`).

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`ALTER TABLE "services" ADD COLUMN "category" varchar;`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`ALTER TABLE "services" DROP COLUMN IF EXISTS "category";`)
}
