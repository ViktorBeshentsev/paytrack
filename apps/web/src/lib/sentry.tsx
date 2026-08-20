import type { ReactNode } from "react";
import * as Sentry from "@sentry/react";

function isSentryConfigured(): boolean {
  return Boolean(import.meta.env.VITE_SENTRY_DSN);
}

/**
 * Initializes Sentry error tracking, but only when `VITE_SENTRY_DSN` is set
 * (build-time env var, see `vite-env.d.ts`). Local dev, CI, and any build
 * without the DSN configured must remain a true no-op — no console output,
 * no behavior change.
 */
export function initSentry(): void {
  if (!isSentryConfigured()) {
    return;
  }

  Sentry.init({
    dsn: import.meta.env.VITE_SENTRY_DSN,
    sendDefaultPii: false,
  });
}

function ErrorFallback() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-2 p-6 text-center">
      <h1 className="text-xl font-semibold">Something went wrong</h1>
      <p className="text-muted-foreground text-sm">
        Please refresh the page. If the problem persists, try again later.
      </p>
    </div>
  );
}

/**
 * Wraps `children` in Sentry's error boundary only when Sentry is actually
 * configured — when `VITE_SENTRY_DSN` is unset, renders `children` directly
 * so render-error behavior is unchanged from before Sentry was added.
 */
export function SentryBoundary({ children }: { children: ReactNode }) {
  if (!isSentryConfigured()) {
    return <>{children}</>;
  }

  return <Sentry.ErrorBoundary fallback={<ErrorFallback />}>{children}</Sentry.ErrorBoundary>;
}
