import { describe, expect, it } from "vitest";
import { formatSubscriptionStatus, subscriptionStatusBadgeVariant } from "./format-status";

describe("formatSubscriptionStatus", () => {
  it("capitalizes a non-trial status", () => {
    expect(formatSubscriptionStatus({ status: "active", trialEndDate: null })).toBe("Active");
    expect(formatSubscriptionStatus({ status: "paused", trialEndDate: null })).toBe("Paused");
    expect(formatSubscriptionStatus({ status: "cancelled", trialEndDate: null })).toBe("Cancelled");
  });

  it("appends the trial end date when trialing", () => {
    expect(formatSubscriptionStatus({ status: "trial", trialEndDate: "2026-09-10" })).toBe(
      "Trial · ends Sep 10",
    );
  });

  it("falls back to a bare 'Trial' label when no trial end date is set", () => {
    expect(formatSubscriptionStatus({ status: "trial", trialEndDate: null })).toBe("Trial");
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
