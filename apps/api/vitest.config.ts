import { defineConfig } from "vitest/config";

/**
 * Fast unit-test tier: mocked-Drizzle `*.spec.ts` files only. Real-database
 * integration tests live in `*.integration.spec.ts` files and are run
 * separately via `vitest.integration.config.ts` / `pnpm test:integration` —
 * excluded here so the default `pnpm test` run never tries to hit a real DB.
 */
export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.spec.ts"],
    exclude: ["src/**/*.integration.spec.ts", "node_modules/**"],
  },
});
