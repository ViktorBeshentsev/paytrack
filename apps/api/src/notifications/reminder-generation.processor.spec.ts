import { inArray } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DrizzleDb } from "../db/drizzle.module";
import { subscriptions } from "../db/schema";
import { ReminderGenerationProcessor } from "./reminder-generation.processor";
import { advanceByBillingCycle, formatIsoDate } from "./renewal-date.util";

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
  const whereCalls: unknown[] = [];

  function chainable(result: unknown, onTerminal?: () => void) {
    const obj: Record<string, unknown> = {
      from: () => obj,
      where: (arg: unknown) => {
        whereCalls.push(arg);
        return obj;
      },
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
    // Mirrors the real Drizzle transaction API closely enough for the
    // processor's usage: `tx` reuses the same `update`/`insert` mocks so
    // `updateCalls`/`insertCalls` capture writes made inside the callback
    // exactly like writes made directly on `db`.
    transaction: vi.fn(async (callback: (tx: unknown) => Promise<void>) => {
      await callback({ update: db.update, insert: db.insert });
    }),
  };

  return {
    db,
    updateCalls,
    insertCalls,
    whereCalls,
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
    trialEndDate: null,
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

  describe("trial subscriptions", () => {
    it("only queries active and trial subscriptions (paused/cancelled must never be included)", async () => {
      const { db, queueSelect, whereCalls } = makeDb();
      queueSelect([]); // no subscriptions returned, doesn't matter for this assertion

      const processor = new ReminderGenerationProcessor(
        queue as unknown as never,
        db as unknown as DrizzleDb,
      );
      await processor.triggerNow();

      // Regression guard: asserts the actual predicate passed to the main
      // subscriptions query, not just the mocked result — if the `inArray`
      // in the processor ever regressed to include "paused"/"cancelled",
      // this would catch it even though the rest of the mock ignores the
      // WHERE argument's effect on filtering.
      expect(whereCalls[0]).toEqual(inArray(subscriptions.status, ["active", "trial"]));
    });

    it("converts an expired trial to active and advances nextRenewalDate by exactly one billing cycle from trialEndDate", async () => {
      const { db, queueSelect, updateCalls, insertCalls } = makeDb();
      const yesterday = new Date();
      yesterday.setUTCDate(yesterday.getUTCDate() - 1);
      const trialEndDate = formatIsoDate(yesterday);
      const sub = makeSubscription({
        status: "trial",
        trialEndDate,
        billingCycle: "monthly",
      });
      queueSelect([sub]);
      // The freshly-computed nextRenewalDate (~1 month out) won't hit a
      // reminder threshold, so no dedupe-check select follows.

      const processor = new ReminderGenerationProcessor(
        queue as unknown as never,
        db as unknown as DrizzleDb,
      );
      await processor.triggerNow();

      const expectedNextRenewalDate = advanceByBillingCycle(trialEndDate, "monthly", null);
      expect(updateCalls).toHaveLength(1);
      expect(updateCalls[0]).toMatchObject({
        status: "active",
        nextRenewalDate: expectedNextRenewalDate,
      });
      // trialEndDate itself is the immutable historical record of when the
      // trial ended — the conversion write must never touch it.
      expect(updateCalls[0]).not.toHaveProperty("trialEndDate");
      expect(insertCalls).toHaveLength(0);
    });

    it("catch-up conversion (trialEndDate several cycles in the past) loops advanceByBillingCycle until the result is no longer in the past", async () => {
      // Regression test for the fix: the trial-conversion branch now shares
      // the same catch-up loop as the active-subscription rollover, so a
      // trialEndDate several cycles stale (e.g. the hourly job was down for
      // a while) converts straight to a future nextRenewalDate in one job
      // run, instead of landing on a still-past date that would need a
      // second tick (via the active branch) to finish catching up.
      const { db, queueSelect, updateCalls, insertCalls } = makeDb();
      const tenDaysAgo = new Date();
      tenDaysAgo.setUTCDate(tenDaysAgo.getUTCDate() - 10);
      const trialEndDate = formatIsoDate(tenDaysAgo);
      const sub = makeSubscription({
        status: "trial",
        trialEndDate,
        billingCycle: "weekly",
      });
      queueSelect([sub]);
      // A single 7-day advance from 10 days ago is still 3 days in the past,
      // so a second advance is required — the freshly-computed
      // nextRenewalDate (4 days out) won't hit a reminder threshold, so no
      // dedupe-check select follows.

      const processor = new ReminderGenerationProcessor(
        queue as unknown as never,
        db as unknown as DrizzleDb,
      );
      await processor.triggerNow();

      const oneAdvance = advanceByBillingCycle(trialEndDate, "weekly", null);
      const expectedNextRenewalDate = advanceByBillingCycle(oneAdvance, "weekly", null);
      const expectedDate = new Date(tenDaysAgo);
      expectedDate.setUTCDate(expectedDate.getUTCDate() + 14);
      expect(expectedNextRenewalDate).toBe(formatIsoDate(expectedDate));

      expect(updateCalls).toHaveLength(1);
      expect(updateCalls[0]).toMatchObject({
        status: "active",
        nextRenewalDate: expectedNextRenewalDate,
      });
      // The resulting nextRenewalDate must no longer be in the past —
      // confirming the catch-up loop ran until it caught up, not just once.
      const today = new Date();
      today.setUTCHours(0, 0, 0, 0);
      expect(new Date(`${expectedNextRenewalDate}T00:00:00Z`).getTime()).toBeGreaterThanOrEqual(
        today.getTime(),
      );
      expect(insertCalls).toHaveLength(0);
    });

    it("creates a trial_ending notification at the 3-day threshold", async () => {
      const { db, queueSelect, insertCalls } = makeDb();
      const in3Days = new Date();
      in3Days.setUTCDate(in3Days.getUTCDate() + 3);
      const sub = makeSubscription({ status: "trial", trialEndDate: formatIsoDate(in3Days) });
      queueSelect([sub]);
      queueSelect([]); // dedupe check: no existing notification

      const processor = new ReminderGenerationProcessor(
        queue as unknown as never,
        db as unknown as DrizzleDb,
      );
      await processor.triggerNow();

      expect(insertCalls).toHaveLength(1);
      expect(insertCalls[0]).toMatchObject({ subscriptionId: "sub-1", type: "trial_ending" });
    });

    it("creates a trial_ending notification for a trial ending today (0-day threshold)", async () => {
      const { db, queueSelect, insertCalls } = makeDb();
      const sub = makeSubscription({ status: "trial", trialEndDate: formatIsoDate(new Date()) });
      queueSelect([sub]);
      queueSelect([]);

      const processor = new ReminderGenerationProcessor(
        queue as unknown as never,
        db as unknown as DrizzleDb,
      );
      await processor.triggerNow();

      expect(insertCalls).toHaveLength(1);
      expect(insertCalls[0]).toMatchObject({ subscriptionId: "sub-1", type: "trial_ending" });
      expect((insertCalls[0] as { message: string }).message).toMatch(/ends today/);
      // metadata is what the frontend actually renders a translated
      // sentence from (see NotificationsList.tsx) — message is now only an
      // English fallback for pre-metadata rows.
      expect((insertCalls[0] as { metadata: unknown }).metadata).toMatchObject({ days: 0 });
    });

    it("skips inserting a duplicate trial_ending notification when one already exists for today", async () => {
      const { db, queueSelect, insertCalls } = makeDb();
      const tomorrow = new Date();
      tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
      const sub = makeSubscription({ status: "trial", trialEndDate: formatIsoDate(tomorrow) });
      queueSelect([sub]);
      queueSelect([{ id: "existing-notif" }]); // dedupe check finds an existing row

      const processor = new ReminderGenerationProcessor(
        queue as unknown as never,
        db as unknown as DrizzleDb,
      );
      await processor.triggerNow();

      expect(insertCalls).toHaveLength(0);
    });

    it("does not notify a trial ending outside the thresholds (e.g. 20 days out)", async () => {
      const { db, queueSelect, insertCalls } = makeDb();
      const in20Days = new Date();
      in20Days.setUTCDate(in20Days.getUTCDate() + 20);
      const sub = makeSubscription({ status: "trial", trialEndDate: formatIsoDate(in20Days) });
      queueSelect([sub]);

      const processor = new ReminderGenerationProcessor(
        queue as unknown as never,
        db as unknown as DrizzleDb,
      );
      await processor.triggerNow();

      expect(insertCalls).toHaveLength(0);
    });

    it("logs a warning and skips a trial subscription with no trialEndDate, without throwing", async () => {
      const { db, queueSelect, updateCalls, insertCalls } = makeDb();
      const sub = makeSubscription({ status: "trial", trialEndDate: null });
      queueSelect([sub]);

      const processor = new ReminderGenerationProcessor(
        queue as unknown as never,
        db as unknown as DrizzleDb,
      );
      await expect(processor.triggerNow()).resolves.not.toThrow();

      expect(updateCalls).toHaveLength(0);
      expect(insertCalls).toHaveLength(0);
    });
  });
});
