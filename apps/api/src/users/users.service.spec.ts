import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DrizzleDb } from "../db/drizzle.module";
import type { DashboardService } from "../dashboard/dashboard.service";
import { UsersService } from "./users.service";

/**
 * Chainable mock in the same style as `subscriptions.service.spec.ts` —
 * `update().set().where()` returns itself, and `.returning()` resolves the
 * final result.
 */
function chainable(result: unknown) {
  const obj: Record<string, unknown> = {
    set: (values: unknown) => {
      lastSetValues = values;
      return obj;
    },
    where: (condition: unknown) => {
      lastWhereCondition = condition;
      return obj;
    },
    returning: () => Promise.resolve(result),
  };
  return obj;
}

/** Chainable `select().from().where().limit()` mock, awaitable at any point (mirrors subscriptions.service.spec.ts). */
function chainableSelect(result: unknown) {
  const obj: Record<string, unknown> = {
    from: () => obj,
    where: () => obj,
    limit: () => obj,
    then: (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) =>
      Promise.resolve(result).then(resolve, reject),
  };
  return obj;
}

let lastSetValues: unknown;
let lastWhereCondition: unknown;

const USER_ID = "user-1";
const OTHER_USER_ID = "other-user";

function makeUserRow(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: USER_ID,
    name: "Ada",
    email: "ada@example.com",
    emailVerified: true,
    image: null,
    baseCurrency: "EUR",
    monthlyBudget: null,
    language: "en",
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

describe("UsersService", () => {
  let db: { update: ReturnType<typeof vi.fn>; select: ReturnType<typeof vi.fn> };
  let dashboardService: { getSummary: ReturnType<typeof vi.fn> };
  let service: UsersService;

  beforeEach(() => {
    lastSetValues = undefined;
    lastWhereCondition = undefined;
    db = { update: vi.fn(), select: vi.fn() };
    dashboardService = {
      getSummary: vi.fn().mockResolvedValue({
        totalMonthlySpend: 10,
        baseCurrency: "USD",
        activeSubscriptionCount: 1,
      }),
    };
    service = new UsersService(
      db as unknown as DrizzleDb,
      dashboardService as unknown as DashboardService,
    );
  });

  it("updates the base currency for the current user", async () => {
    const updated = makeUserRow({ baseCurrency: "GBP" });
    db.update.mockReturnValue(chainable([updated]));

    const result = await service.updateBaseCurrency(USER_ID, "GBP");

    expect(db.update).toHaveBeenCalledTimes(1);
    expect(result).toEqual(updated);
    expect(lastSetValues).toMatchObject({ baseCurrency: "GBP" });
  });

  it("scopes the update to the given userId in the WHERE clause, never an arbitrary id", async () => {
    db.update.mockReturnValue(chainable([makeUserRow({ baseCurrency: "USD" })]));

    await service.updateBaseCurrency(USER_ID, "USD");

    // The WHERE condition drizzle-orm's `eq()` builds is a SQL AST (with a
    // circular column -> table reference), so walk its query chunks for the
    // bound parameter value rather than JSON-serializing the whole object —
    // assert it's exactly the caller's own id, not some other/arbitrary id,
    // so this can never silently become a cross-tenant update.
    const chunks = (lastWhereCondition as { queryChunks?: unknown[] }).queryChunks ?? [];
    const paramValues = chunks
      .filter((chunk): chunk is { value: unknown } => typeof chunk === "object" && chunk !== null && "value" in chunk)
      .map((chunk) => chunk.value);

    expect(paramValues).toContain(USER_ID);
    expect(paramValues).not.toContain(OTHER_USER_ID);
  });

  it("returns undefined when the update affects no row (id no longer exists)", async () => {
    db.update.mockReturnValue(chainable([]));

    const result = await service.updateBaseCurrency(OTHER_USER_ID, "USD");

    expect(result).toBeUndefined();
  });

  describe("updateProfile", () => {
    it("updates only the provided field(s) — image alone leaves baseCurrency untouched", async () => {
      db.update.mockReturnValue(chainable([makeUserRow({ image: "data:image/png;base64,abc" })]));

      await service.updateProfile(USER_ID, { image: "data:image/png;base64,abc" });

      expect(lastSetValues).toMatchObject({ image: "data:image/png;base64,abc" });
      expect(lastSetValues).not.toHaveProperty("baseCurrency");
    });

    it("can clear the avatar by setting image to null", async () => {
      db.update.mockReturnValue(chainable([makeUserRow({ image: null })]));

      await service.updateProfile(USER_ID, { image: null });

      expect(lastSetValues).toMatchObject({ image: null });
    });

    it("updates both fields when both are provided", async () => {
      db.update.mockReturnValue(chainable([makeUserRow()]));

      await service.updateProfile(USER_ID, { baseCurrency: "JPY", image: "data:x" });

      expect(lastSetValues).toMatchObject({ baseCurrency: "JPY", image: "data:x" });
    });

    it("sets monthlyBudget as a string for the numeric column", async () => {
      db.update.mockReturnValue(chainable([makeUserRow({ monthlyBudget: "150.00" })]));

      await service.updateProfile(USER_ID, { monthlyBudget: 150 });

      expect(lastSetValues).toMatchObject({ monthlyBudget: "150" });
    });

    it("clears monthlyBudget by setting it to null", async () => {
      db.update.mockReturnValue(chainable([makeUserRow({ monthlyBudget: null })]));

      await service.updateProfile(USER_ID, { monthlyBudget: null });

      expect(lastSetValues).toMatchObject({ monthlyBudget: null });
    });

    it("updates the language for the current user", async () => {
      db.update.mockReturnValue(chainable([makeUserRow({ language: "ru" })]));

      await service.updateProfile(USER_ID, { language: "ru" });

      expect(lastSetValues).toMatchObject({ language: "ru" });
    });
  });

  describe("getProfile", () => {
    it("returns undefined when the user no longer exists", async () => {
      db.select.mockReturnValue(chainableSelect([]));

      const result = await service.getProfile(OTHER_USER_ID);

      expect(result).toBeUndefined();
      expect(dashboardService.getSummary).not.toHaveBeenCalled();
    });

    it("estimates total spend as monthly total x months since joining, minimum 1 month for a same-month signup", async () => {
      const now = new Date();
      db.select.mockReturnValue(chainableSelect([makeUserRow({ createdAt: now })]));
      dashboardService.getSummary.mockResolvedValue({
        totalMonthlySpend: 25,
        baseCurrency: "USD",
        activeSubscriptionCount: 2,
      });

      const result = await service.getProfile(USER_ID);

      expect(result).toMatchObject({
        estimatedTotalSpent: 25,
        activeSubscriptionCount: 2,
      });
    });

    it("multiplies by the number of full months elapsed for an older account", async () => {
      const now = new Date();
      const createdAt = new Date(now.getFullYear(), now.getMonth() - 5, now.getDate());
      db.select.mockReturnValue(chainableSelect([makeUserRow({ createdAt })]));
      dashboardService.getSummary.mockResolvedValue({
        totalMonthlySpend: 10,
        baseCurrency: "USD",
        activeSubscriptionCount: 1,
      });

      const result = await service.getProfile(USER_ID);

      // 5 full months back + the current (6th) month = 6 months elapsed.
      expect(result?.estimatedTotalSpent).toBe(60);
    });

    it("includes name, email, image and createdAt straight from the user row", async () => {
      const createdAt = new Date("2026-01-15T00:00:00.000Z");
      db.select.mockReturnValue(
        chainableSelect([
          makeUserRow({ name: "Grace", email: "grace@example.com", image: "data:x", createdAt }),
        ]),
      );

      const result = await service.getProfile(USER_ID);

      expect(result).toMatchObject({
        name: "Grace",
        email: "grace@example.com",
        image: "data:x",
        createdAt: createdAt.toISOString(),
      });
    });

    it("returns monthlyBudget as null when unset", async () => {
      db.select.mockReturnValue(chainableSelect([makeUserRow({ monthlyBudget: null })]));

      const result = await service.getProfile(USER_ID);

      expect(result?.monthlyBudget).toBeNull();
    });

    it("converts the stored numeric monthlyBudget string to a number", async () => {
      db.select.mockReturnValue(chainableSelect([makeUserRow({ monthlyBudget: "200.00" })]));

      const result = await service.getProfile(USER_ID);

      expect(result?.monthlyBudget).toBe(200);
    });

    it("defaults language to en when the user row has never had it changed", async () => {
      db.select.mockReturnValue(chainableSelect([makeUserRow({ language: "en" })]));

      const result = await service.getProfile(USER_ID);

      expect(result?.language).toBe("en");
    });

    it("reads back a non-default language straight from the user row", async () => {
      db.select.mockReturnValue(chainableSelect([makeUserRow({ language: "uk" })]));

      const result = await service.getProfile(USER_ID);

      expect(result?.language).toBe("uk");
    });
  });
});
