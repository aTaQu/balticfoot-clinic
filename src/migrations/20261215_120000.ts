import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// Per-specialist patient reviews — `reviews` collection (Atsiliepimai) (map #37 /
// spec #43 / ticket R2 #47).
//
// Creates the `reviews` table with its two enums (status, removal reason), the
// required FK to `practitioners`, the nullable removed_by / restored_by FKs to
// `users`, and the `payload_locked_documents_rels.reviews_id` column + FK + index.
// The `practitioners` table already exists on both clinics (20261209_120000), so
// nothing is needed for it.
//
// SHARED migration: both clinics run it. On a clinic with `profile.reviews` off
// (Vilnius today) the table is created but stays empty and unsurfaced — the
// collection is unregistered (#15 inert-schema pattern).
//
// Personal columns (first_name, surname, email, text) are nullable on purpose:
// purge/erase blank them and the row survives as a tombstone (#40).
//
// DDL mirrors exactly what the Payload postgres adapter pushes for the config
// with `reviews` registered (verified by diffing pg_dump of the pushed schema
// against this chain on a fresh DB; down/up round-trip clean).

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  CREATE TYPE "public"."enum_reviews_status" AS ENUM('published', 'removed', 'erased');
  CREATE TYPE "public"."enum_reviews_removal_reason" AS ENUM('fake', 'spam', 'offensive', 'unlawful', 'third_party_data', 'author_withdrawal');

  CREATE TABLE "reviews" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"practitioner_id" integer NOT NULL,
  	"first_name" varchar,
  	"surname" varchar,
  	"email" varchar,
  	"text" varchar,
  	"status" "enum_reviews_status" DEFAULT 'published' NOT NULL,
  	"consent_at" timestamp(3) with time zone,
  	"consent_version" varchar,
  	"withdrawal_token_hash" varchar,
  	"removed_at" timestamp(3) with time zone,
  	"removed_by_id" integer,
  	"removal_reason" "enum_reviews_removal_reason",
  	"removal_note" varchar,
  	"restored_at" timestamp(3) with time zone,
  	"restored_by_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "reviews_id" integer;

  ALTER TABLE "reviews" ADD CONSTRAINT "reviews_practitioner_id_practitioners_id_fk" FOREIGN KEY ("practitioner_id") REFERENCES "public"."practitioners"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "reviews" ADD CONSTRAINT "reviews_removed_by_id_users_id_fk" FOREIGN KEY ("removed_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "reviews" ADD CONSTRAINT "reviews_restored_by_id_users_id_fk" FOREIGN KEY ("restored_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_reviews_fk" FOREIGN KEY ("reviews_id") REFERENCES "public"."reviews"("id") ON DELETE cascade ON UPDATE no action;

  CREATE INDEX "reviews_practitioner_idx" ON "reviews" USING btree ("practitioner_id");
  CREATE INDEX "reviews_status_idx" ON "reviews" USING btree ("status");
  CREATE INDEX "reviews_withdrawal_token_hash_idx" ON "reviews" USING btree ("withdrawal_token_hash");
  CREATE INDEX "reviews_removed_by_idx" ON "reviews" USING btree ("removed_by_id");
  CREATE INDEX "reviews_restored_by_idx" ON "reviews" USING btree ("restored_by_id");
  CREATE INDEX "reviews_updated_at_idx" ON "reviews" USING btree ("updated_at");
  CREATE INDEX "reviews_created_at_idx" ON "reviews" USING btree ("created_at");
  CREATE INDEX "payload_locked_documents_rels_reviews_id_idx" ON "payload_locked_documents_rels" USING btree ("reviews_id");`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_reviews_fk";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_reviews_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "reviews_id";

  DROP TABLE IF EXISTS "reviews" CASCADE;
  DROP TYPE IF EXISTS "public"."enum_reviews_removal_reason";
  DROP TYPE IF EXISTS "public"."enum_reviews_status";`)
}
