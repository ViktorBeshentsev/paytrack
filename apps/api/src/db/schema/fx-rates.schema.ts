import { char, numeric, pgTable, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

/**
 * One row per currency pair, refreshed daily by the `fx-rate-refresh` BullMQ
 * job (see `fx-rates/fx-rate-refresh.processor.ts`). Rates are always
 * relative to a pivot base currency (frankfurter.app returns everything
 * relative to EUR), so lookups/conversions pivot through `baseCurrency`.
 */
export const fxRates = pgTable(
  "fx_rates",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    baseCurrency: char("base_currency", { length: 3 }).notNull(),
    quoteCurrency: char("quote_currency", { length: 3 }).notNull(),
    rate: numeric("rate", { precision: 18, scale: 8 }).notNull(),
    fetchedAt: timestamp("fetched_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("fx_rates_base_quote_idx").on(table.baseCurrency, table.quoteCurrency),
  ],
);

export type FxRate = typeof fxRates.$inferSelect;
export type NewFxRate = typeof fxRates.$inferInsert;
