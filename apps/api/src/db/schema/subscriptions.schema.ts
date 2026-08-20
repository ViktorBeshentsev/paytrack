import { sql } from "drizzle-orm";
import {
  char,
  date,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { user } from "./auth.schema";

export const billingCycleEnum = pgEnum("billing_cycle", [
  "weekly",
  "monthly",
  "quarterly",
  "yearly",
  "custom",
]);

export const subscriptionStatusEnum = pgEnum("subscription_status", [
  "active",
  "cancelled",
  "paused",
  "trial",
  "archived",
]);

export const subscriptions = pgTable(
  "subscriptions",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    price: numeric("price", { precision: 12, scale: 2 }).notNull(),
    currency: char("currency", { length: 3 }).notNull(),
    billingCycle: billingCycleEnum("billing_cycle").notNull(),
    customIntervalDays: integer("custom_interval_days"),
    category: text("category").notNull().default("other"),
    // Nullable: only active/trial subscriptions have a next renewal date —
    // paused/cancelled/archived ones don't, enforced in
    // `SubscriptionsService.update()`/`create()`.
    nextRenewalDate: date("next_renewal_date", { mode: "string" }),
    status: subscriptionStatusEnum("status").notNull().default("active"),
    trialEndDate: date("trial_end_date", { mode: "string" }),
    // Set when a subscription transitions to "archived", cleared on restore
    // — drives the "Archive date" column on the archived-subscriptions table.
    archivedAt: timestamp("archived_at"),
    notes: text("notes"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [
    index("subscriptions_user_id_idx").on(table.userId),
    index("subscriptions_next_renewal_date_idx").on(table.nextRenewalDate),
    index("subscriptions_status_idx").on(table.status),
  ],
);

export type Subscription = typeof subscriptions.$inferSelect;
export type NewSubscription = typeof subscriptions.$inferInsert;
