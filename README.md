# Paytrack

A subscription tracker: manage recurring subscriptions across currencies, see spend analytics on a dashboard, and get in-app reminders before renewals charge.

## Features

- **Subscriptions CRUD** — track name, price, currency, billing cycle (weekly/monthly/quarterly/yearly/custom), category, and renewal date.
- **Trial periods** — mark a subscription as trialing with a trial end date; it auto-converts to active (and starts counting toward spend) once the trial ends.
- **Payment history** — log individual payments (amount, date, status, notes) against a subscription as an immutable, per-subscription record; a subscription with logged payments can't be deleted until its history is cleared.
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
| Deploy | Docker / Docker Compose (self-host everything), or split: GitHub Pages (frontend) + Render (backend) |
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

Either way, running `pnpm install` also activates a repo-managed git hook (`.githooks/pre-commit`, wired up via `core.hooksPath`) that auto-bumps the app's version on every commit. The current version is shown in the web app's footer.

## Deploy

**Self-hosted (Docker Compose)** — the primary path above, works as-is on any host that can run `docker compose up --build` with a real domain/TLS in front of it.

**Split: GitHub Pages (frontend) + Render (backend)** — GitHub Pages only serves static files, so the API needs to run elsewhere. This repo is set up for that split:

1. Backend on [Render](https://render.com): dashboard → **New +** → **Blueprint** → connect this repo. `render.yaml` provisions a free Postgres DB, a free Redis (Key Value) instance, and the `apps/api` web service together. After it's created, fill in these env vars on the `paytrack-api` service (Environment tab) — they're intentionally left blank in the Blueprint:
   - `BETTER_AUTH_SECRET` — any random string ≥16 characters.
   - `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` — your OAuth client (or any placeholder if you don't need Google sign-in on the deployed site; email/password still works).
   - `API_PUBLIC_URL` — the service's own `.onrender.com` URL, shown in the dashboard once created.
   - `WEB_PUBLIC_URL` — the GitHub Pages URL from step 2 below (`https://<username>.github.io/<repo>`).
2. Frontend on GitHub Pages: repo Settings → Pages → Source = **GitHub Actions**. Set a repository **variable** (Settings → Secrets and variables → Actions → Variables, not Secrets — it's a public URL) named `VITE_API_URL` to the Render URL from step 1. Push to `main` (or run the workflow manually) — `.github/workflows/deploy-pages.yml` builds and publishes `apps/web` to `https://<username>.github.io/<repo>/`.

Render's free Postgres expires 30 days after creation (14-day grace period, then deleted) and the free web service spins down after 15 minutes idle (30-60s cold start on the next request) — fine for a demo, upgrade to a paid Postgres plan for anything you need to persist long-term.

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
