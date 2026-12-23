import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// Service options: price and time by the number or size of the nails (2026-12-23).
//
// `services_options` holds the options, `services.options_question` the question
// the booking form asks. `bookings` keeps what was chosen: the label, the price
// shown and the minutes reserved. Everything new on the two shared tables is
// nullable, so existing rows on BOTH clinics stay valid (#15 invariant); on
// Šiauliai the fields are hidden and stay empty.
//
// No data is written here: the Vilnius seed adds the client's options once, on
// the first boot after this migration (see `seedServiceOptions`).

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  CREATE TABLE "services_options" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar NOT NULL,
  	"price" numeric NOT NULL,
  	"price_from" boolean DEFAULT false,
  	"price_to" numeric,
  	"price_note" varchar,
  	"duration_from" numeric,
  	"duration" numeric NOT NULL
  );
  ALTER TABLE "services_options" ADD CONSTRAINT "services_options_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."services"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "services_options_order_idx" ON "services_options" USING btree ("_order");
  CREATE INDEX "services_options_parent_id_idx" ON "services_options" USING btree ("_parent_id");
  ALTER TABLE "services" ADD COLUMN "options_question" varchar;
  ALTER TABLE "bookings" ADD COLUMN "service_option" varchar;
  ALTER TABLE "bookings" ADD COLUMN "service_option_price" varchar;
  ALTER TABLE "bookings" ADD COLUMN "service_option_duration" numeric;`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "bookings" DROP COLUMN IF EXISTS "service_option_duration";
  ALTER TABLE "bookings" DROP COLUMN IF EXISTS "service_option_price";
  ALTER TABLE "bookings" DROP COLUMN IF EXISTS "service_option";
  ALTER TABLE "services" DROP COLUMN IF EXISTS "options_question";
  DROP TABLE IF EXISTS "services_options" CASCADE;`)
}
