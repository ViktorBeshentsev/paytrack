ALTER TABLE "payment_history" DROP CONSTRAINT "payment_history_subscription_id_subscriptions_id_fk";
--> statement-breakpoint
ALTER TABLE "payment_history" ADD CONSTRAINT "payment_history_subscription_id_subscriptions_id_fk" FOREIGN KEY ("subscription_id") REFERENCES "public"."subscriptions"("id") ON DELETE restrict ON UPDATE no action;