import { updateUserSchema } from "@paytrack/shared-schemas";
import { describe, expect, it } from "vitest";

describe("updateUserSchema", () => {
  it("accepts a positive monthlyBudget", () => {
    const result = updateUserSchema.safeParse({ monthlyBudget: 100 });

    expect(result.success).toBe(true);
  });

  it("accepts monthlyBudget: null to unset the budget", () => {
    const result = updateUserSchema.safeParse({ monthlyBudget: null });

    expect(result.success).toBe(true);
  });

  it("rejects a zero or negative monthlyBudget", () => {
    expect(updateUserSchema.safeParse({ monthlyBudget: 0 }).success).toBe(false);
    expect(updateUserSchema.safeParse({ monthlyBudget: -10 }).success).toBe(false);
  });

  it("still requires at least one field to be provided", () => {
    const result = updateUserSchema.safeParse({});

    expect(result.success).toBe(false);
  });

  it("accepts monthlyBudget alone, without baseCurrency or image", () => {
    const result = updateUserSchema.safeParse({ monthlyBudget: 250 });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual({ monthlyBudget: 250 });
    }
  });
});
