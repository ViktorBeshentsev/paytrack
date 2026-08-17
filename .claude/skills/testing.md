---
name: testing
description: Testing conventions for Paytrack — Vitest with mocked Drizzle for backend unit tests, and the Playwright E2E setup (dedicated test database, dialog handling) for the frontend. Use this whenever writing a test, setting up a test database, or when the user asks to verify a change works, even if they don't explicitly say "write a test."
---

# Testing

## Backend unit tests: Vitest + mocked Drizzle

Every Nest service gets a `<service>.spec.ts` next to it (see `apps/api/src/subscriptions/subscriptions.service.spec.ts`, `dashboard.service.spec.ts`, `notifications.service.spec.ts`). Mock the Drizzle db layer rather than hitting a real database — follow the existing chainable-mock pattern already established in these files rather than inventing a new mocking approach. Cover: the happy path, the "not found" case, and the "exists but not owned by this user → 404" case for anything user-scoped (see the `security`/`nestjs` skills).

Pure logic (date math, dedupe thresholds, currency conversion) gets its own focused spec file separate from the service spec when it's substantial — see `apps/api/src/notifications/renewal-date.util.spec.ts`.

Run with `pnpm --filter api test` (or `pnpm test` at the root via turbo, across all packages).

## Frontend E2E: Playwright

Config at `apps/web/playwright.config.ts`. Key setup:
- **Precondition**: Postgres + Redis must already be running (`docker compose up -d postgres redis`) — the config does not orchestrate Docker itself.
- **Dedicated test database** (`paytrack_test`), created once and referenced via `E2E_DATABASE_URL` — E2E runs never touch dev data:
  ```
  docker exec paytrack-postgres-1 psql -U paytrack -d postgres -c "CREATE DATABASE paytrack_test;"
  E2E_DATABASE_URL=postgresql://paytrack:paytrack@localhost:5432/paytrack_test pnpm --filter api exec tsx src/db/migrate.ts
  ```
- `webServer` starts both the api and web dev servers for the run.
- Each spec generates unique data (e.g. an email keyed off `Date.now()`) so re-runs against a non-empty test DB never collide with leftovers.
- The delete-subscription flow triggers a native `window.confirm()` — handle it with Playwright's `page.on('dialog', ...)`, not manual click sequencing (a hand-driven browser session hangs on native dialogs; Playwright's dialog API doesn't).

Run with `pnpm --filter web test:e2e`. Specs: `auth.spec.ts`, `subscriptions.spec.ts`, `dashboard.spec.ts`. Google OAuth is intentionally excluded — not practical to automate — only email/password flows are covered.

## Frontend unit tests: Vitest + React Testing Library

Config at `apps/web/vitest.config.ts` (jsdom environment, setup file at `apps/web/src/test/setup.ts` registers `@testing-library/jest-dom` matchers and an explicit `afterEach(cleanup)` — this project doesn't turn on Vitest's `globals`, so RTL's auto-cleanup hook never self-registers and must be wired up by hand). `src/test/query-client.tsx` provides `withQueryClient()`, a fresh retry-disabled `QueryClient` + provider wrapper for hook/component tests. Mock `@/lib/api-client` with `vi.mock` rather than hitting the network. Run with `pnpm --filter web test` (or `pnpm test` at the root via turbo, alongside the backend).

Bootstrapped with a representative first slice, not full coverage — see `<service>.spec.ts`/`<hook>.spec.ts`/`<component>.spec.tsx` next to: `useNotifications`, `useMarkNotificationRead`, `useMarkAllNotificationsRead`, `useSubscriptions` (queryKey/cache-invalidation logic), `SubscriptionForm` (create-vs-edit schema swap, the `billingCycle === "custom"` conditional field), `NotificationsBell`, `NotificationsList`, and `UpcomingRenewalsTable` (conditional rendering). Extend this pattern for new hooks/components with real logic rather than inventing a different one; pure pass-through/presentational components still don't need a dedicated test per `.claude/rules/testing.md`.
