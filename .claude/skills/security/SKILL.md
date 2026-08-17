---
name: security
description: Security conventions for Paytrack — multi-tenant ownership checks, CORS, auth session handling, rate limiting, and secrets hygiene. Use this whenever writing or reviewing any endpoint that touches user data, auth, or environment configuration, or when the user asks about security, or before adding a new API route, even if they don't use the word "security."
---

# Security

## Multi-tenant ownership — the most important rule in this codebase

Every query that reads or writes user-owned data (subscriptions, notifications, the user's own profile) must be scoped by the user id taken from the **authenticated session** (`@CurrentUser()`, see the `nestjs` skill), never from a client-supplied body/query/param value. Return 404 (not 403) when a row exists but belongs to a different user — this avoids leaking existence of other users' data. See `apps/api/src/subscriptions/subscriptions.service.ts` for the pattern, and its spec file for the "not owned by this user" test case that must exist for any new user-scoped endpoint. This was verified end-to-end with a real cross-tenant test during development (second user's list is empty, can't read/delete the first user's rows).

## CORS

`apps/api/src/main.ts` enables CORS with `credentials: true`, restricted to `WEB_PUBLIC_URL` only — never widen this to a wildcard or multiple origins without a real reason, since Better Auth's session cookie relies on this being tight.

## Auth sessions

Better Auth issues an httpOnly session cookie; the frontend's `apiClient` and `auth-client` always send `credentials: 'include'`. Don't try to read or manipulate the session cookie directly from frontend code — go through `useSession()`/the Better Auth client.

## Rate limiting — scoped narrowly on purpose

`@nestjs/throttler` only throttles `/api/auth/sign-in/email`, `/sign-up/email`, `/sign-in/social` (10/min/IP) via `apps/api/src/auth/auth-rate-limit.guard.ts` — it is **not** applied to Better Auth's whole catch-all route. A blanket throttle was tried and rejected: it also rate-limited `get-session`, which `useSession()` and the notifications poller (`refetchInterval`) call constantly under normal use, breaking the app for legitimate users within a minute of use. If you need to rate-limit a new endpoint, scope it as narrowly as the specific abuse case requires — don't reach for a global guard by default.

## Secrets hygiene

- Root `.env` holds real values (a generated `BETTER_AUTH_SECRET`, real or placeholder Google OAuth creds) and is gitignored — never remove it from `.gitignore` or commit it.
- `.env.example` holds placeholders only (`replace-with-...`) — if you add a new required env var, add it to both files, with a placeholder (not a real value) in `.env.example`.
- Never log secrets or full env dumps in application code.

## Dependency-injection auth boundary

The global `SessionAuthGuard` (see the `nestjs` skill) means new routes are protected by default — the deliberate action is opting a route *out* with `@Public()`, not opting one in. When adding a new controller, don't add per-route auth checks manually; if a route legitimately needs to be public, mark it explicitly so it's obvious in review.
