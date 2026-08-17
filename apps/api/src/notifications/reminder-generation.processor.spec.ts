import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DrizzleDb } from "../db/drizzle.module";
import { ReminderGenerationProcessor } from "./reminder-generation.processor";
import { formatIsoDate } from "./renewal-date.util";

/**
 * Chainable mock in the same style as `subscriptions.service.spec.ts`, with
 * one addition: `select`/`update`/`insert` are driven by an explicit queue
 * of results (`enqueue`) so a single test can script multiple sequential
 * DB calls (fetch active subs, then a dedupe check per subscription, etc.)
 * with different return values.
 */
function makeDb() {
  const selectResults: unknown[] = [];
  const updateCalls: unknown[] = [];
  const insertCalls: unknown[] = [];

  function chainable(result: unknown, onTerminal?: () => void) {
    const obj: Record<string, unknown> = {
      from: () => obj,
      where: () => obj,
      limit: () => obj,
      set: (values: unknown) => {
        onTerminal?.();
        updateCalls.push(values);
        return obj;
      },
      values: (values: unknown) => {
        onTerminal?.();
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
    update: vi.fn(() => chainable(undefined)),
    insert: vi.fn(() => chainable(undefined)),
  };

  return {
    db,
    updateCalls,
    insertCalls,
    /** Queue up the result of the next `db.select(...)` call. */
    queueSelect(result: unknown) {
      selectResults.push(result);
    },
  };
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
    nextRenewalDate: "2026-08-17",
    status: "active",
    notes: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

describe("ReminderGenerationProcessor", () => {
  let queue: { upsertJobScheduler: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    queue = { upsertJobScheduler: vi.fn() };
  });

  it("creates a renewal_today notification for a subscription renewing today", async () => {
    const { db, queueSelect, insertCalls } = makeDb();
    const sub = makeSubscription({ nextRenewalDate: formatIsoDate(new Date()) });
    queueSelect([sub]); // active subscriptions
    queueSelect([]); // dedupe check: no existing notification

    const processor = new ReminderGenerationProcessor(
      queue as unknown as never,
      db as unknown as DrizzleDb,
    );
    await processor.triggerNow();

    expect(insertCalls).toHaveLength(1);
    expect(insertCalls[0]).toMatchObject({ subscriptionId: "sub-1", type: "renewal_today" });
  });

  it("creates a renewal_upcoming notification at the 3-day threshold", async () => {
    const { db, queueSelect, insertCalls } = makeDb();
    const in3Days = new Date();
    in3Days.setUTCDate(in3Days.getUTCDate() + 3);
    const sub = makeSubscription({ nextRenewalDate: formatIsoDate(in3Days) });
    queueSelect([sub]);
    queueSelect([]);

    const processor = new ReminderGenerationProcessor(
      queue as unknown as never,
      db as unknown as DrizzleDb,
    );
    await processor.triggerNow();

    expect(insertCalls).toHaveLength(1);
    expect(insertCalls[0]).toMatchObject({ subscriptionId: "sub-1", type: "renewal_upcoming" });
  });

  it("does not notify for a subscription renewing outside the thresholds (e.g. 20 days out)", async () => {
    const { db, queueSelect, insertCalls } = makeDb();
    const in20Days = new Date();
    in20Days.setUTCDate(in20Days.getUTCDate() + 20);
    const sub = makeSubscription({ nextRenewalDate: formatIsoDate(in20Days) });
    queueSelect([sub]);

    const processor = new ReminderGenerationProcessor(
      queue as unknown as never,
      db as unknown as DrizzleDb,
    );
    await processor.triggerNow();

    expect(insertCalls).toHaveLength(0);
  });

  it("skips inserting a duplicate notification when one already exists for today", async () => {
    const { db, queueSelect, insertCalls } = makeDb();
    const sub = makeSubscription({ nextRenewalDate: formatIsoDate(new Date()) });
    queueSelect([sub]);
    queueSelect([{ id: "existing-notif" }]); // dedupe check finds an existing row

    const processor = new ReminderGenerationProcessor(
      queue as unknown as never,
      db as unknown as DrizzleDb,
    );
    await processor.triggerNow();

    expect(insertCalls).toHaveLength(0);
  });

  it("rolls a past-due monthly subscription's nextRenewalDate forward by 1 month", async () => {
    const { db, queueSelect, updateCalls, insertCalls } = makeDb();
    const yesterday = new Date();
    yesterday.setUTCDate(yesterday.getUTCDate() - 1);
    const sub = makeSubscription({
      nextRenewalDate: formatIsoDate(yesterday),
      billingCycle: "monthly",
    });
    queueSelect([sub]);
    // The rolled-forward date is ~1 month out, so it won't hit a threshold —
    // no dedupe-check select call follows.

    const processor = new ReminderGenerationProcessor(
      queue as unknown as never,
      db as unknown as DrizzleDb,
    );
    await processor.triggerNow();

    expect(updateCalls).toHaveLength(1);
    const expected = new Date(yesterday);
    expected.setUTCMonth(expected.getUTCMonth() + 1);
    expect(updateCalls[0]).toMatchObject({ nextRenewalDate: formatIsoDate(expected) });
    expect(insertCalls).toHaveLength(0);
  });

  it("rolls a past-due weekly subscription's nextRenewalDate forward by 7 days", async () => {
    const { db, queueSelect, updateCalls } = makeDb();
    const yesterday = new Date();
    yesterday.setUTCDate(yesterday.getUTCDate() - 1);
    const sub = makeSubscription({
      nextRenewalDate: formatIsoDate(yesterday),
      billingCycle: "weekly",
    });
    queueSelect([sub]);
    // 1 day past due + 7 days = 6 days out, not a threshold, so no dedupe select follows.

    const processor = new ReminderGenerationProcessor(
      queue as unknown as never,
      db as unknown as DrizzleDb,
    );
    await processor.triggerNow();

    expect(updateCalls).toHaveLength(1);
    const expected = new Date(yesterday);
    expected.setUTCDate(expected.getUTCDate() + 7);
    expect(updateCalls[0]).toMatchObject({ nextRenewalDate: formatIsoDate(expected) });
  });
});
