ALTER TABLE "subscriptions" ALTER COLUMN "next_renewal_date" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD COLUMN "archived_at" timestamp;--> statement-breakpoint
-- Data cleanup to match the new invariant (only active/trial subscriptions
-- have a next renewal date) and backfill archivedAt for rows archived
-- before this column existed. Cast "status" to text rather than comparing
-- against the enum directly: on a fresh database every pending migration
-- runs in one transaction, and Postgres forbids referencing an enum value
-- ("archived", added by an earlier migration in this same batch) before
-- that ADD VALUE has committed. Comparing as text sidesteps that entirely.
UPDATE "subscriptions" SET "next_renewal_date" = NULL WHERE "status"::text IN ('paused', 'cancelled', 'archived');--> statement-breakpoint
UPDATE "subscriptions" SET "archived_at" = "updated_at" WHERE "status"::text = 'archived' AND "archived_at" IS NULL;