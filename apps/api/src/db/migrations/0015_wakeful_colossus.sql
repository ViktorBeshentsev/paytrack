ALTER TABLE "subscriptions" ALTER COLUMN "next_renewal_date" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD COLUMN "archived_at" timestamp;--> statement-breakpoint
-- Data cleanup to match the new invariant (only active/trial subscriptions
-- have a next renewal date) and backfill archivedAt for rows archived
-- before this column existed.
UPDATE "subscriptions" SET "next_renewal_date" = NULL WHERE "status" IN ('paused', 'cancelled', 'archived');--> statement-breakpoint
UPDATE "subscriptions" SET "archived_at" = "updated_at" WHERE "status" = 'archived' AND "archived_at" IS NULL;