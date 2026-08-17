import { sql } from "drizzle-orm";
import { pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";

/**
 * Global reference catalog (not user-owned, like `fx_rates`) backing the
 * subscription-form's name autocomplete: seeded with the curated
 * `POPULAR_SERVICES` list (see the matching migration) and grown over time
 * whenever a user's typed name doesn't match anything and they add it.
 */
export const knownServices = pgTable(
  "known_services",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    name: text("name").notNull(),
    domain: text("domain"),
    category: text("category").notNull().default("other"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("known_services_name_lower_idx").on(sql`lower(${table.name})`),
  ],
);

export type KnownServiceRow = typeof knownServices.$inferSelect;
export type NewKnownServiceRow = typeof knownServices.$inferInsert;
