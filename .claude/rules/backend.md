# Backend Rules

- Backend uses NestJS + TypeScript (`apps/api`).
- Follow modular architecture: one Nest module per feature (see the `nestjs` skill).
- Controllers handle HTTP concerns only (routing, status codes) — no business logic in controllers.
- Services contain business logic **and** the Drizzle queries for their feature — this codebase has no separate repository layer, don't introduce one without an explicit decision to do so.
- Validate all external input via a Zod schema from `packages/shared-schemas`, wrapped as a `nestjs-zod` DTO.
- Never expose raw Drizzle row shapes through the API where they leak internal-only fields — return an explicit, intentional response shape.
- All resources must be authorized against the current user (`@CurrentUser()`) — see `rules/domain.md` and `rules/security.md`.
- Never trust IDs supplied by the client for ownership checks.
- API endpoints follow consistent REST conventions (correct verbs/status codes: 200/201/204/400/404).
- Business logic must be testable without an HTTP request — a service method should be callable and assertable directly in a test.
- Do not put business logic inside controllers.
