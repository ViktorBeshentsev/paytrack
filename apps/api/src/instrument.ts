import * as Sentry from "@sentry/nestjs";

/**
 * Sentry must be initialized before any other module is imported so it can
 * auto-instrument the rest of the app — this is why this file exists
 * separately and is imported as the very first line of `main.ts`, ahead of
 * `AppModule` (see Sentry's NestJS setup docs).
 *
 * Because this runs before Nest's `ConfigModule` has loaded the root `.env`
 * file, `SENTRY_DSN` here reflects only what's already in the real process
 * environment — true for Docker Compose/Render (both inject real env vars
 * before the process starts) and for a shell-exported var in host-based dev.
 * It intentionally does NOT read a `.env`-file-only value in host-based dev;
 * export the var in your shell if you need to exercise this locally without
 * Docker.
 *
 * Only actually initializing when a DSN is present keeps the no-DSN case
 * (the default for local dev/CI) a genuine no-op: no transport, no patched
 * modules, no startup/request overhead, no noisy logging.
 */
export function isSentryConfigured(dsn: string | undefined): boolean {
  return typeof dsn === "string" && dsn.trim().length > 0;
}

const dsn = process.env.SENTRY_DSN;

if (isSentryConfigured(dsn)) {
  Sentry.init({
    dsn,
    environment: process.env.NODE_ENV,
    tracesSampleRate: 1.0,
  });
}
