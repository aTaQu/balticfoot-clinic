import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// Payload 3.81 → 3.97 (2026-12-22). Two nullable columns, same on both clinics:
//
// - `users.reset_password_requested_at`: Payload throttles "forgot password" and
//   records the last request on every auth collection.
// - `media._objectkey`: added by the S3 storage plugin, so it is in the config
//   only when S3_BUCKET is set (every real deploy). A plain dev push doesn't
//   create it; compare push schemas with S3_BUCKET set, or this looks unneeded.

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "users" ADD COLUMN "reset_password_requested_at" timestamp(3) with time zone;
  ALTER TABLE "media" ADD COLUMN "_objectkey" varchar;`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "media" DROP COLUMN IF EXISTS "_objectkey";
  ALTER TABLE "users" DROP COLUMN IF EXISTS "reset_password_requested_at";`)
}
