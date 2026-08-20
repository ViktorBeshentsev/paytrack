# Paytrack

A subscription tracker: manage recurring subscriptions across currencies, see spend analytics on a dashboard, and get in-app reminders before renewals charge.

## Features

- **Subscriptions CRUD** — track name, price, currency, billing cycle (weekly/monthly/quarterly/yearly/custom), category, and renewal date.
- **Trial periods** — mark a subscription as trialing with a trial end date; it auto-converts to active (and starts counting toward spend) once the trial ends.
- **Archive instead of delete** — a paused or cancelled subscription can be archived instead of hard-deleted; archived subscriptions are listed separately and can be restored back to paused at any time. Archiving is only available once a subscription is paused or cancelled.
- **CSV export** — download all of your subscriptions as CSV from the subscriptions list.
- **Multi-currency dashboard** — spend-over-time and spend-by-category charts, upcoming renewals, all converted to your chosen base currency via daily-refreshed FX rates.
- **In-app reminders** — renewal and trial-ending notifications generated on a schedule (7/3/1/0 days out), with a notifications bell in the UI.
- **Auth** — email/password and Google OAuth (via Better Auth), multi-tenant (every user only ever sees their own data).

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React + TypeScript, Vite, React Router, TanStack Query, React Hook Form + Zod, shadcn/ui + Tailwind CSS, Recharts |
| Backend | NestJS + TypeScript, REST + OpenAPI (Swagger) |
| Database | PostgreSQL + Drizzle ORM |
| Auth | Better Auth (email/password + Google OAuth) |
| Jobs / cache | Redis + BullMQ |
| Testing | Vitest (backend unit + real-database integration tier) + Vitest/React Testing Library (frontend unit) + Playwright (E2E) |
| Monorepo | pnpm + Turborepo |
| Deploy | Docker / Docker Compose (self-host everything), or Render (both the API and the static frontend) |
| CI | GitHub Actions (`.github/workflows/ci.yml`) — build/lint/unit tests, DB integration tests, and Playwright E2E on push/PR to `main` |

## Quick start

**Primary (Docker, one command):**
```bash
cp .env.example .env   # fill in BETTER_AUTH_SECRET / Google OAuth creds for real use
pnpm docker:up          # == docker compose up --build
```
This brings up Postgres, Redis, the API, and the web app together. Open **http://localhost:5173**. `pnpm docker:down` to stop.

**Host-based alternative** (faster iteration, no full container rebuilds):
```bash
docker compose up -d postgres redis
pnpm --filter api dev
pnpm --filter web dev
```

Either way, running `pnpm install` also activates a repo-managed git hook (`.githooks/pre-commit`, wired up via `core.hooksPath`) that auto-bumps the app's version on every commit. `CHANGELOG.json` entries (shown on the web app's `/changelog` page, linked from the version number in the header) are added by hand instead of auto-generated — each one should include `ru`/`uk` translations alongside the English `message`, since the page falls back to English wherever a translation is missing.

## Deploy

**Self-hosted (Docker Compose)** — the primary path above, works as-is on any host that can run `docker compose up --build` with a real domain/TLS in front of it.

**Render (API + frontend together)** — GitHub Pages was the original plan, but it requires a paid GitHub plan for a private repo, so both apps deploy to [Render](https://render.com) instead via `render.yaml`:

1. Dashboard → **New +** → **Blueprint** → connect this repo. Render provisions a free Postgres DB, a free Redis (Key Value) instance, the `apps/api` web service (Docker), and the `apps/web` static site together.
2. Fill in these env vars on the **`paytrack-api`** service (Environment tab) — intentionally left blank in the Blueprint:
   - `BETTER_AUTH_SECRET` — any random string ≥16 characters.
   - `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` — your OAuth client (or any placeholder if you don't need Google sign-in on the deployed site; email/password still works).
   - `API_PUBLIC_URL` — this service's own `.onrender.com` URL, shown in the dashboard once created (Render appends a random suffix if the plain name is taken).
   - `WEB_PUBLIC_URL` — the `paytrack-web` static site's `.onrender.com` URL, same caveat.
3. `render.yaml`'s `paytrack-web` service hardcodes `VITE_API_URL` to `paytrack-api`'s current URL (it has to be known at build time, baked into the static bundle) — if `paytrack-api` is ever recreated under a different URL, update that line and redeploy `paytrack-web`.
4. Optional: set `VITE_SENTRY_DSN` (a build-time env var, like `VITE_API_URL`) on the `paytrack-web` service to enable Sentry error tracking in the frontend. Leaving it unset (the default) disables Sentry entirely — no overhead, no behavior change.
5. Both services set `autoDeployTrigger: checksPass` — Render waits for all of `.github/workflows/ci.yml`'s jobs to report success on a commit (via GitHub's Checks API) before deploying it, so a red CI run never ships. No extra secrets or manual hook wiring needed.

Render's free Postgres expires 30 days after creation (14-day grace period, then deleted) and the free `paytrack-api` service spins down after 15 minutes idle (30-60s cold start on the next request) — fine for a demo, upgrade to a paid Postgres plan for anything you need to persist long-term. The static `paytrack-web` site has no such cold-start (static hosting stays up).

## Scripts

| Command | What it does |
|---|---|
| `pnpm build` | Build all packages (turbo-orchestrated) |
| `pnpm test` | Run all unit tests (backend Vitest + frontend Vitest/RTL, turbo-orchestrated) |
| `pnpm lint` | Lint all packages |
| `pnpm --filter web test` | Run the frontend Vitest/RTL unit tests only |
| `pnpm --filter web test:e2e` | Run the Playwright E2E suite (needs a dedicated `paytrack_test` database — see `CLAUDE.md`) |
| `pnpm db:generate` / `pnpm db:migrate` | Generate/apply Drizzle migrations |
| `pnpm docker:up` / `pnpm docker:down` | Start/stop the full Docker stack |

## Project structure

```
apps/
  web/       - frontend (Vite + React)
  api/       - backend (NestJS)

packages/
  shared-schemas/   - Zod schemas + inferred types, shared by both apps
  tsconfig/         - shared TypeScript configs
  eslint-config/    - shared ESLint config
```

## Development

This repo is set up for [Claude Code](https://claude.com/claude-code) with project-specific conventions, split into a few distinct layers:

- **Rules** (`.claude/rules/`) — short, hard constraints ("never"/"always"), one file per area: `general`, `frontend`, `backend`, `database`, `domain` (subscription/billing business rules), `testing`, `security`, `git` (commit/push/PR authorization boundaries).
- **Skills** (`.claude/skills/`) — the *how*: established patterns, real gotchas hit during development, and pointers to the files that demonstrate them: `react-typescript`, `frontend-architecture`, `ui-ux`, `nestjs`, `postgres-drizzle`, `testing`, `security`, `code-review`.
- **Agents** (`.claude/agents/`) — 9 specialized subagents: `architect`, `product-manager`, `subscription-domain-expert`, `code-reviewer`, `security-reviewer` are read-only advisors (they never edit files); `frontend-engineer`, `backend-engineer`, `database-engineer`, `qa-engineer` implement within their named scope. Invoking one by name isn't guaranteed to work in every Claude Code interface — see `CLAUDE.md`'s "Project subagents" section for the fallback if direct invocation isn't recognized.
- **MCP servers** (`.mcp.json`) — `github`, `playwright`, `context7`, `postgres`, `sentry`.

See **[CLAUDE.md](./CLAUDE.md)** for the full workflow, the rules-vs-skills rationale, the recommended agent chaining order, and known gaps — worth a read even if you're not using Claude Code, since it documents real decisions made in this codebase.
