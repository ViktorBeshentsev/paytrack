/**
 * Covers the trial-specific cross-field refinement added to
 * `createSubscriptionSchema`/`updateSubscriptionSchema` in
 * `packages/shared-schemas/src/subscriptions.ts`: while `status === "trial"`,
 * `nextRenewalDate` must not be before `trialEndDate` (the first real charge
 * after a trial converts can't predate the trial actually ending).
 */
import { createSubscriptionSchema, updateSubscriptionSchema } from "@paytrack/shared-schemas";
import { describe, expect, it } from "vitest";

function baseInput(overrides: Record<string, unknown> = {}) {
  return {
    name: "Netflix",
    price: 15.99,
    currency: "USD",
    billingCycle: "monthly",
    category: "entertainment",
    status: "trial",
    trialEndDate: "2026-09-15",
    nextRenewalDate: "2026-09-15",
    ...overrides,
  };
}

describe("createSubscriptionSchema — trial nextRenewalDate/trialEndDate refinement", () => {
  it("accepts a trial subscription whose nextRenewalDate equals trialEndDate", () => {
    const result = createSubscriptionSchema.safeParse(baseInput());

    expect(result.success).toBe(true);
  });

  it("accepts a trial subscription whose nextRenewalDate is after trialEndDate", () => {
    const result = createSubscriptionSchema.safeParse(
      baseInput({ trialEndDate: "2026-09-15", nextRenewalDate: "2026-10-01" }),
    );

    expect(result.success).toBe(true);
  });

  it("rejects a trial subscription whose nextRenewalDate is before trialEndDate", () => {
    const result = createSubscriptionSchema.safeParse(
      baseInput({ trialEndDate: "2026-09-15", nextRenewalDate: "2026-09-01" }),
    );

    expect(result.success).toBe(false);
    if (!result.success) {
      const issue = result.error.issues.find((i) => i.path.join(".") === "nextRenewalDate");
      expect(issue?.message).toMatch(/nextRenewalDate must not be before trialEndDate/);
    }
  });

  it("does not apply the check to a non-trial subscription", () => {
    const result = createSubscriptionSchema.safeParse({
      name: "Netflix",
      price: 15.99,
      currency: "USD",
      billingCycle: "monthly",
      category: "entertainment",
      status: "active",
      nextRenewalDate: "2026-01-01",
    });

    expect(result.success).toBe(true);
  });
});

describe("updateSubscriptionSchema — trial nextRenewalDate/trialEndDate refinement", () => {
  it("rejects when both status and the two dates are supplied together and nextRenewalDate precedes trialEndDate", () => {
    const result = updateSubscriptionSchema.safeParse({
      status: "trial",
      trialEndDate: "2026-09-15",
      nextRenewalDate: "2026-09-01",
    });

    expect(result.success).toBe(false);
  });

  it("does not enforce the check on a partial payload that omits status", () => {
    // Consistent with the existing partial-update refinements in this
    // schema: without `status` present in the payload, the schema alone
    // can't tell whether the persisted row is actually "trial" — that
    // merge-and-recheck happens in SubscriptionsService.update() instead.
    const result = updateSubscriptionSchema.safeParse({
      trialEndDate: "2026-09-15",
      nextRenewalDate: "2026-09-01",
    });

    expect(result.success).toBe(true);
  });
});

describe("createSubscriptionSchema — nextRenewalDate required/forbidden by status", () => {
  it("requires nextRenewalDate when status is 'active'", () => {
    const result = createSubscriptionSchema.safeParse({
      name: "Netflix",
      price: 15.99,
      currency: "USD",
      billingCycle: "monthly",
      category: "entertainment",
      status: "active",
      nextRenewalDate: null,
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      const issue = result.error.issues.find((i) => i.path.join(".") === "nextRenewalDate");
      expect(issue?.message).toMatch(/nextRenewalDate is required/);
    }
  });

  it("rejects nextRenewalDate being set when status is 'paused'", () => {
    const result = createSubscriptionSchema.safeParse({
      name: "Netflix",
      price: 15.99,
      currency: "USD",
      billingCycle: "monthly",
      category: "entertainment",
      status: "paused",
      nextRenewalDate: "2026-09-01",
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      const issue = result.error.issues.find((i) => i.path.join(".") === "nextRenewalDate");
      expect(issue?.message).toMatch(/nextRenewalDate must not be set/);
    }
  });

  it("accepts a paused subscription with nextRenewalDate explicitly null", () => {
    const result = createSubscriptionSchema.safeParse({
      name: "Netflix",
      price: 15.99,
      currency: "USD",
      billingCycle: "monthly",
      category: "entertainment",
      status: "paused",
      nextRenewalDate: null,
    });

    expect(result.success).toBe(true);
  });
});

describe("updateSubscriptionSchema — status default must not leak from the shared base shape", () => {
  it("leaves status undefined on a partial update payload that omits it entirely", () => {
    // Regression test for a real bug: `subscriptionStatusSchema.default("active")`
    // previously lived directly on the shared base shape used by both
    // `createSubscriptionSchema` and (via `.partial()`) `updateSubscriptionSchema`.
    // Zod's `.partial()` wraps a field in `.optional()` but does NOT suppress an
    // inner `.default()`, so a `PATCH /api/subscriptions/:id` payload that simply
    // omitted `status` (e.g. renaming a subscription) would silently get
    // `status: "active"` injected by Zod — clobbering a trial/paused/cancelled
    // subscription. The fix moved `.default("active")` to only apply via
    // `.extend()` on `createSubscriptionSchema`. This test pins `status` to stay
    // `undefined` (not "active") when omitted from an update payload.
    const result = updateSubscriptionSchema.safeParse({ name: "Renamed" });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.status).toBeUndefined();
    }
  });

  it("still defaults status to 'active' on create when omitted", () => {
    // Confirms the fix didn't also break the original create-time default —
    // omitting `status` on a full create payload should still mean "active".
    const result = createSubscriptionSchema.safeParse({
      name: "Netflix",
      price: 15.99,
      currency: "USD",
      billingCycle: "monthly",
      category: "entertainment",
      nextRenewalDate: "2026-01-01",
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.status).toBe("active");
    }
  });
});
