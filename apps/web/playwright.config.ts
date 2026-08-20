import { defineConfig, devices } from "@playwright/test";

/**
 * E2E config for the paytrack web app.
 *
 * Precondition (not orchestrated here): postgres + redis must already be
 * running, e.g. `docker compose up -d postgres redis` from the repo root.
 *
 * The `webServer` array below starts both the api and the web dev servers
 * for the duration of the test run. The api is pointed at a dedicated
 * `paytrack_test` Postgres database (see repo root README / this comment)
 * so E2E runs never pollute normal dev data. Create it once with:
 *
 *   docker exec paytrack-postgres-1 psql -U paytrack -d postgres -c "CREATE DATABASE paytrack_test;"
 *   DATABASE_URL=postgresql://paytrack:paytrack@localhost:5432/paytrack_test \
 *     pnpm --filter api exec tsx src/db/migrate.ts
 *
 * Even with a dedicated DB, each spec still generates unique data (emails
 * keyed off Date.now()/random suffixes) so re-runs against a non-empty test
 * DB never collide with leftovers from a previous run.
 */
const API_PORT = 3000;
const WEB_PORT = 5173;
const TEST_DATABASE_URL =
  process.env.E2E_DATABASE_URL ??
  "postgresql://paytrack:paytrack@localhost:5432/paytrack_test";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  timeout: 30_000,
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
    {
      // "iPhone" presets default to WebKit, which isn't installed in this
      // environment (and mismatches the project name); use an Android/Chrome
      // preset so this project actually runs on Chromium like the desktop one.
      name: "mobile-chrome",
      use: { ...devices["Pixel 7"] },
    },
  ],
  webServer: [
    {
      command: "pnpm --filter api dev",
      url: `http://localhost:${API_PORT}/api/health`,
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
      env: {
        DATABASE_URL: TEST_DATABASE_URL,
      },
    },
    {
      command: "pnpm --filter web dev",
      url: `http://localhost:${WEB_PORT}`,
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
  ],
});
