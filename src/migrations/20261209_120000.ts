import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// Practitioners & team card (map #14 / ticket #17 / T3).
//
// Adds the Vilnius-only `practitioners` collection (+ its `credentials` array
// sub-table and its `_rels` table for the `excludedServices` hasMany relation)
// and the nullable `bookings.practitioner` relation.
//
// This is a SHARED migration: both clinics run it. On Šiauliai the new objects
// are created but stay inert — the `practitioners` collection is unregistered
// under the `siauliai` profile, and `bookings.practitioner_id` is nullable so
// every existing Šiauliai row remains valid with it left NULL (#15 invariant).
//
// DDL mirrors exactly what the Payload postgres adapter pushes for the config
// under CLINIC_PROFILE=vilnius (verified by diffing a before/after pg_dump).

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  CREATE TABLE "practitioners" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"photo_id" integer NOT NULL,
  	"title" varchar,
  	"bio" jsonb,
  	"order" numeric,
  	"active" boolean DEFAULT true,
  	"user_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  CREATE TABLE "practitioners_credentials" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"credential" varchar NOT NULL
  );

  CREATE TABLE "practitioners_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"services_id" integer
  );

  ALTER TABLE "bookings" ADD COLUMN "practitioner_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "practitioners_id" integer;

  ALTER TABLE "practitioners" ADD CONSTRAINT "practitioners_photo_id_media_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "practitioners" ADD CONSTRAINT "practitioners_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "practitioners_credentials" ADD CONSTRAINT "practitioners_credentials_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."practitioners"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "practitioners_rels" ADD CONSTRAINT "practitioners_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."practitioners"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "practitioners_rels" ADD CONSTRAINT "practitioners_rels_services_fk" FOREIGN KEY ("services_id") REFERENCES "public"."services"("id") ON DELETE cascade ON UPDATE no action;

  CREATE INDEX "practitioners_photo_idx" ON "practitioners" USING btree ("photo_id");
  CREATE INDEX "practitioners_user_idx" ON "practitioners" USING btree ("user_id");
  CREATE INDEX "practitioners_updated_at_idx" ON "practitioners" USING btree ("updated_at");
  CREATE INDEX "practitioners_created_at_idx" ON "practitioners" USING btree ("created_at");
  CREATE INDEX "practitioners_credentials_order_idx" ON "practitioners_credentials" USING btree ("_order");
  CREATE INDEX "practitioners_credentials_parent_id_idx" ON "practitioners_credentials" USING btree ("_parent_id");
  CREATE INDEX "practitioners_rels_order_idx" ON "practitioners_rels" USING btree ("order");
  CREATE INDEX "practitioners_rels_parent_idx" ON "practitioners_rels" USING btree ("parent_id");
  CREATE INDEX "practitioners_rels_path_idx" ON "practitioners_rels" USING btree ("path");
  CREATE INDEX "practitioners_rels_services_id_idx" ON "practitioners_rels" USING btree ("services_id");

  ALTER TABLE "bookings" ADD CONSTRAINT "bookings_practitioner_id_practitioners_id_fk" FOREIGN KEY ("practitioner_id") REFERENCES "public"."practitioners"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "bookings_practitioner_idx" ON "bookings" USING btree ("practitioner_id");

  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_practitioners_fk" FOREIGN KEY ("practitioners_id") REFERENCES "public"."practitioners"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_practitioners_id_idx" ON "payload_locked_documents_rels" USING btree ("practitioners_id");`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_practitioners_fk";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_practitioners_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "practitioners_id";

  ALTER TABLE "bookings" DROP CONSTRAINT IF EXISTS "bookings_practitioner_id_practitioners_id_fk";
  DROP INDEX IF EXISTS "bookings_practitioner_idx";
  ALTER TABLE "bookings" DROP COLUMN IF EXISTS "practitioner_id";

  DROP TABLE IF EXISTS "practitioners_credentials" CASCADE;
  DROP TABLE IF EXISTS "practitioners_rels" CASCADE;
  DROP TABLE IF EXISTS "practitioners" CASCADE;`)
}
