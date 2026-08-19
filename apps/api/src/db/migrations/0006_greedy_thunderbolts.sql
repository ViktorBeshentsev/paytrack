ALTER TYPE "public"."subscription_status" ADD VALUE 'trial';--> statement-breakpoint
ALTER TYPE "public"."notification_type" ADD VALUE 'trial_ending';--> statement-breakpoint
ALTER TABLE "subscriptions" ADD COLUMN "trial_end_date" date;--> statement-breakpoint
CREATE INDEX "subscriptions_status_idx" ON "subscriptions" USING btree ("status");