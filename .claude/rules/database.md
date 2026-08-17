# Database Rules

- Database is PostgreSQL. ORM is Drizzle.
- Every schema change requires a migration (`pnpm db:generate` then `pnpm db:migrate` — see the `postgres-drizzle` skill for the host-vs-Docker script split).
- Never modify production schema manually.
- Use foreign keys and database constraints for data integrity (every user-owned table has a `userId` FK with cascade delete).
- Add indexes based on actual query patterns (e.g. any column used in a `WHERE`/`ORDER BY`).
- Avoid storing derived data unless there is a documented performance reason.
- Use transactions for operations that must be atomic across multiple statements.
- Monetary values use fixed-precision `numeric` columns (e.g. `numeric(12,2)`) — never floating point, never a plain JS number for a stored amount.
- Currency must always be stored explicitly alongside an amount, never implied.
- Timestamps are stored in UTC. Date-only columns use Drizzle's `{ mode: "string" }`, not `{ mode: "date" }` (see the `postgres-drizzle` skill for why — it breaks OpenAPI generation).
