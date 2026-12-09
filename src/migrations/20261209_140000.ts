import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// Client directory + booking→client link (map #14 / tickets #19, #24 / T6).
//
// Adds the Vilnius-only `clients` collection (patient directory) and the
// nullable `bookings.client` relation.
//
// This is a SHARED migration: both clinics run it. On Šiauliai the new objects
// are created but stay inert — the `clients` collection is unregistered under
// the `siauliai` profile, and `bookings.client_id` is nullable so every
// existing Šiauliai row remains valid with it left NULL (#15 invariant). The
// patient* fields on bookings are untouched and remain the frozen snapshot.
//
// DDL mirrors exactly what the Payload postgres adapter pushes for the config
// under CLINIC_PROFILE=vilnius (verified by diffing a before/after pg_dump).
// No pg_trgm: the directory matcher runs in memory over a bounded fetch
// (phone-normalisation and diacritic-folding cannot be expressed in SQL, and a
// single clinic's directory is small), so there is no trigram query path to index.

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  CREATE TABLE "clients" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"phone" varchar,
  	"email" varchar,
  	"created_by_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  ALTER TABLE "bookings" ADD COLUMN "client_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "clients_id" integer;

  ALTER TABLE "clients" ADD CONSTRAINT "clients_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "bookings" ADD CONSTRAINT "bookings_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_clients_fk" FOREIGN KEY ("clients_id") REFERENCES "public"."clients"("id") ON DELETE cascade ON UPDATE no action;

  CREATE INDEX "clients_created_by_idx" ON "clients" USING btree ("created_by_id");
  CREATE INDEX "clients_updated_at_idx" ON "clients" USING btree ("updated_at");
  CREATE INDEX "clients_created_at_idx" ON "clients" USING btree ("created_at");
  CREATE INDEX "bookings_client_idx" ON "bookings" USING btree ("client_id");
  CREATE INDEX "payload_locked_documents_rels_clients_id_idx" ON "payload_locked_documents_rels" USING btree ("clients_id");`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_clients_fk";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_clients_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "clients_id";

  ALTER TABLE "bookings" DROP CONSTRAINT IF EXISTS "bookings_client_id_clients_id_fk";
  DROP INDEX IF EXISTS "bookings_client_idx";
  ALTER TABLE "bookings" DROP COLUMN IF EXISTS "client_id";

  DROP TABLE IF EXISTS "clients" CASCADE;`)
}
