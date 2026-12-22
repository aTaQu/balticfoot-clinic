import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// Gift vouchers (Dovanų kuponai) — spec #61, ticket G1 (#62).
//
// Creates the `gift_vouchers` table with its enums and user FKs, the
// `payload_locked_documents_rels.gift_vouchers_id` column, and the gift voucher
// section of `clinic_settings` (four columns, two array tables). It covers the
// whole feature, including the refund and withdrawal columns later tickets fill.
//
// SHARED migration: both clinics run it. On a clinic with `profile.giftCards`
// off (Šiauliai) the table stays empty and unregistered and the settings columns
// stay null (#15 inert-schema pattern). Every column added to an existing table
// is nullable, so no existing row changes.
//
// Personal columns are nullable on purpose: they are blanked some months after a
// coupon closes, and the row survives as the accounting trail.
//
// DDL mirrors what the Payload postgres adapter pushes for the Vilnius config.

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  CREATE TYPE "public"."enum_gift_vouchers_status" AS ENUM('awaiting_payment', 'active', 'redeemed', 'expired', 'lapsed', 'withdrawn');
  CREATE TYPE "public"."enum_gift_vouchers_payment_method" AS ENUM('transfer', 'cash', 'card');
  CREATE TYPE "public"."enum_gift_vouchers_source" AS ENUM('online', 'staff');
  CREATE TYPE "public"."enum_gift_vouchers_withdrawal_channel" AS ENUM('online', 'staff');

  CREATE TABLE "gift_vouchers" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"number" varchar,
  	"status" "enum_gift_vouchers_status" DEFAULT 'awaiting_payment',
  	"amount" numeric NOT NULL,
  	"recipient_name" varchar,
  	"buyer_name" varchar,
  	"buyer_email" varchar,
  	"payment_method" "enum_gift_vouchers_payment_method" DEFAULT 'transfer' NOT NULL,
  	"ordered_at" timestamp(3) with time zone NOT NULL,
  	"valid_until" timestamp(3) with time zone,
  	"source" "enum_gift_vouchers_source",
  	"payment_due_at" timestamp(3) with time zone,
  	"paid_at" timestamp(3) with time zone,
  	"paid_by_id" integer,
  	"coupon_sent_at" timestamp(3) with time zone,
  	"redeemed_at" timestamp(3) with time zone,
  	"redeemed_by_id" integer,
  	"withdrawn_at" timestamp(3) with time zone,
  	"withdrawal_name" varchar,
  	"withdrawal_channel" "enum_gift_vouchers_withdrawal_channel",
  	"withdrawn_by_id" integer,
  	"refund_due_at" timestamp(3) with time zone,
  	"refunded_at" timestamp(3) with time zone,
  	"refunded_by_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  CREATE TABLE "clinic_settings_gift_vouchers_amounts" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"amount" numeric NOT NULL
  );

  CREATE TABLE "clinic_settings_gift_vouchers_alert_emails" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"email" varchar NOT NULL
  );

  ALTER TABLE "clinic_settings" ADD COLUMN "gift_vouchers_payee" varchar;
  ALTER TABLE "clinic_settings" ADD COLUMN "gift_vouchers_iban" varchar;
  ALTER TABLE "clinic_settings" ADD COLUMN "gift_vouchers_seller_identity" varchar;
  ALTER TABLE "clinic_settings" ADD COLUMN "gift_vouchers_valid_until" timestamp(3) with time zone;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "gift_vouchers_id" integer;

  ALTER TABLE "gift_vouchers" ADD CONSTRAINT "gift_vouchers_paid_by_id_users_id_fk" FOREIGN KEY ("paid_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "gift_vouchers" ADD CONSTRAINT "gift_vouchers_redeemed_by_id_users_id_fk" FOREIGN KEY ("redeemed_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "gift_vouchers" ADD CONSTRAINT "gift_vouchers_withdrawn_by_id_users_id_fk" FOREIGN KEY ("withdrawn_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "gift_vouchers" ADD CONSTRAINT "gift_vouchers_refunded_by_id_users_id_fk" FOREIGN KEY ("refunded_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "clinic_settings_gift_vouchers_amounts" ADD CONSTRAINT "clinic_settings_gift_vouchers_amounts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."clinic_settings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "clinic_settings_gift_vouchers_alert_emails" ADD CONSTRAINT "clinic_settings_gift_vouchers_alert_emails_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."clinic_settings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_gift_vouchers_fk" FOREIGN KEY ("gift_vouchers_id") REFERENCES "public"."gift_vouchers"("id") ON DELETE cascade ON UPDATE no action;

  CREATE UNIQUE INDEX "gift_vouchers_number_idx" ON "gift_vouchers" USING btree ("number");
  CREATE INDEX "gift_vouchers_status_idx" ON "gift_vouchers" USING btree ("status");
  CREATE INDEX "gift_vouchers_valid_until_idx" ON "gift_vouchers" USING btree ("valid_until");
  CREATE INDEX "gift_vouchers_paid_by_idx" ON "gift_vouchers" USING btree ("paid_by_id");
  CREATE INDEX "gift_vouchers_redeemed_by_idx" ON "gift_vouchers" USING btree ("redeemed_by_id");
  CREATE INDEX "gift_vouchers_withdrawn_by_idx" ON "gift_vouchers" USING btree ("withdrawn_by_id");
  CREATE INDEX "gift_vouchers_refunded_by_idx" ON "gift_vouchers" USING btree ("refunded_by_id");
  CREATE INDEX "gift_vouchers_updated_at_idx" ON "gift_vouchers" USING btree ("updated_at");
  CREATE INDEX "gift_vouchers_created_at_idx" ON "gift_vouchers" USING btree ("created_at");
  CREATE INDEX "clinic_settings_gift_vouchers_amounts_order_idx" ON "clinic_settings_gift_vouchers_amounts" USING btree ("_order");
  CREATE INDEX "clinic_settings_gift_vouchers_amounts_parent_id_idx" ON "clinic_settings_gift_vouchers_amounts" USING btree ("_parent_id");
  CREATE INDEX "clinic_settings_gift_vouchers_alert_emails_order_idx" ON "clinic_settings_gift_vouchers_alert_emails" USING btree ("_order");
  CREATE INDEX "clinic_settings_gift_vouchers_alert_emails_parent_id_idx" ON "clinic_settings_gift_vouchers_alert_emails" USING btree ("_parent_id");
  CREATE INDEX "payload_locked_documents_rels_gift_vouchers_id_idx" ON "payload_locked_documents_rels" USING btree ("gift_vouchers_id");`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "gift_vouchers_id";

  DROP TABLE IF EXISTS "clinic_settings_gift_vouchers_alert_emails" CASCADE;
  DROP TABLE IF EXISTS "clinic_settings_gift_vouchers_amounts" CASCADE;
  ALTER TABLE "clinic_settings" DROP COLUMN IF EXISTS "gift_vouchers_valid_until";
  ALTER TABLE "clinic_settings" DROP COLUMN IF EXISTS "gift_vouchers_seller_identity";
  ALTER TABLE "clinic_settings" DROP COLUMN IF EXISTS "gift_vouchers_iban";
  ALTER TABLE "clinic_settings" DROP COLUMN IF EXISTS "gift_vouchers_payee";

  DROP TABLE IF EXISTS "gift_vouchers" CASCADE;
  DROP TYPE IF EXISTS "public"."enum_gift_vouchers_withdrawal_channel";
  DROP TYPE IF EXISTS "public"."enum_gift_vouchers_source";
  DROP TYPE IF EXISTS "public"."enum_gift_vouchers_payment_method";
  DROP TYPE IF EXISTS "public"."enum_gift_vouchers_status";`)
}
