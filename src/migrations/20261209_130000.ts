import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// Two-mode availability engine (map #14 / ticket #16 / T4).
//
// Adds the two Vilnius-only collections behind the grafikas schedule model —
// `practitioner_schedules` (Darbo grafikas, recurring weekly bands, with its
// `days` hasMany-select sub-table + enum) and `practitioner_time_off` (Nedarbo
// laikas, punch-outs) — plus the nullable `availability_windows.practitioner`
// relation (Darbo laikai becomes the Vilnius one-off opening layer).
//
// This is a SHARED migration: both clinics run it. On Šiauliai the new objects
// are created but stay inert — the two collections are unregistered under the
// `siauliai` profile, and `availability_windows.practitioner_id` is nullable so
// every existing Šiauliai window remains valid with it left NULL (#15
// invariant).
//
// DDL mirrors exactly what the Payload postgres adapter pushes for the config
// under CLINIC_PROFILE=vilnius (verified by diffing a before/after pg_dump).

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  CREATE TYPE "public"."enum_practitioner_schedules_days" AS ENUM('monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday');

  CREATE TABLE "practitioner_schedules" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"practitioner_id" integer NOT NULL,
  	"start_time" varchar NOT NULL,
  	"end_time" varchar NOT NULL,
  	"note" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  CREATE TABLE "practitioner_schedules_days" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_practitioner_schedules_days",
  	"id" serial PRIMARY KEY NOT NULL
  );

  CREATE TABLE "practitioner_time_off" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"practitioner_id" integer NOT NULL,
  	"start_date" timestamp(3) with time zone NOT NULL,
  	"end_date" timestamp(3) with time zone,
  	"start_time" varchar,
  	"end_time" varchar,
  	"note" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  ALTER TABLE "availability_windows" ADD COLUMN "practitioner_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "practitioner_schedules_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "practitioner_time_off_id" integer;

  ALTER TABLE "practitioner_schedules" ADD CONSTRAINT "practitioner_schedules_practitioner_id_practitioners_id_fk" FOREIGN KEY ("practitioner_id") REFERENCES "public"."practitioners"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "practitioner_schedules_days" ADD CONSTRAINT "practitioner_schedules_days_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."practitioner_schedules"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "practitioner_time_off" ADD CONSTRAINT "practitioner_time_off_practitioner_id_practitioners_id_fk" FOREIGN KEY ("practitioner_id") REFERENCES "public"."practitioners"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "availability_windows" ADD CONSTRAINT "availability_windows_practitioner_id_practitioners_id_fk" FOREIGN KEY ("practitioner_id") REFERENCES "public"."practitioners"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_practitioner_schedules_fk" FOREIGN KEY ("practitioner_schedules_id") REFERENCES "public"."practitioner_schedules"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_practitioner_time_off_fk" FOREIGN KEY ("practitioner_time_off_id") REFERENCES "public"."practitioner_time_off"("id") ON DELETE cascade ON UPDATE no action;

  CREATE INDEX "practitioner_schedules_practitioner_idx" ON "practitioner_schedules" USING btree ("practitioner_id");
  CREATE INDEX "practitioner_schedules_updated_at_idx" ON "practitioner_schedules" USING btree ("updated_at");
  CREATE INDEX "practitioner_schedules_created_at_idx" ON "practitioner_schedules" USING btree ("created_at");
  CREATE INDEX "practitioner_schedules_days_order_idx" ON "practitioner_schedules_days" USING btree ("order");
  CREATE INDEX "practitioner_schedules_days_parent_idx" ON "practitioner_schedules_days" USING btree ("parent_id");
  CREATE INDEX "practitioner_time_off_practitioner_idx" ON "practitioner_time_off" USING btree ("practitioner_id");
  CREATE INDEX "practitioner_time_off_updated_at_idx" ON "practitioner_time_off" USING btree ("updated_at");
  CREATE INDEX "practitioner_time_off_created_at_idx" ON "practitioner_time_off" USING btree ("created_at");
  CREATE INDEX "availability_windows_practitioner_idx" ON "availability_windows" USING btree ("practitioner_id");
  CREATE INDEX "payload_locked_documents_rels_practitioner_schedules_id_idx" ON "payload_locked_documents_rels" USING btree ("practitioner_schedules_id");
  CREATE INDEX "payload_locked_documents_rels_practitioner_time_off_id_idx" ON "payload_locked_documents_rels" USING btree ("practitioner_time_off_id");`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_practitioner_schedules_fk";
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_practitioner_time_off_fk";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_practitioner_schedules_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_practitioner_time_off_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "practitioner_schedules_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "practitioner_time_off_id";

  ALTER TABLE "availability_windows" DROP CONSTRAINT IF EXISTS "availability_windows_practitioner_id_practitioners_id_fk";
  DROP INDEX IF EXISTS "availability_windows_practitioner_idx";
  ALTER TABLE "availability_windows" DROP COLUMN IF EXISTS "practitioner_id";

  DROP TABLE IF EXISTS "practitioner_schedules_days" CASCADE;
  DROP TABLE IF EXISTS "practitioner_schedules" CASCADE;
  DROP TABLE IF EXISTS "practitioner_time_off" CASCADE;
  DROP TYPE IF EXISTS "public"."enum_practitioner_schedules_days";`)
}
