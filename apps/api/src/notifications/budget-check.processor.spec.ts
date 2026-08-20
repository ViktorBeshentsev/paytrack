import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DrizzleDb } from "../db/drizzle.module";
import type { DashboardService, DashboardSummary } from "../dashboard/dashboard.service";
import { BudgetCheckProcessor } from "./budget-check.processor";

/**
 * Chainable mock in the same style as `reminder-generation.processor.spec.ts`:
 * `select`/`insert` are driven by an explicit queue of results (`enqueue`)
 * so a single test can script multiple sequential DB calls (fetch users
 * with a budget, then a dedupe check per user) with different return values.
 */
function makeDb() {
  const selectResults: unknown[] = [];
  const insertCalls: unknown[] = [];

  function chainable(result: unknown) {
    const obj: Record<string, unknown> = {
      from: () => obj,
      where: () => obj,
      limit: () => obj,
      values: (values: unknown) => {
        insertCalls.push(values);
        return obj;
      },
      then: (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) =>
        Promise.resolve(result).then(resolve, reject),
    };
    return obj;
  }

  const db = {
    select: vi.fn(() => chainable(selectResults.shift())),
    insert: vi.fn(() => chainable(undefined)),
  };

  return {
    db,
    insertCalls,
    /** Queue up the result of the next `db.select(...)` call. */
    queueSelect(result: unknown) {
      selectResults.push(result);
    },
  };
}

const USER_ID = "user-1";

function makeSummary(overrides: Partial<DashboardSummary> = {}): DashboardSummary {
  return {
    totalMonthlySpend: 50,
    baseCurrency: "USD",
    activeSubscriptionCount: 2,
    ...overrides,
  };
}

describe("BudgetCheckProcessor", () => {
  let queue: { upsertJobScheduler: ReturnType<typeof vi.fn> };
  let dashboardService: { getSummary: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    queue = { upsertJobScheduler: vi.fn() };
    dashboardService = { getSummary: vi.fn() };
  });

  it("does not check spend or notify when no user has a budget set", async () => {
    const { db, queueSelect, insertCalls } = makeDb();
    queueSelect([]); // users with monthlyBudget set

    const processor = new BudgetCheckProcessor(
      queue as unknown as never,
      db as unknown as DrizzleDb,
      dashboardService as unknown as DashboardService,
    );
    await processor.triggerNow();

    expect(dashboardService.getSummary).not.toHaveBeenCalled();
    expect(insertCalls).toHaveLength(0);
  });

  it("does not notify when spend is below the budget", async () => {
    const { db, queueSelect, insertCalls } = makeDb();
    queueSelect([{ id: USER_ID, monthlyBudget: "100.00" }]);
    dashboardService.getSummary.mockResolvedValue(makeSummary({ totalMonthlySpend: 50 }));

    const processor = new BudgetCheckProcessor(
      queue as unknown as never,
      db as unknown as DrizzleDb,
      dashboardService as unknown as DashboardService,
    );
    await processor.triggerNow();

    expect(insertCalls).toHaveLength(0);
  });

  it("creates a budget_exceeded notification when spend reaches or exceeds the budget", async () => {
    const { db, queueSelect, insertCalls } = makeDb();
    queueSelect([{ id: USER_ID, monthlyBudget: "100.00" }]); // users with a budget
    queueSelect([]); // dedupe check: no existing notification today
    dashboardService.getSummary.mockResolvedValue(
      makeSummary({ totalMonthlySpend: 120, baseCurrency: "USD" }),
    );

    const processor = new BudgetCheckProcessor(
      queue as unknown as never,
      db as unknown as DrizzleDb,
      dashboardService as unknown as DashboardService,
    );
    await processor.triggerNow();

    expect(insertCalls).toHaveLength(1);
    expect(insertCalls[0]).toMatchObject({
      userId: USER_ID,
      subscriptionId: null,
      type: "budget_exceeded",
    });
    expect((insertCalls[0] as { message: string }).message).toContain("120.00 USD");
    expect((insertCalls[0] as { message: string }).message).toContain("100.00 USD");
    // metadata (spend/budget/currency, captured at creation time) is what
    // the frontend renders a translated sentence from — see NotificationsList.tsx.
    expect((insertCalls[0] as { metadata: unknown }).metadata).toMatchObject({
      spend: 120,
      budget: 100,
      currency: "USD",
    });
  });

  it("notifies when spend exactly equals the budget (>= boundary)", async () => {
    const { db, queueSelect, insertCalls } = makeDb();
    queueSelect([{ id: USER_ID, monthlyBudget: "100.00" }]);
    queueSelect([]);
    dashboardService.getSummary.mockResolvedValue(makeSummary({ totalMonthlySpend: 100 }));

    const processor = new BudgetCheckProcessor(
      queue as unknown as never,
      db as unknown as DrizzleDb,
      dashboardService as unknown as DashboardService,
    );
    await processor.triggerNow();

    expect(insertCalls).toHaveLength(1);
  });

  it("does not insert a duplicate notification when one already exists for today", async () => {
    const { db, queueSelect, insertCalls } = makeDb();
    queueSelect([{ id: USER_ID, monthlyBudget: "100.00" }]);
    queueSelect([{ id: "existing-notif" }]); // dedupe check finds an existing row
    dashboardService.getSummary.mockResolvedValue(makeSummary({ totalMonthlySpend: 150 }));

    const processor = new BudgetCheckProcessor(
      queue as unknown as never,
      db as unknown as DrizzleDb,
      dashboardService as unknown as DashboardService,
    );
    await processor.triggerNow();

    expect(insertCalls).toHaveLength(0);
  });
});
