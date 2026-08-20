import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as Sentry from "@sentry/react";
import { initSentry, SentryBoundary } from "./sentry";

vi.mock("@sentry/react", () => ({
  init: vi.fn(),
  ErrorBoundary: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="sentry-boundary">{children}</div>
  ),
}));

describe("initSentry", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
  });

  it("does not initialize Sentry when VITE_SENTRY_DSN is unset", () => {
    vi.stubEnv("VITE_SENTRY_DSN", "");

    initSentry();

    expect(Sentry.init).not.toHaveBeenCalled();
  });

  it("initializes Sentry with the configured DSN when set", () => {
    vi.stubEnv("VITE_SENTRY_DSN", "https://example@o0.ingest.sentry.io/1");

    initSentry();

    expect(Sentry.init).toHaveBeenCalledWith(
      expect.objectContaining({ dsn: "https://example@o0.ingest.sentry.io/1" }),
    );
  });
});

describe("SentryBoundary", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("renders children unwrapped when Sentry is not configured", () => {
    vi.stubEnv("VITE_SENTRY_DSN", "");

    render(
      <SentryBoundary>
        <p>content</p>
      </SentryBoundary>,
    );

    expect(screen.getByText("content")).toBeInTheDocument();
    expect(screen.queryByTestId("sentry-boundary")).not.toBeInTheDocument();
  });

  it("wraps children in Sentry's error boundary when configured", () => {
    vi.stubEnv("VITE_SENTRY_DSN", "https://example@o0.ingest.sentry.io/1");

    render(
      <SentryBoundary>
        <p>content</p>
      </SentryBoundary>,
    );

    expect(screen.getByTestId("sentry-boundary")).toBeInTheDocument();
    expect(screen.getByText("content")).toBeInTheDocument();
  });
});
