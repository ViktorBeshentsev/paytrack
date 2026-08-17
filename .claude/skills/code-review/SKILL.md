---
name: code-review
description: Project-specific review checklist for Paytrack, layered on top of the general-purpose /code-review workflow — multi-tenant scoping, shared-schema reuse, BullMQ job scheduling, dataviz/chart conventions, and AppShell layout consistency. Use this whenever reviewing a diff/PR in this repo, or when the user asks "does this look right" / "review this" about a Paytrack change.
---

# Code Review (Paytrack-specific)

This is the project-specific lens to apply during a review — it complements the general `/code-review` slash command's correctness/simplification/efficiency pass, it doesn't replace it. Run through this checklist for any diff touching `apps/api` or `apps/web`:

## Backend
- **Ownership scoping**: any new/changed query touching user-owned data filters by `@CurrentUser().id`, not a client-supplied id. See the `security` skill.
- **Validation**: new request shapes are Zod schemas in `packages/shared-schemas`, wrapped via `nestjs-zod`'s `createZodDto` — not a hand-written `class-validator` DTO duplicating the shape.
- **Scheduled jobs**: any new BullMQ cron uses `Queue.upsertJobScheduler(...)`, not the older `repeat` option, and exposes a manual-trigger debug endpoint for testability. See the `nestjs` skill.
- **Date columns**: date-only fields use Drizzle's `date(..., { mode: "string" })` + `z.iso.date()`, not `Date` mode (breaks OpenAPI generation). See the `postgres-drizzle` skill.
- **Tests**: a new service has a `.spec.ts` covering the happy path, not-found, and (if user-scoped) not-owned-by-current-user cases.

## Frontend
- **Shared schemas**: forms validate against a schema from `@paytrack/shared-schemas`, not a locally redefined one.
- **AppShell**: new protected pages render inside `AppShell`, no duplicated header markup.
- **Query hooks**: server data goes through a TanStack Query hook (with correct `invalidateQueries` on mutation success), not ad hoc `fetch` calls scattered in components.
- **States**: loading/empty/error states are handled explicitly, not left to render a misleading default. See the `ui-ux` skill.
- **Charts**: any new chart followed the `dataviz` skill (color/legend/form choices), not improvised.

## Cross-cutting
- **No silent scope creep**: a bug fix doesn't carry unrelated refactoring; a new feature doesn't touch auth/security code unless required.
- **Docker parity**: if a script/command changes, check whether both the host invocation and the Docker-container invocation need updating (see the `postgres-drizzle` skill's migrate-script split) — a fix applied only on one side is a real recurring failure mode in this repo's history.
- **Secrets**: no real secret values introduced into `.env.example`, committed files, or logs.

If a finding doesn't map to one of the above and is a general code-quality concern (naming, duplication, dead code, performance), defer to the general `/code-review` skill's dimensions rather than inventing project-specific rules for it here.
