import { sql } from "drizzle-orm";
import {
  char,
  date,
  index,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { user } from "./auth.schema";
import { subscriptions } from "./subscriptions.schema";

export const paymentStatusEnum = pgEnum("payment_status", ["paid", "failed", "refunded"]);

/**
 * Immutable record of each historical charge for a subscription. Rows are
 * never updated once created (see `.claude/rules/domain.md` — historical
 * financial records must remain immutable), hence no `updatedAt` column.
 */
export const paymentHistory = pgTable(
  "payment_history",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    // Deliberately "restrict", not "cascade": a subscription with logged
    // payment history must not be deletable at all (see
    // `.claude/rules/domain.md` — historical financial records must remain
    // immutable, so silently cascading a subscription delete into wiping its
    // payment history is the wrong default). `SubscriptionsService.remove()`
    // catches the resulting FK-violation and reports it as a 409.
    subscriptionId: uuid("subscription_id")
      .notNull()
      .references(() => subscriptions.id, { onDelete: "restrict" }),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    currency: char("currency", { length: 3 }).notNull(),
    paidOn: date("paid_on", { mode: "string" }).notNull(),
    paymentStatus: paymentStatusEnum("payment_status").notNull().default("paid"),
    notes: text("notes"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    index("payment_history_user_id_idx").on(table.userId),
    index("payment_history_subscription_id_idx").on(table.subscriptionId),
    index("payment_history_paid_on_idx").on(table.paidOn),
  ],
);

export type PaymentHistory = typeof paymentHistory.$inferSelect;
export type NewPaymentHistory = typeof paymentHistory.$inferInsert;
