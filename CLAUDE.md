# Paytrack

Subscription tracker: track recurring subscriptions across currencies, view spend analytics, get in-app renewal reminders.

## Stack

pnpm + Turborepo monorepo.

- `apps/web` — Vite + React + TypeScript, React Router, TanStack Query, React Hook Form + Zod, shadcn/ui + Tailwind, Recharts.
- `apps/api` — NestJS + TypeScript, Drizzle ORM (Postgres), Better Auth (email/password + Google OAuth), BullMQ + Redis for scheduled jobs.
- `packages/shared-schemas` — Zod schemas shared between both apps (single source of truth for validation).

## Running it

**Primary (Docker, one command):**
```
cp .env.example .env   # fill in BETTER_AUTH_SECRET / Google OAuth creds for real use
pnpm docker:up          # == docker compose up --build
```
Brings up Postgres, Redis, the API (migrates then starts, hot-reload via bind mount), and the web dev server together. `pnpm docker:down` to stop.

**Host-based alternative** (avoids full container rebuilds when iterating fast):
```
docker compose up -d postgres redis
pnpm --filter api dev
pnpm --filter web dev
```

## Key commands

- `pnpm build` / `pnpm test` / `pnpm lint` — turbo-orchestrated across all packages.
- `pnpm db:generate` / `pnpm db:migrate` — Drizzle migrations (host-based; uses root `.env` via `--env-file`). Inside Docker, the api container uses `db:migrate:container` instead (no `--env-file` — Compose already injects env vars).
- `pnpm --filter web test:e2e` — Playwright E2E. Needs a dedicated test DB, created once:
  ```
  docker exec paytrack-postgres-1 psql -U paytrack -d postgres -c "CREATE DATABASE paytrack_test;"
  E2E_DATABASE_URL=postgresql://paytrack:paytrack@localhost:5432/paytrack_test pnpm --filter api exec tsx src/db/migrate.ts
  ```

## Conventions

- **Validation**: Zod schemas live in `packages/shared-schemas`, consumed by RHF (`zodResolver`) on the frontend and `nestjs-zod`'s `createZodDto` on the backend. Add new schemas there, not ad hoc in either app.
- **Multi-tenancy**: every Nest service method touching user-owned data scopes its query by `@CurrentUser().id` — see `apps/api/src/subscriptions/subscriptions.service.ts`. Never trust a client-supplied user id.
- **Scheduled jobs**: BullMQ crons register via `Queue.upsertJobScheduler(...)` for idempotent scheduling (not the older `repeat` option) — see `apps/api/src/fx-rates/fx-rate-refresh.processor.ts` and `apps/api/src/notifications/reminder-generation.processor.ts`.
- **Backend tests**: Vitest with a mocked Drizzle db layer — see `apps/api/src/subscriptions/subscriptions.service.spec.ts` for the pattern.
- **Charts**: load the `dataviz` skill before writing any new chart/dashboard component (already followed under `apps/web/src/features/dashboard/components/`).
- **Frontend layout**: protected routes render inside `apps/web/src/components/layout/AppShell.tsx` — don't duplicate header/nav markup per page.

## Project subagents

`.claude/agents/` has 9 specialized subagents for this repo (`architect`, `product-manager`, `frontend-engineer`, `backend-engineer`, `database-engineer`, `subscription-domain-expert`, `qa-engineer`, `code-reviewer`, `security-reviewer`). `architect`/`product-manager`/`subscription-domain-expert`/`code-reviewer`/`security-reviewer` are read-only advisors (no Edit/Write); the rest implement within their named scope.

For a typical feature, the recommended (manual, not automated) chaining order is:
```
product-manager → architect → { frontend-engineer, backend-engineer, database-engineer } → qa-engineer → code-reviewer → security-reviewer
```
Not every step is needed for small changes — skip straight to the relevant implementer(s) for anything self-contained, and reserve the full chain for non-trivial features.

## Known gaps

- No frontend unit tests (Vitest + RTL never added) — Playwright E2E is the only frontend test coverage.
- Node 20.15 on the dev machine triggers a harmless Vite version warning (Vite wants 20.19+/22.12+).
- Google OAuth is intentionally excluded from E2E coverage (not practical to automate); only email/password flows are tested.
