import { NotFoundException } from "@nestjs/common";
import type { CreatePaymentInput } from "@paytrack/shared-schemas";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DrizzleDb } from "../db/drizzle.module";
import type { SubscriptionsService } from "../subscriptions/subscriptions.service";
import { PaymentHistoryService } from "./payment-history.service";

/**
 * Builds a chainable mock that mimics Drizzle's query builder — same pattern
 * as `subscriptions.service.spec.ts`. `values`/`set` calls are recorded into
 * `capturedValues`, and `where(...)` conditions into `capturedWhere`, when
 * supplied, so a test can assert on exactly what was written/queried rather
 * than only on the mocked-through result.
 */
function chainable(result: unknown, capturedValues?: unknown[], capturedWhere?: unknown[]) {
  const obj: Record<string, unknown> = {
    from: () => obj,
    innerJoin: () => obj,
    where: (condition: unknown) => {
      capturedWhere?.push(condition);
      return obj;
    },
    orderBy: () => obj,
    limit: () => obj,
    values: (values: unknown) => {
      capturedValues?.push(values);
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
 * `and(eq(...), eq(...))`) into a plain string of `col:<name>`/`val:<value>`
 * tokens, so a test can assert on which columns/values a captured `where(...)`
 * condition actually references without depending on Drizzle's internal
 * class shapes. Drizzle SQL fragments are trees of `{ queryChunks: [...] }`
 * (recurse), `Column`-like objects (which carry `name` + `table`), `Param`
 * objects (which carry `value`), and raw `StringChunk`s (ignored) — walking
 * every plain-object/array property covers all of these without hardcoding
 * `and`'s specific nesting shape.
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

const USER_ID = "user-1";
const OTHER_USER_ID = "other-user";
const SUB_ID = "sub-1";
const PAYMENT_ID = "payment-1";

function makeSubscriptionRow(overrides: Partial<Record<string, unknown>> = {}) {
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

function makePaymentRow(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: PAYMENT_ID,
    userId: USER_ID,
    subscriptionId: SUB_ID,
    amount: "15.99",
    currency: "USD",
    paidOn: "2026-08-01",
    paymentStatus: "paid",
    notes: null,
    createdAt: new Date(),
    ...overrides,
  };
}

describe("PaymentHistoryService", () => {
  let db: {
    select: ReturnType<typeof vi.fn>;
    insert: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
  };
  let subscriptionsService: { findOne: ReturnType<typeof vi.fn> };
  let service: PaymentHistoryService;

  beforeEach(() => {
    db = {
      select: vi.fn(),
      insert: vi.fn(),
      delete: vi.fn(),
    };
    subscriptionsService = { findOne: vi.fn() };
    service = new PaymentHistoryService(
      db as unknown as DrizzleDb,
      subscriptionsService as unknown as SubscriptionsService,
    );
  });

  describe("list", () => {
    it("returns payment rows for a subscription owned by the current user", async () => {
      subscriptionsService.findOne.mockResolvedValue(makeSubscriptionRow());
      const rows = [makePaymentRow()];
      db.select.mockReturnValue(chainable(rows));

      const result = await service.list(USER_ID, SUB_ID);

      expect(subscriptionsService.findOne).toHaveBeenCalledWith(USER_ID, SUB_ID);
      expect(result).toEqual(rows);
    });

    it("defense-in-depth: scopes the query by both subscriptionId AND userId, not subscriptionId alone", async () => {
      // Mirrors remove()'s existing pattern below — ownership is already
      // checked via subscriptionsService.findOne() above, but the query
      // itself must not rely solely on that upstream check.
      subscriptionsService.findOne.mockResolvedValue(makeSubscriptionRow());
      const capturedWhere: unknown[] = [];
      db.select.mockReturnValue(chainable([], undefined, capturedWhere));

      await service.list(USER_ID, SUB_ID);

      expect(capturedWhere).toHaveLength(1);
      const description = describeWhereCondition(capturedWhere[0]);
      expect(description).toContain("col:subscription_id");
      expect(description).toContain(`val:${JSON.stringify(SUB_ID)}`);
      expect(description).toContain("col:user_id");
      expect(description).toContain(`val:${JSON.stringify(USER_ID)}`);
    });

    it("cross-tenant: throws NotFoundException when the subscription is owned by another user", async () => {
      // SubscriptionsService.findOne is the shared ownership check — it
      // throws NotFoundException (not 403) when userId/id don't match.
      subscriptionsService.findOne.mockRejectedValue(new NotFoundException());

      await expect(service.list(OTHER_USER_ID, SUB_ID)).rejects.toThrow(NotFoundException);
      // Ownership must be verified before any payment_history row is ever queried.
      expect(db.select).not.toHaveBeenCalled();
    });
  });

  describe("create", () => {
    it("inserts a payment row scoped to the current user and subscription", async () => {
      subscriptionsService.findOne.mockResolvedValue(makeSubscriptionRow());
      const created = makePaymentRow();
      const insertedValues: unknown[] = [];
      db.insert.mockReturnValue(chainable([created], insertedValues));

      const input: CreatePaymentInput = {
        amount: 15.99,
        currency: "USD",
        paidOn: "2026-08-01",
        paymentStatus: "paid",
      };
      const result = await service.create(USER_ID, SUB_ID, input);

      expect(subscriptionsService.findOne).toHaveBeenCalledWith(USER_ID, SUB_ID);
      expect(insertedValues[0]).toMatchObject({ userId: USER_ID, subscriptionId: SUB_ID });
      expect(result).toEqual(created);
    });

    it("does not trust client-supplied userId/subscriptionId in the body — always writes the server-derived values", async () => {
      subscriptionsService.findOne.mockResolvedValue(makeSubscriptionRow());
      const created = makePaymentRow();
      const insertedValues: unknown[] = [];
      db.insert.mockReturnValue(chainable([created], insertedValues));

      // Simulates a payload that tries to smuggle in different ownership
      // fields (not part of CreatePaymentInput's type, but the DTO/runtime
      // boundary is what actually matters — this proves the service itself
      // ignores any such fields and always uses its own userId/subscriptionId
      // arguments instead of blindly spreading the input).
      const maliciousInput = {
        amount: 5,
        currency: "USD",
        paidOn: "2026-08-01",
        paymentStatus: "paid",
        userId: OTHER_USER_ID,
        subscriptionId: "someone-elses-sub",
      } as unknown as CreatePaymentInput;

      await service.create(USER_ID, SUB_ID, maliciousInput);

      expect(insertedValues[0]).toMatchObject({ userId: USER_ID, subscriptionId: SUB_ID });
    });

    it("cross-tenant: throws NotFoundException when the subscription is owned by another user", async () => {
      subscriptionsService.findOne.mockRejectedValue(new NotFoundException());

      await expect(
        service.create(OTHER_USER_ID, SUB_ID, {
          amount: 9.99,
          currency: "USD",
          paidOn: "2026-08-01",
          paymentStatus: "paid",
        }),
      ).rejects.toThrow(NotFoundException);
      expect(db.insert).not.toHaveBeenCalled();
    });
  });

  describe("exportCsv", () => {
    it("returns a CSV export of the current user's payment history with correct headers and escaping", async () => {
      const rows = [
        {
          subscriptionName: 'Weird, "Streaming" Co',
          amount: "12.50",
          currency: "USD",
          paidOn: "2026-08-01",
          paymentStatus: "paid",
        },
      ];
      db.select.mockReturnValue(chainable(rows));

      const csv = await service.exportCsv(USER_ID);
      const lines = csv.split("\n");

      expect(lines[0]).toBe("Subscription,Amount,Currency,Paid On,Status");
      // A comma and double quote in the subscription name must be escaped
      // RFC4180-style: wrapped in quotes, with internal quotes doubled.
      expect(lines[1]).toBe('"Weird, ""Streaming"" Co",12.50,USD,2026-08-01,paid');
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

    it("returns an empty-but-valid CSV (header only) when the user has no payment history", async () => {
      db.select.mockReturnValue(chainable([]));

      const csv = await service.exportCsv(USER_ID);

      expect(csv).toBe("Subscription,Amount,Currency,Paid On,Status");
    });
  });

  describe("remove", () => {
    it("deletes a payment record owned by the current user", async () => {
      const deleted = makePaymentRow();
      db.delete.mockReturnValue(chainable([deleted]));

      const result = await service.remove(USER_ID, PAYMENT_ID);

      expect(db.delete).toHaveBeenCalledTimes(1);
      expect(result).toEqual(deleted);
    });

    it("cross-tenant: throws NotFoundException deleting a payment record owned by another user", async () => {
      // payment_history carries its own denormalized userId column, so the
      // WHERE clause (id AND userId) simply finds no matching row for a
      // non-owner — simulated here by an empty `returning()` result.
      db.delete.mockReturnValue(chainable([]));

      await expect(service.remove(OTHER_USER_ID, PAYMENT_ID)).rejects.toThrow(NotFoundException);
    });
  });
});
