import { sql } from "drizzle-orm";
import { index, pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { user } from "./auth.schema";
import { subscriptions } from "./subscriptions.schema";

export const notificationTypeEnum = pgEnum("notification_type", [
  "renewal_upcoming",
  "renewal_today",
  "trial_ending",
  "budget_exceeded",
]);

/**
 * In-app renewal reminders, generated hourly by the `reminder-generation`
 * BullMQ job (see `notifications/reminder-generation.processor.ts`) for
 * subscriptions renewing within the next 7 days. Deduping across hourly
 * runs happens in application logic (see the processor), not via a DB
 * constraint, since the same subscription legitimately gets multiple
 * `renewal_upcoming` rows over its lifetime (one per threshold crossed).
 *
 * `subscriptionId` is nullable because `budget_exceeded` notifications
 * (generated hourly by `notifications/budget-check.processor.ts`) are
 * user-level, not tied to any single subscription.
 */
export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    subscriptionId: uuid("subscription_id").references(() => subscriptions.id, {
      onDelete: "cascade",
    }),
    type: notificationTypeEnum("type").notNull(),
    message: text("message").notNull(),
    readAt: timestamp("read_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [index("notifications_user_id_idx").on(table.userId)],
);

export type Notification = typeof notifications.$inferSelect;
export type NewNotification = typeof notifications.$inferInsert;
