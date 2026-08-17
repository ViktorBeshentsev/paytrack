---
name: nestjs
description: NestJS backend conventions for Paytrack (apps/api) — module structure, auth guard/decorators, Zod-based validation via nestjs-zod, and the BullMQ scheduled-job pattern. Use this whenever writing or reviewing any Nest module, controller, service, DTO, or background job, or when the user asks to add a backend endpoint or scheduled task, even if they don't mention NestJS by name.
---

# NestJS (apps/api)

## Module-per-feature structure

Each feature is its own Nest module under `apps/api/src/<feature>/`: `<feature>.module.ts`, `<feature>.controller.ts`, `<feature>.service.ts`, plus DTOs and specs. See `apps/api/src/subscriptions/` as the reference. Register new modules in `apps/api/src/app.module.ts`.

## Auth: guard + decorators

`apps/api/src/auth/` provides:
- A **global** `SessionAuthGuard` (registered via `APP_GUARD`) — every route requires an authenticated session by default.
- `@Public()` — opt out for routes that must be reachable without a session (e.g. `GET /api/health`, the Better Auth catch-all itself).
- `@CurrentUser()` — param decorator exposing the authenticated user on a controller method.

**Never trust a client-supplied user id in a request body or query param.** Every service method that reads/writes user-owned data takes the user id from `@CurrentUser()` and scopes the query with it — see `apps/api/src/subscriptions/subscriptions.service.ts`. This is the single most important rule in this backend; see the `security` skill for the full rationale.

## Validation: nestjs-zod, not hand-written DTOs

DTOs are generated from the shared Zod schemas in `packages/shared-schemas` via `nestjs-zod`'s `createZodDto(...)`, not hand-written `class-validator` classes duplicating the same shape. A global `ZodValidationPipe` is wired in `apps/api/src/main.ts`. If a new endpoint needs validation, add/extend the Zod schema in `packages/shared-schemas` first, then wrap it as a DTO — don't write a parallel class-validator DTO "just for the backend."

## Swagger

Every controller is decorated with `@ApiTags(...)` consistent with existing ones (see `subscriptions.controller.ts`, `dashboard.controller.ts`). Docs are served at `/api/docs`.

## Scheduled jobs: BullMQ + `upsertJobScheduler`

Recurring jobs (FX rate refresh, reminder generation) register their cron schedule via `Queue.upsertJobScheduler(id, repeatOpts, jobTemplate)` in the processor's `onModuleInit` — see `apps/api/src/fx-rates/fx-rate-refresh.processor.ts` and `apps/api/src/notifications/reminder-generation.processor.ts`. This is BullMQ 6.x's idempotent scheduling API — restarting the app doesn't create duplicate schedules. **Do not use the older `repeat` option on `queue.add()`** for recurring jobs; it doesn't have the same idempotent-upsert guarantee across restarts.

Every scheduled job also exposes a manual-trigger debug endpoint (e.g. `GET /api/fx-rates/refresh-now`, `GET /api/notifications/generate-now`, both protected, not `@Public()`) so it can be exercised in dev/tests without waiting for the cron — follow this pattern for new jobs.

## Queue module

`apps/api/src/queue/queue.module.ts` is global and registers the BullMQ root connection once (from `REDIS_URL`). Feature modules register their own named queues via `BullModule.registerQueue({ name: ... })` — don't re-register the root connection per feature.

## Rate limiting

`@nestjs/throttler` is scoped narrowly to `/api/auth/sign-in*`, `/sign-up*`, `/sign-in/social` via a custom guard (`apps/api/src/auth/auth-rate-limit.guard.ts`) — not applied globally or to the whole Better Auth catch-all route. See the `security` skill for why.
