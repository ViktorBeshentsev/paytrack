import { describe, expect, it } from "vitest";
import { isSentryConfigured } from "./instrument";

describe("isSentryConfigured", () => {
  it("is false when SENTRY_DSN is unset", () => {
    expect(isSentryConfigured(undefined)).toBe(false);
  });

  it("is false when SENTRY_DSN is an empty string", () => {
    expect(isSentryConfigured("")).toBe(false);
  });

  it("is false when SENTRY_DSN is only whitespace", () => {
    expect(isSentryConfigured("   ")).toBe(false);
  });

  it("is true when SENTRY_DSN is a real value", () => {
    expect(isSentryConfigured("https://examplePublicKey@o0.ingest.sentry.io/0")).toBe(true);
  });
});
