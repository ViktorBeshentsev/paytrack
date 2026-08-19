/**
 * Vitest `globalSetup` for the real-database integration tier
 * (`vitest.integration.config.ts`). Runs once before any
 * `*.integration.spec.ts` file, migrating the target Postgres database the
 * same way `src/db/migrate.ts` does, then closes the connection on teardown.
 *
 * Defaults to the same `paytrack_test` connection string documented for
 * Playwright E2E (see `apps/web/playwright.config.ts` / README.md) so this
 * tier reuses the existing test-DB convention instead of inventing a second
 * one.
 */
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";

const DEFAULT_TEST_DATABASE_URL = "postgresql://paytrack:paytrack@localhost:5432/paytrack_test";

export default async function setup() {
  const connectionString = process.env.E2E_DATABASE_URL ?? DEFAULT_TEST_DATABASE_URL;

  const pool = new Pool({ connectionString });

  try {
    await pool.query("SELECT 1");
  } catch (err) {
    await pool.end();
    throw new Error(
      `Could not connect to the integration test database at "${connectionString}". ` +
        "Start Postgres and create the paytrack_test database first, e.g.:\n" +
        "  docker compose up -d postgres\n" +
        '  docker exec paytrack-postgres-1 psql -U paytrack -d postgres -c "CREATE DATABASE paytrack_test;"\n' +
        "Then set E2E_DATABASE_URL if it differs from the default.\n" +
        `Original error: ${err instanceof Error ? err.message : String(err)}`,
    );
  }

  const db = drizzle(pool);
  console.log("Running migrations against the integration test database...");
  await migrate(db, { migrationsFolder: "./src/db/migrations" });
  console.log("Integration test database migrations complete.");

  await pool.end();

  return async function teardown() {
    // Migration pool is already closed above; nothing else to tear down
    // here. Per-test pools are created/closed by the specs themselves via
    // `createIntegrationDb()`.
  };
}
