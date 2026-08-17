---
name: postgres-drizzle
description: PostgreSQL + Drizzle ORM conventions for Paytrack (apps/api) — schema layout, the migration workflow (including the host vs. Docker split), multi-tenant query scoping, and the date-column gotcha that broke OpenAPI generation. Use this whenever writing or reviewing a Drizzle schema, migration, or database query, or when the user asks to add a table/column or change the database, even if they don't mention Drizzle by name.
---

# PostgreSQL + Drizzle (apps/api)

## Schema layout

One file per table under `apps/api/src/db/schema/`, re-exported from `index.ts`: `auth.schema.ts` (Better Auth's own tables — treat as generated, don't hand-edit the shape without regenerating), `subscriptions.schema.ts`, `fx-rates.schema.ts`, `notifications.schema.ts`. New tables follow the same pattern: define with `pgTable`, add indexes for any column used in a `WHERE`/`ORDER BY` (see `subscriptions.schema.ts`'s indexes on `userId` and `nextRenewalDate`), export the table.

## Migrations — two invocation paths, don't mix them up

- **Host**: `pnpm db:generate` (drizzle-kit generate) then `pnpm db:migrate` — the latter is `tsx --env-file=../../.env src/db/migrate.ts`, loading the repo-root `.env` explicitly.
- **Docker (dev container)**: uses `pnpm db:migrate:container` (`tsx src/db/migrate.ts`, no `--env-file`) instead. This split exists because a real bug shipped and broke the containerized dev startup: the container only bind-mounts `apps/api`/`packages`, not the repo root, so `--env-file=../../.env` resolves to a path that doesn't exist inside the container, and Node's `--env-file` throws (doesn't silently ignore) when the target is missing. Inside Docker, env vars are already injected by Compose, so no `.env` file load is needed at all. **If you touch either migrate script, keep both variants and don't collapse them back into one** — that's exactly the regression that happened once already.
- Production Docker image doesn't use either pnpm script — it runs `node dist/db/migrate.js` directly (see `apps/api/Dockerfile`), which never had this problem.

## Multi-tenancy

Every query touching user-owned data filters by `userId` from the authenticated session, never a client-supplied value — see `apps/api/src/subscriptions/subscriptions.service.ts` for the pattern (list/get/update/delete all `WHERE user_id = :currentUserId AND ...`, returning 404 rather than 403 when a row exists but belongs to someone else, so existence isn't leaked). See the `security` skill for the full rationale.

## Date columns: string mode, not Date mode

Date-only columns (e.g. `subscriptions.nextRenewalDate`) use Drizzle's `date(..., { mode: "string" })`, giving plain `"YYYY-MM-DD"` strings end-to-end — **not** `{ mode: "date" }` / a JS `Date` object. This was a real bug: `nestjs-zod`'s OpenAPI generation (via zod v4's `toJSONSchema`) has no representation for a `Date` type and crashes Nest's bootstrap. The paired shared schema uses `z.iso.date()`, matching the HTML `<input type="date">` value format for free. Follow this for any new date-only column — don't reach for `mode: "date"` on a whim.

## Numeric columns

Money amounts use `numeric(precision, scale)` (e.g. `numeric(12, 2)` for prices, `numeric(18, 8)` for FX rates) — never `real`/`float`/`double precision` for currency, to avoid floating-point rounding issues.
