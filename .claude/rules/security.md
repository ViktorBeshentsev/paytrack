# Security Rules

- Never trust client-provided data.
- Validate all external input (Zod schema from `packages/shared-schemas`, via `nestjs-zod`).
- Verify authorization on every user-owned resource — scope every query by `@CurrentUser().id`.
- Prevent IDOR vulnerabilities: cross-tenant access to another user's resource returns 404, not 403 or 200.
- Never expose internal database fields unnecessarily.
- Never return secrets or credentials through API responses.
- Never hardcode secrets.
- Never commit `.env` files containing credentials — `.env` is gitignored; `.env.example` holds placeholders only.
- Use parameterized queries through the ORM (Drizzle's query builder) — never string-concatenated SQL.
- Do not disable security protections (auth guards, rate limiting, CORS scope) to make tests pass.
- Authentication and authorization are separate concerns and both must be implemented: Better Auth handles authentication (who is this?); the global `SessionAuthGuard` + per-query `@CurrentUser()` scoping handles authorization (what can they access?).
