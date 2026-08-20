import { describe, expect, it } from "vitest";
import i18n from "@/lib/i18n";
import { formatSubscriptionStatus, subscriptionStatusBadgeVariant } from "./format-status";

// A fixed English `t` for the `subscriptions` namespace — the global i18next
// instance is already initialized (via `@/lib/i18n`, imported globally by
// `src/test/setup.ts`) with `en` as `fallbackLng`, so this doesn't depend on
// whatever locale is currently active.
const t = i18n.getFixedT("en", "subscriptions");

describe("formatSubscriptionStatus", () => {
  it("capitalizes a non-trial status", () => {
    expect(formatSubscriptionStatus({ status: "active", trialEndDate: null }, t)).toBe("Active");
    expect(formatSubscriptionStatus({ status: "paused", trialEndDate: null }, t)).toBe("Paused");
    expect(formatSubscriptionStatus({ status: "cancelled", trialEndDate: null }, t)).toBe(
      "Cancelled",
    );
  });

  it("appends the trial end date when trialing", () => {
    expect(formatSubscriptionStatus({ status: "trial", trialEndDate: "2026-09-10" }, t)).toBe(
      "Trial · ends Sep 10",
    );
  });

  it("falls back to a bare 'Trial' label when no trial end date is set", () => {
    expect(formatSubscriptionStatus({ status: "trial", trialEndDate: null }, t)).toBe("Trial");
  });
});

describe("subscriptionStatusBadgeVariant", () => {
  it("maps active and trial to the success variant", () => {
    expect(subscriptionStatusBadgeVariant("active")).toBe("success");
    expect(subscriptionStatusBadgeVariant("trial")).toBe("success");
  });

  it("maps paused and cancelled to a neutral outline variant", () => {
    expect(subscriptionStatusBadgeVariant("paused")).toBe("outline");
    expect(subscriptionStatusBadgeVariant("cancelled")).toBe("outline");
  });
});
