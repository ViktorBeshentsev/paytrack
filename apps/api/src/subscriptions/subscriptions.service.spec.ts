import { BadRequestException, ConflictException, NotFoundException } from "@nestjs/common";
import type { CreateSubscriptionInput, UpdateSubscriptionInput } from "@paytrack/shared-schemas";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DrizzleDb } from "../db/drizzle.module";
import { SubscriptionsService } from "./subscriptions.service";

/**
 * Builds a chainable mock that mimics Drizzle's query builder: every method
 * returns itself so `.from().where().orderBy()` etc. can be called in any
 * order/depth, and the object is awaitable (`.then`) at any point, resolving
 * to `result` — matching how Drizzle's QueryPromise works. When `capturedWhere`
 * is supplied, every `where(...)` condition is recorded into it so a test can
 * assert on exactly which columns/values the query was scoped by.
 */
function chainable(result: unknown, setCalls?: unknown[], capturedWhere?: unknown[]) {
  const obj: Record<string, unknown> = {
    from: () => obj,
    where: (condition: unknown) => {
      capturedWhere?.push(condition);
      return obj;
    },
    orderBy: () => obj,
    limit: () => obj,
    values: () => obj,
    set: (values: unknown) => {
      setCalls?.push(values);
      return obj;
    },
    returning: () => Promise.resolve(result),
    then: (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) =>
      Promise.resolve(result).then(resolve, reject),
  };
  return obj;
}

/**
 * Flattens a Drizzle `SQL`/`Column`/`Param` condition tree (as built by
 * `and(eq(...), ...)`) into a plain string of `col:<name>`/`val:<value>`
 * tokens — matches the equivalent helper in `payment-history.service.spec.ts`,
 * so a test can assert on which columns/values a captured `where(...)`
 * condition actually references without depending on Drizzle's internal
 * class shapes.
 */
function describeWhereCondition(node: unknown, seen = new Set<unknown>()): string {
  if (node === null || typeof node !== "object" || seen.has(node)) {
    return "";
  }
  seen.add(node);

  const record = node as Record<string, unknown>;
  if (typeof record.name === "string" && "table" in record) {
    return `col:${record.name}`;
  }
  if ("value" in record && !Array.isArray(record.value)) {
    return `val:${JSON.stringify(record.value)}`;
  }
  if (Array.isArray(node)) {
    return node.map((child) => describeWhereCondition(child, seen)).join("|");
  }
  return Object.values(record)
    .map((child) => describeWhereCondition(child, seen))
    .join("|");
}

/** "YYYY-MM-DD" for tomorrow, in UTC — a safely-future trialEndDate for tests. */
function tomorrowUtcIsoDate(): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/** "YYYY-MM-DD" for yesterday, in UTC — a past trialEndDate for tests. */
function yesterdayUtcIsoDate(): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

const OTHER_USER_ID = "other-user";
const USER_ID = "user-1";
const SUB_ID = "sub-1";

function makeRow(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: SUB_ID,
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

describe("SubscriptionsService", () => {
  let db: {
    select: ReturnType<typeof vi.fn>;
    insert: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
  };
  let service: SubscriptionsService;

  beforeEach(() => {
    db = {
      select: vi.fn(),
      insert: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    };
    service = new SubscriptionsService(db as unknown as DrizzleDb);
  });

  it("lists subscriptions scoped to the current user", async () => {
    const rows = [makeRow()];
    db.select.mockReturnValue(chainable(rows));

    const result = await service.findAll(USER_ID);

    expect(db.select).toHaveBeenCalledTimes(1);
    expect(result).toEqual(rows);
  });

  it("creates a subscription owned by the current user", async () => {
    const input: CreateSubscriptionInput = {
      name: "Spotify",
      price: 9.99,
      currency: "USD",
      billingCycle: "monthly",
      category: "entertainment",
      nextRenewalDate: "2026-09-15",
      status: "active",
    };
    const created = makeRow({ name: "Spotify", price: "9.99" });
    db.insert.mockReturnValue(chainable([created]));

    const result = await service.create(USER_ID, input);

    expect(db.insert).toHaveBeenCalledTimes(1);
    expect(result).toEqual(created);
  });

  it("returns a single subscription owned by the user", async () => {
    const row = makeRow();
    db.select.mockReturnValue(chainable([row]));

    const result = await service.findOne(USER_ID, SUB_ID);

    expect(result).toEqual(row);
  });

  it("throws NotFoundException when the subscription doesn't exist", async () => {
    db.select.mockReturnValue(chainable([]));

    await expect(service.findOne(USER_ID, "missing-id")).rejects.toThrow(NotFoundException);
  });

  it("throws NotFoundException when the subscription is not owned by the user", async () => {
    // Simulates the DB query (scoped by userId in the WHERE clause) finding
    // nothing because the row belongs to a different user.
    db.select.mockReturnValue(chainable([]));

    await expect(service.findOne(OTHER_USER_ID, SUB_ID)).rejects.toThrow(NotFoundException);
  });

  it("updates a subscription owned by the current user", async () => {
    // update() now fetches the current row first (to validate status
    // transitions/trial dates) before performing the update itself.
    db.select.mockReturnValue(chainable([makeRow()]));
    const updated = makeRow({ name: "Netflix Premium" });
    db.update.mockReturnValue(chainable([updated]));

    const input: UpdateSubscriptionInput = { name: "Netflix Premium" };
    const result = await service.update(USER_ID, SUB_ID, input);

    expect(db.update).toHaveBeenCalledTimes(1);
    expect(result).toEqual(updated);
  });

  it("throws NotFoundException updating a subscription not owned by the user", async () => {
    // The ownership check now happens via the initial fetch (same as
    // findOne), before any update is attempted.
    db.select.mockReturnValue(chainable([]));

    await expect(
      service.update(OTHER_USER_ID, SUB_ID, { name: "Hijack" }),
    ).rejects.toThrow(NotFoundException);
  });

  it("deletes a subscription owned by the current user", async () => {
    const deleted = makeRow();
    db.delete.mockReturnValue(chainable([deleted]));

    const result = await service.remove(USER_ID, SUB_ID);

    expect(db.delete).toHaveBeenCalledTimes(1);
    expect(result).toEqual(deleted);
  });

  it("throws NotFoundException deleting a subscription not owned by the user", async () => {
    db.delete.mockReturnValue(chainable([]));

    await expect(service.remove(OTHER_USER_ID, SUB_ID)).rejects.toThrow(NotFoundException);
  });

  it("throws ConflictException deleting a subscription that still has payment history", async () => {
    // `payment_history.subscription_id` has `onDelete: "restrict"`, so
    // Postgres rejects the DELETE with a foreign-key-violation (`23503`)
    // once any payment-history rows reference this subscription.
    // node-postgres surfaces this as a plain `.code` property on the thrown
    // error, not a typed exception class.
    const fkViolation = Object.assign(new Error("update or delete on table violates foreign key"), {
      code: "23503",
    });
    db.delete.mockReturnValue({
      where: function () {
        return this;
      },
      returning: () => Promise.reject(fkViolation),
    });

    await expect(service.remove(USER_ID, SUB_ID)).rejects.toThrow(ConflictException);
    await expect(service.remove(USER_ID, SUB_ID)).rejects.toThrow(
      "Cannot delete a subscription with payment history. Delete its payment history first.",
    );
  });

  it("throws ConflictException when Drizzle wraps the FK-violation in a DrizzleQueryError (real-world shape)", async () => {
    // Drizzle's node-postgres driver wraps the raw `pg` error in its own
    // `DrizzleQueryError`, putting the original error (with `.code`) on
    // `.cause` rather than directly on the thrown error — verified against
    // a real Postgres FK violation, not just documentation.
    const pgError = Object.assign(
      new Error('update or delete on table "subscriptions" violates foreign key constraint'),
      { code: "23503" },
    );
    const drizzleQueryError = Object.assign(new Error("Failed query: delete from ..."), {
      cause: pgError,
    });
    db.delete.mockReturnValue({
      where: function () {
        return this;
      },
      returning: () => Promise.reject(drizzleQueryError),
    });

    await expect(service.remove(USER_ID, SUB_ID)).rejects.toThrow(ConflictException);
  });

  it("re-throws an unrelated database error from delete() unchanged", async () => {
    const otherError = new Error("connection reset");
    db.delete.mockReturnValue({
      where: function () {
        return this;
      },
      returning: () => Promise.reject(otherError),
    });

    await expect(service.remove(USER_ID, SUB_ID)).rejects.toThrow(otherError);
  });

  describe("trial status transitions", () => {
    it("throws BadRequestException transitioning trial -> paused", async () => {
      db.select.mockReturnValue(
        chainable([makeRow({ status: "trial", trialEndDate: tomorrowUtcIsoDate() })]),
      );

      await expect(
        service.update(USER_ID, SUB_ID, { status: "paused" }),
      ).rejects.toThrow(BadRequestException);

      // The blocked transition must be rejected before any write happens.
      expect(db.update).not.toHaveBeenCalled();
    });

    it("allows trial -> active manually, without altering nextRenewalDate unless explicitly provided", async () => {
      const current = makeRow({
        status: "trial",
        trialEndDate: tomorrowUtcIsoDate(),
        nextRenewalDate: "2026-09-01",
      });
      db.select.mockReturnValue(chainable([current]));
      const setCalls: unknown[] = [];
      db.update.mockReturnValue(
        chainable([makeRow({ status: "active", nextRenewalDate: "2026-09-01" })], setCalls),
      );

      const result = await service.update(USER_ID, SUB_ID, { status: "active" });

      expect(result.status).toBe("active");
      expect(setCalls).toHaveLength(1);
      // nextRenewalDate was never included in the input, so the update
      // payload must not touch it at all (not even reset to a computed
      // value) — it stays whatever it already was on the row.
      expect(setCalls[0]).not.toHaveProperty("nextRenewalDate");
    });

    it("rejects an update when the merged resulting status is still 'trial' and the (explicitly-supplied) trialEndDate is in the past", async () => {
      // Current row is a valid, not-yet-expired trial. The payload doesn't
      // touch `status` (so the shared Zod schema alone can't validate this —
      // it only sees the partial payload), but does supply a new, already-past
      // `trialEndDate`. This exercises the service-only re-validation branch
      // that merges the *persisted* status with the payload's trialEndDate.
      db.select.mockReturnValue(
        chainable([makeRow({ status: "trial", trialEndDate: tomorrowUtcIsoDate() })]),
      );

      await expect(
        service.update(USER_ID, SUB_ID, { trialEndDate: yesterdayUtcIsoDate() }),
      ).rejects.toThrow(BadRequestException);
      expect(db.update).not.toHaveBeenCalled();
    });

    it("allows an unrelated-field update to a still-'trial' row whose persisted trialEndDate has already lapsed", async () => {
      // Regression coverage: if the hourly reminder-generation job hasn't yet
      // converted an expired trial to "active", `SubscriptionsService.update()`
      // must not block edits that don't touch `status`/`trialEndDate` at all
      // (e.g. a plain rename) just because the *persisted* row still happens
      // to be a stale "trial". The past-date re-validation only applies when
      // the incoming payload actually sets/confirms `status` and/or
      // `trialEndDate` — the eventual hourly-job conversion handles the stale
      // trial on its own schedule regardless of other field edits.
      const current = makeRow({ status: "trial", trialEndDate: yesterdayUtcIsoDate() });
      db.select.mockReturnValue(chainable([current]));
      const updated = makeRow({
        status: "trial",
        trialEndDate: yesterdayUtcIsoDate(),
        name: "Renamed while trial expired",
      });
      db.update.mockReturnValue(chainable([updated]));

      const result = await service.update(USER_ID, SUB_ID, {
        name: "Renamed while trial expired",
      });

      expect(result.name).toBe("Renamed while trial expired");
      expect(db.update).toHaveBeenCalled();
    });

    it("does not re-validate trialEndDate against 'today' once the resulting status is no longer 'trial'", async () => {
      // Converting out of trial while supplying a fresh nextRenewalDate must
      // succeed even though the row's stale trialEndDate is in the past —
      // the past-date check only applies while resultingStatus === "trial".
      db.select.mockReturnValue(
        chainable([makeRow({ status: "trial", trialEndDate: yesterdayUtcIsoDate() })]),
      );
      const updated = makeRow({ status: "active", nextRenewalDate: "2026-10-01" });
      db.update.mockReturnValue(chainable([updated]));

      const result = await service.update(USER_ID, SUB_ID, {
        status: "active",
        nextRenewalDate: "2026-10-01",
      });

      expect(result.status).toBe("active");
    });
  });

  describe("exportCsv", () => {
    it("returns a CSV export of the current user's subscriptions with correct headers and escaping", async () => {
      const rows = [
        makeRow({
          name: 'Weird, "Streaming" Co',
          price: "12.50",
          currency: "USD",
          billingCycle: "monthly",
          status: "active",
          nextRenewalDate: "2026-09-01",
          category: "entertainment",
        }),
      ];
      db.select.mockReturnValue(chainable(rows));

      const csv = await service.exportCsv(USER_ID);
      const lines = csv.split("\n");

      expect(lines[0]).toBe("Name,Price,Currency,Billing Cycle,Status,Next Renewal Date,Category");
      // A comma and double quote in the name must be escaped RFC4180-style:
      // wrapped in quotes, with internal quotes doubled.
      expect(lines[1]).toBe(
        '"Weird, ""Streaming"" Co",12.50,USD,monthly,active,2026-09-01,entertainment',
      );
    });

    it("scopes the export query by the current user's id (cross-tenant: never includes another user's rows)", async () => {
      const capturedWhere: unknown[] = [];
      db.select.mockReturnValue(chainable([], undefined, capturedWhere));

      await service.exportCsv(OTHER_USER_ID);

      expect(capturedWhere).toHaveLength(1);
      const description = describeWhereCondition(capturedWhere[0]);
      expect(description).toContain("col:user_id");
      expect(description).toContain(`val:${JSON.stringify(OTHER_USER_ID)}`);
      expect(description).not.toContain(`val:${JSON.stringify(USER_ID)}`);
    });

    it("returns an empty-but-valid CSV (header only) when the user has no subscriptions", async () => {
      db.select.mockReturnValue(chainable([]));

      const csv = await service.exportCsv(USER_ID);

      expect(csv).toBe("Name,Price,Currency,Billing Cycle,Status,Next Renewal Date,Category");
    });
  });
});
