/**
 * Shared helpers for real-database integration specs (`*.integration.spec.ts`).
 * Mirrors `DrizzleModule`'s `drizzle(pool, { schema })` construction so the
 * returned db instance has the same type real services expect.
 */
import * as crypto from "node:crypto";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import type { DrizzleDb } from "../../db/drizzle.module";
import * as schema from "../../db/schema";
import { user, type NewUser } from "../../db/schema/auth.schema";

const DEFAULT_TEST_DATABASE_URL = "postgresql://paytrack:paytrack@localhost:5432/paytrack_test";

export interface IntegrationDb {
  db: DrizzleDb;
  pool: Pool;
}

export function createIntegrationDb(): IntegrationDb {
  const connectionString = process.env.E2E_DATABASE_URL ?? DEFAULT_TEST_DATABASE_URL;
  const pool = new Pool({ connectionString });
  const db = drizzle(pool, { schema });
  return { db, pool };
}

/**
 * Truncates every per-test, user-owned table between tests. Deliberately
 * excludes `known_services` and `fx_rates` — those hold seeded reference
 * data unrelated to individual test rows.
 */
export async function truncateUserOwnedTables(db: DrizzleDb): Promise<void> {
  await db.execute(
    sql`TRUNCATE TABLE "subscriptions", "user", "session", "account", "verification" RESTART IDENTITY CASCADE`,
  );
}

/**
 * Inserts a user row directly into the `user` table, bypassing Better
 * Auth's sign-up flow entirely (per the integration-test design — auth is
 * unit-tested in isolation elsewhere).
 */
export async function insertTestUser(
  db: DrizzleDb,
  overrides: Partial<NewUser> = {},
): Promise<string> {
  const id = crypto.randomUUID();
  const [inserted] = await db
    .insert(user)
    .values({
      id,
      name: "Test User",
      email: `test-${crypto.randomUUID()}@example.com`,
      emailVerified: true,
      baseCurrency: "USD",
      ...overrides,
    })
    .returning({ id: user.id });

  if (!inserted) {
    throw new Error("Failed to insert test user");
  }

  return inserted.id;
}
