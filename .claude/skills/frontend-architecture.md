---
name: frontend-architecture
description: Overall structure of the Paytrack frontend (apps/web) — routing, the shared AppShell layout, protected-route auth gating, and where new pages/features should be wired in. Use this whenever adding a new route, page, or navigation element, or when the user asks where something should live in the frontend, even if they don't name these concepts directly.
---

# Frontend Architecture (apps/web)

## Routing

Router lives in `apps/web/src/App.tsx` (React Router `createBrowserRouter`-style config). Public routes: `/login`, `/register`. Protected routes: `/`, `/subscriptions`, `/subscriptions/new`, `/subscriptions/:id`, `/settings`.

Every protected route is wrapped in `apps/web/src/features/auth/ProtectedRoute.tsx`, which reads `useSession()` (from `apps/web/src/lib/auth-client.ts`, wrapping `better-auth/react`) and redirects to `/login` if unauthenticated, showing a spinner while the session is loading.

## Shared layout — AppShell

All protected pages render inside `apps/web/src/components/layout/AppShell.tsx`, which owns the header: app name, Subscriptions/Settings nav links, `NotificationsBell`, sign-out button. **Do not duplicate header markup in a page component** — this was a real mistake made mid-project (Dashboard originally had its own inline header, then Subscriptions/Settings didn't match) and was fixed by extracting AppShell. Any new protected page just renders its content; AppShell provides the chrome.

## Where new work goes

- A new top-level feature → new folder under `apps/web/src/features/<name>/` (see the `react-typescript` skill for the internal layout) plus a route added to `App.tsx`, wrapped in `AppShell`.
- Cross-feature UI primitives (buttons, inputs, dropdowns) → `apps/web/src/components/ui/` — check there first before writing a new primitive; these are hand-written shadcn-style components (see the `ui-ux` skill).
- Anything touching auth session state → go through `apps/web/src/lib/auth-client.ts`'s `useSession()`, don't call Better Auth's client directly from a feature component.

## Login/register navigation gotcha

`LoginPage`/`RegisterPage` use `window.location.assign("/")` after a successful sign-in, not React Router's `navigate("/")`. This was a real bug found by Playwright E2E: `navigate()` could race Better Auth's session store, so `ProtectedRoute` sometimes mounted before the session cache updated and bounced back to `/login`. A full page navigation sidesteps the race. Don't "clean this up" back to `navigate()` without re-testing the login flow under E2E — it was intermittent, not consistently reproducible by eye.

## Query client

`apps/web/src/lib/query-client.ts` sets up the single `QueryClient` instance, provided via `QueryClientProvider` in `main.tsx`. Don't create a second `QueryClient` anywhere — all TanStack Query hooks across features share this one cache.
