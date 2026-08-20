# Paytrack

Subscription tracker: track recurring subscriptions across currencies, view spend analytics, get in-app renewal reminders.

## Stack

pnpm + Turborepo monorepo.

- `apps/web` — Vite + React + TypeScript, React Router, TanStack Query, React Hook Form + Zod, shadcn/ui + Tailwind, Recharts.
- `apps/api` — NestJS + TypeScript, Drizzle ORM (Postgres), Better Auth (email/password + Google OAuth), BullMQ + Redis for scheduled jobs.
- `packages/shared-schemas` — Zod schemas shared between both apps (single source of truth for validation).
- `packages/tsconfig`, `packages/eslint-config` — shared tooling config for both apps.

## Repository layout

```
apps/
  web/       - frontend (feature-folder layout under src/features/<name>/{hooks,components,pages})
  api/       - backend (one Nest module per feature under src/<feature>/)

packages/
  shared-schemas/   - Zod schemas + inferred types, shared by both apps
  tsconfig/         - shared TypeScript configs
  eslint-config/    - shared ESLint config
```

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
- `pnpm test:integration` (or `pnpm --filter api test:integration`) — real-database API integration tests (service layer, no HTTP/Better Auth session), covering `SubscriptionsService` including cross-tenant 404 cases. Reuses the same `paytrack_test` DB/`E2E_DATABASE_URL` convention as Playwright E2E above (same one-time `CREATE DATABASE` step) — migrations run automatically via Vitest `globalSetup`, so no manual migrate step is needed for this tier.

## MCP servers

`.mcp.json` configures 5 project MCP servers: `github`, `playwright`, `context7`, `postgres`, `sentry`. `playwright`/`context7` work unauthenticated (context7 at a lower rate limit without a key). `github`/`context7`/`postgres` need `GITHUB_PERSONAL_ACCESS_TOKEN` / `CONTEXT7_API_KEY` / `PAYTRACK_MCP_DATABASE_URI` present in the **shell environment** Claude Code is started with (documented in `.env`/`.env.example`, but not read from there automatically — Claude Code resolves `.mcp.json`'s `${VAR}` from the process environment). `sentry` authenticates via an interactive OAuth flow on first use; note Paytrack itself has no Sentry SDK wired up, so it has no Paytrack-specific error data yet.

## Development workflow

Before implementing a non-trivial feature:

1. Inspect the existing implementation.
2. Identify existing patterns that can be reused (check `.claude/skills/*/SKILL.md` for the relevant domain).
3. Identify affected frontend, backend and database layers.
4. Check `.claude/rules/*.md` relevant to the change.
5. Implement the smallest correct solution.
6. Add or update tests.
7. Run typecheck / `pnpm build`.
8. Run lint.
9. Run the relevant tests.
10. Review the final diff — including whether `README.md` needs updating (see `.claude/rules/general.md`).

**Important**:
- Do not make unrelated changes.
- Do not introduce new architecture without justification.
- Do not introduce new dependencies without justification.
- Preserve existing behavior unless the task explicitly changes it.
- When requirements are ambiguous, inspect the codebase and existing conventions before making assumptions.

## Rules vs. skills

Two separate reference layers under `.claude/` — neither auto-loads by file path in this Claude Code setup, so read the relevant one(s) explicitly before working in that area:

- **`.claude/rules/*.md`** — short, hard constraints ("never"/"always"), one file per area: `general`, `frontend`, `backend`, `database`, `domain` (subscription/billing business rules — the most important one), `testing`, `security`, `git` (commit/push/PR authorization boundaries, destructive-operation and migration-shortcut bans).
- **`.claude/skills/*/SKILL.md`** — the *how*: established patterns, real gotchas hit during development, and pointers to the actual files that demonstrate them (`react-typescript`, `frontend-architecture`, `ui-ux`, `nestjs`, `postgres-drizzle`, `testing`, `security`, `code-review`).

## Project subagents

`.claude/agents/` has 9 specialized subagents for this repo (`architect`, `product-manager`, `frontend-engineer`, `backend-engineer`, `database-engineer`, `subscription-domain-expert`, `qa-engineer`, `code-reviewer`, `security-reviewer`). `architect`/`product-manager`/`subscription-domain-expert`/`code-reviewer`/`security-reviewer` are read-only advisors (no Edit/Write); the rest implement within their named scope. Each reads the relevant `.claude/rules/*.md` and `.claude/skills/*/SKILL.md` files before working.

For a typical feature, the recommended (manual, not automated) chaining order is:
```
product-manager → architect → { frontend-engineer, backend-engineer, database-engineer } → qa-engineer → code-reviewer → security-reviewer
```
Not every step is needed for small changes — skip straight to the relevant implementer(s) for anything self-contained, and reserve the full chain for non-trivial features.

**Known limitation — invoking these by name may not work directly.** In this session's environment, the `Agent` tool's subagent-type lookup only recognized a fixed built-in list (`claude`, `claude-code-guide`, `Explore`, `general-purpose`, `Plan`, `statusline-setup`) — calling `Agent({ subagent_type: "qa-engineer" })` directly returned `Agent type 'qa-engineer' not found`, even though these project agents exist and follow the standard convention. If you hit the same error: **fall back to a `general-purpose` agent, and explicitly instruct it to first read `.claude/agents/<name>.md` and adopt that persona** before doing the task — this is what was actually used throughout this repo's development whenever direct invocation failed, and it reliably works. Whether direct-by-name invocation works depends on your specific Claude Code interface/version — worth testing in a fresh session (or via a built-in `/agents` command, if your interface has one) rather than assuming either way.

## Known gaps

- Frontend Vitest + RTL unit tests now cover the full hook/component/page surface: all TanStack Query hooks (subscriptions CRUD, dashboard, settings, notifications), the three dashboard charts (empty/populated/theme-color states), and every page (`ProfilePage`, `SettingsPage`, `SubscriptionsListPage`, `SubscriptionNewPage`, `SubscriptionDetailPage`). Playwright E2E remains the higher-level complement, not a substitute.
- A real-database API integration-test tier exists (`apps/api/vitest.integration.config.ts`, run via `pnpm test:integration`) alongside the mocked-Drizzle unit tier — service-layer tests against real Postgres, including cross-tenant 404 cases, for `SubscriptionsService`. Other services (dashboard, notifications, fx-rates) still only have mocked-Drizzle coverage; extending the integration tier to them is a follow-up, not required for every service.
- No repository layer — Nest services call Drizzle directly; there's no separate repository/data-access class between them. This is a deliberate convention, not a gap to close.
- Trial periods are modeled: `subscriptions.status` includes `trial` (with a `trialEndDate` field, auto-converts to `active` via the hourly reminder job). The `payment_history` table (manually-logged payments per subscription) was built and later fully removed by request — status now includes `archived` instead (reachable only from `paused`/`cancelled`, restorable back to `paused`). See `.claude/rules/domain.md` for the rules this must keep satisfying as it evolves.
- Node 20.15 on the dev machine triggers a harmless Vite version warning (Vite wants 20.19+/22.12+).
- Google OAuth is intentionally excluded from E2E coverage (not practical to automate); only email/password flows are tested.
- CI is now configured (`.github/workflows/ci.yml`): `build-lint-test`, `integration`, and `e2e` jobs, the latter two gated behind the first. **Before this can pass on GitHub, `BETTER_AUTH_SECRET` must be added as a repository secret** (Settings → Secrets and variables → Actions) — everything else the `e2e` job needs is inlined non-sensitive placeholder config. Enabling required-status-checks/branch protection is a separate, not-yet-done follow-up (repo-settings changes need explicit permission per `.claude/rules/git.md`).
