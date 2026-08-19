import { defineConfig } from "vitest/config";

/**
 * Real-database integration tier: `*.integration.spec.ts` files only, run
 * against a real Postgres (see `src/test/integration/global-setup.ts`).
 *
 * `singleFork: true` is required (not just nice-to-have): every integration
 * spec truncates shared tables in `afterEach`, so specs/files must run
 * sequentially against the one real DB connection — concurrent forks would
 * race each other's truncation against in-flight queries.
 */
export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.integration.spec.ts"],
    exclude: ["node_modules/**"],
    globalSetup: ["./src/test/integration/global-setup.ts"],
    pool: "forks",
    poolOptions: {
      forks: {
        singleFork: true,
      },
    },
  },
});
