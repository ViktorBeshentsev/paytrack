# Testing Rules

- All new code with actual logic (a function, endpoint, hook, or component that branches, computes, or has more than one possible outcome) must be covered by a test before the change is considered done — a change isn't complete just because it works, it needs a test proving it. Pure pass-through/presentational code with no logic (e.g. a type re-export, a JSX wrapper with no conditional rendering) doesn't need a dedicated test.
- Every new business rule must have tests.
- Every bug fix must include a regression test.
- Test behavior rather than implementation details.
- Business logic requires unit tests (Vitest, mocked Drizzle — see the `testing` skill for the established pattern).
- **Gap, not yet built**: API endpoints don't currently have a real-database integration test tier — only mocked-Drizzle unit tests and Playwright E2E through the UI. Treat "API endpoints require integration tests" as a target for new work in this area, not a claim about existing coverage.
- Critical user flows require Playwright E2E tests (`apps/web/e2e/`).
- Subscription calculations require edge-case tests (month-end rollover, leap years, each billing cycle — see `renewal-date.util.spec.ts`).
- Test timezone-sensitive behavior explicitly.
- Test currency-related behavior explicitly (same-currency passthrough, cross-currency conversion, missing rate).
- Test authorization for every user-owned resource — a cross-tenant test (second user can't see/edit/delete the first user's data) is required, not optional, for any user-scoped endpoint.
- Do not reduce existing test coverage to make a feature pass.
