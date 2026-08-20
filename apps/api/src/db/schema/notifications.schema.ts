import { sql } from "drizzle-orm";
import { index, jsonb, pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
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
    // Kept as an English fallback (and for anywhere the raw text is still
    // useful, e.g. logs) — the frontend renders from `metadata` (structured,
    // locale-independent values) via a translated template when present,
    // falling back to this for older rows created before `metadata` existed.
    message: text("message").notNull(),
    // Structured, type-specific values the frontend needs to render a
    // translated sentence (e.g. { name, price, currency, days } for a
    // renewal) — captured at creation time since spend/budget amounts in
    // particular are point-in-time, not safely re-derivable later.
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    readAt: timestamp("read_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [index("notifications_user_id_idx").on(table.userId)],
);

export type Notification = typeof notifications.$inferSelect;
export type NewNotification = typeof notifications.$inferInsert;
