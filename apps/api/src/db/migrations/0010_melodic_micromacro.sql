ALTER TYPE "public"."notification_type" ADD VALUE 'budget_exceeded';--> statement-breakpoint
ALTER TABLE "notifications" ALTER COLUMN "subscription_id" DROP NOT NULL;