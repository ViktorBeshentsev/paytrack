import { and, eq, inArray } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DrizzleDb } from "../db/drizzle.module";
import { subscriptions } from "../db/schema";
import type { FxRatesService } from "../fx-rates/fx-rates.service";
import { DashboardService } from "./dashboard.service";

/**
 * Builds a chainable mock that mimics Drizzle's query builder: every method
 * returns itself so `.from().where()` etc. can be called in any order, and
 * the object is awaitable at any point, resolving to `result` — the same
 * pattern used in `subscriptions.service.spec.ts`. `where` calls are also
 * recorded into `whereCalls`, when supplied, so a test can assert on the
 * actual predicate passed to a given `db.select()` call rather than only on
 * the mocked-through result.
 */
function chainable(result: unknown, whereCalls?: unknown[]) {
  const obj: Record<string, unknown> = {
    from: () => obj,
    where: (arg: unknown) => {
      whereCalls?.push(arg);
      return obj;
    },
    limit: () => obj,
    orderBy: () => obj,
    then: (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) =>
      Promise.resolve(result).then(resolve, reject),
  };
  return obj;
}

const USER_ID = "user-1";

function makeSubscription(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: "sub-1",
    userId: USER_ID,
    name: "Netflix",
    price: "15.99",
    currency: "USD",
    billingCycle: "monthly",
    customIntervalDays: null,
    category: "entertainment",
    nextRenewalDate: "2026-09-01",
    status: "active",
    trialEndDate: null,
    notes: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

describe("DashboardService", () => {
  let db: { select: ReturnType<typeof vi.fn> };
  let fxRatesService: { convert: ReturnType<typeof vi.fn> };
  let service: DashboardService;

  beforeEach(() => {
    db = { select: vi.fn() };
    // Identity conversion by default; individual tests override for
    // cross-currency cases.
    fxRatesService = { convert: vi.fn(async (amount: number) => amount) };
    service = new DashboardService(
      db as unknown as DrizzleDb,
      fxRatesService as unknown as FxRatesService,
    );
  });

  /**
   * `getBaseCurrency` and `getActiveSubscriptions` each issue one
   * `db.select()` call. Queue up the base-currency row first, then the
   * subscriptions rows, matching call order in the service.
   */
  function mockUserAndSubscriptions(baseCurrency: string, subs: unknown[], whereCalls?: unknown[]) {
    db.select
      .mockReturnValueOnce(chainable([{ baseCurrency }]))
      .mockReturnValueOnce(chainable(subs, whereCalls));
  }

  describe("getSummary", () => {
    it("sums monthly-equivalent spend for active subscriptions only", async () => {
      mockUserAndSubscriptions("USD", [
        makeSubscription({ price: "10.00", billingCycle: "monthly" }),
        makeSubscription({ id: "sub-2", price: "12.00", billingCycle: "monthly" }),
      ]);

      const result = await service.getSummary(USER_ID);

      expect(result.totalMonthlySpend).toBeCloseTo(22, 5);
      expect(result.activeSubscriptionCount).toBe(2);
      expect(result.baseCurrency).toBe("USD");
    });

    it("normalizes non-monthly billing cycles to a monthly equivalent", async () => {
      mockUserAndSubscriptions("USD", [
        makeSubscription({ id: "weekly", price: "10.00", billingCycle: "weekly" }),
        makeSubscription({ id: "quarterly", price: "30.00", billingCycle: "quarterly" }),
        makeSubscription({ id: "yearly", price: "120.00", billingCycle: "yearly" }),
        makeSubscription({
          id: "custom",
          price: "60.00",
          billingCycle: "custom",
          customIntervalDays: 15,
        }),
      ]);

      const result = await service.getSummary(USER_ID);

      // weekly: 10 * 4.345 = 43.45
      // quarterly: 30 / 3 = 10
      // yearly: 120 / 12 = 10
      // custom (15-day): 60 * (30/15) = 120
      expect(result.totalMonthlySpend).toBeCloseTo(43.45 + 10 + 10 + 120, 5);
    });

    it("converts each subscription's price into the user's base currency", async () => {
      mockUserAndSubscriptions("EUR", [makeSubscription({ price: "10.00", currency: "USD" })]);
      fxRatesService.convert.mockResolvedValue(9.5); // 10 USD -> 9.50 EUR

      const result = await service.getSummary(USER_ID);

      expect(fxRatesService.convert).toHaveBeenCalledWith(10, "USD", "EUR");
      expect(result.totalMonthlySpend).toBeCloseTo(9.5, 5);
    });

    it("regression: one subscription's currency having no FX rate doesn't take down the whole summary", async () => {
      // UAH has no rate from the FX provider (see FxRatesService's class
      // doc) — confirmed live as a real 503 across every dashboard endpoint
      // from just one such subscription, since Promise.all(...) rejected as
      // soon as this one conversion failed. That subscription's amount
      // should be excluded (treated as 0) rather than failing the request.
      mockUserAndSubscriptions("USD", [
        makeSubscription({ id: "convertible", price: "10.00", currency: "EUR" }),
        makeSubscription({ id: "unconvertible", price: "5.00", currency: "UAH" }),
      ]);
      fxRatesService.convert.mockImplementation(async (amount: number, from: string) => {
        if (from === "UAH") {
          throw new Error("No FX rate available for UAH relative to EUR");
        }
        return amount;
      });

      const result = await service.getSummary(USER_ID);

      expect(result.totalMonthlySpend).toBeCloseTo(10, 5);
      expect(result.activeSubscriptionCount).toBe(2);
    });

    it("ignores cancelled/paused subscriptions (they're excluded by the query filter)", async () => {
      // getActiveSubscriptions filters status='active' in the WHERE clause,
      // so the mocked rows here simulate that filter having already run.
      mockUserAndSubscriptions("USD", [makeSubscription({ price: "10.00" })]);

      const result = await service.getSummary(USER_ID);

      expect(result.activeSubscriptionCount).toBe(1);
      expect(result.totalMonthlySpend).toBeCloseTo(10, 5);
    });

    it("regression: excludes 'trial' subscriptions from both count and spend, same as cancelled/paused", async () => {
      // getActiveSubscriptions filters status='active' in the WHERE clause,
      // so a user with only a trial subscription has no rows returned here —
      // this pins down that a "trial" status is excluded by construction
      // (same code path as cancelled/paused), not merely by coincidence.
      mockUserAndSubscriptions("USD", []);

      const result = await service.getSummary(USER_ID);

      expect(result.activeSubscriptionCount).toBe(0);
      expect(result.totalMonthlySpend).toBe(0);
    });

    it("regression: the subscriptions query itself filters on status='active' (proves trial/paused/cancelled are excluded by the predicate, not just by coincidental test data)", async () => {
      const whereCalls: unknown[] = [];
      mockUserAndSubscriptions("USD", [], whereCalls);

      await service.getSummary(USER_ID);

      expect(whereCalls[0]).toEqual(
        and(eq(subscriptions.userId, USER_ID), eq(subscriptions.status, "active")),
      );
    });
  });

  describe("getSpendByCategory", () => {
    it("groups monthly-equivalent spend by category, projected over the requested months", async () => {
      mockUserAndSubscriptions("USD", [
        makeSubscription({ id: "s1", category: "entertainment", price: "10.00" }),
        makeSubscription({ id: "s2", category: "entertainment", price: "5.00" }),
        makeSubscription({ id: "s3", category: "productivity", price: "20.00" }),
      ]);

      const result = await service.getSpendByCategory(USER_ID, 6);

      expect(result).toEqual(
        expect.arrayContaining([
          { category: "entertainment", totalSpend: 90 },
          { category: "productivity", totalSpend: 120 },
        ]),
      );
    });

    it("defaults to a 1-month projection equal to the flat monthly total when months=1", async () => {
      mockUserAndSubscriptions("USD", [
        makeSubscription({ id: "s1", category: "entertainment", price: "10.00" }),
      ]);

      const result = await service.getSpendByCategory(USER_ID, 1);

      expect(result).toEqual([{ category: "entertainment", totalSpend: 10 }]);
    });
  });

  describe("getSpendOverTime", () => {
    it("projects the current monthly total across the requested number of months", async () => {
      mockUserAndSubscriptions("USD", [makeSubscription({ price: "10.00" })]);

      const result = await service.getSpendOverTime(USER_ID, 3);

      expect(result).toHaveLength(3);
      for (const point of result) {
        expect(point.totalMonthlySpend).toBeCloseTo(10, 5);
        expect(point.month).toMatch(/^\d{4}-\d{2}$/);
      }
    });
  });

  describe("getUpcomingRenewals", () => {
    it("only returns active subscriptions renewing within the window, sorted ascending", async () => {
      const today = new Date();
      const soon = new Date(today);
      soon.setDate(soon.getDate() + 5);
      const later = new Date(today);
      later.setDate(later.getDate() + 20);
      const tooFar = new Date(today);
      tooFar.setDate(tooFar.getDate() + 40);

      const fmt = (d: Date) => d.toISOString().slice(0, 10);

      mockUserAndSubscriptions("USD", [
        makeSubscription({ id: "later", nextRenewalDate: fmt(later) }),
        makeSubscription({ id: "soon", nextRenewalDate: fmt(soon) }),
        makeSubscription({ id: "too-far", nextRenewalDate: fmt(tooFar) }),
      ]);

      const result = await service.getUpcomingRenewals(USER_ID, 30);

      expect(result.map((r) => r.id)).toEqual(["soon", "later"]);
    });

    it("regression: a subscription's currency having no FX rate doesn't drop it or fail the whole list", async () => {
      const soon = new Date();
      soon.setDate(soon.getDate() + 5);
      const fmt = (d: Date) => d.toISOString().slice(0, 10);

      mockUserAndSubscriptions("USD", [
        makeSubscription({ id: "unconvertible", currency: "UAH", nextRenewalDate: fmt(soon) }),
      ]);
      fxRatesService.convert.mockRejectedValue(new Error("No FX rate available for UAH"));

      const result = await service.getUpcomingRenewals(USER_ID, 30);

      expect(result).toHaveLength(1);
      expect(result[0]?.convertedPrice).toBeNull();
    });
  });

  describe("getDuplicateSubscriptions", () => {
    /**
     * Unlike `mockUserAndSubscriptions`, this method never calls
     * `getBaseCurrency`: the first `db.select()` returns the
     * active/trial candidate subscriptions, the second returns the
     * `known_services` catalog rows.
     */
    function mockCandidatesAndCatalog(subs: unknown[], catalog: unknown[]) {
      db.select.mockReturnValueOnce(chainable(subs)).mockReturnValueOnce(chainable(catalog));
    }

    it("groups two subscriptions that match the same known service", async () => {
      mockCandidatesAndCatalog(
        [
          makeSubscription({ id: "sub-1", name: "Netflix", category: "entertainment" }),
          makeSubscription({ id: "sub-2", name: "netflix", category: "entertainment" }),
        ],
        [{ id: "known-1", name: "Netflix", category: "entertainment", domain: null }],
      );

      const result = await service.getDuplicateSubscriptions(USER_ID);

      expect(result).toHaveLength(1);
      const [group] = result;
      expect(group?.knownServiceId).toBe("known-1");
      expect(group?.subscriptions.map((s) => s.id).sort()).toEqual(["sub-1", "sub-2"]);
    });

    it("does not group subscriptions that only share a category but differ in name/service", async () => {
      mockCandidatesAndCatalog(
        [
          makeSubscription({ id: "sub-1", name: "Netflix", category: "entertainment" }),
          makeSubscription({ id: "sub-2", name: "Disney+", category: "entertainment" }),
        ],
        [
          { id: "known-1", name: "Netflix", category: "entertainment", domain: null },
          { id: "known-2", name: "Disney+", category: "entertainment", domain: null },
        ],
      );

      const result = await service.getDuplicateSubscriptions(USER_ID);

      expect(result).toHaveLength(0);
    });

    it("falls back to normalized name+category grouping when there's no known-service match", async () => {
      mockCandidatesAndCatalog(
        [
          makeSubscription({ id: "sub-1", name: "  Acme Widgets ", category: "other" }),
          makeSubscription({ id: "sub-2", name: "acme widgets", category: "other" }),
        ],
        [],
      );

      const result = await service.getDuplicateSubscriptions(USER_ID);

      expect(result).toHaveLength(1);
      const [group] = result;
      expect(group?.knownServiceId).toBeNull();
      expect(group?.subscriptions.map((s) => s.id).sort()).toEqual(["sub-1", "sub-2"]);
    });

    it("does not return a group for a single unmatched subscription", async () => {
      mockCandidatesAndCatalog(
        [makeSubscription({ id: "sub-1", name: "Solo Service", category: "other" })],
        [],
      );

      const result = await service.getDuplicateSubscriptions(USER_ID);

      expect(result).toHaveLength(0);
    });

    it("returns no groups when the user has no candidate subscriptions", async () => {
      db.select.mockReturnValueOnce(chainable([]));

      const result = await service.getDuplicateSubscriptions(USER_ID);

      expect(result).toEqual([]);
    });

    it("scopes the candidate query to the current user (cross-tenant isolation), so another user's identical subscriptions never form a group here", async () => {
      const whereCalls: unknown[] = [];
      // Only this user's single "Netflix" subscription is resolved by the
      // (mocked) userId-scoped query — another user's matching "Netflix"
      // row is never part of this result set, so no duplicate group forms.
      db.select
        .mockReturnValueOnce(chainable([makeSubscription({ id: "sub-1", userId: USER_ID, name: "Netflix" })], whereCalls))
        .mockReturnValueOnce(chainable([{ id: "known-1", name: "Netflix", category: "entertainment", domain: null }]));

      const result = await service.getDuplicateSubscriptions(USER_ID);

      expect(whereCalls[0]).toEqual(
        and(eq(subscriptions.userId, USER_ID), inArray(subscriptions.status, ["active", "trial"])),
      );
      expect(result).toHaveLength(0);
    });
  });
});
