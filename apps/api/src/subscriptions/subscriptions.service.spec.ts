import { NotFoundException } from "@nestjs/common";
import type { CreateSubscriptionInput, UpdateSubscriptionInput } from "@paytrack/shared-schemas";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DrizzleDb } from "../db/drizzle.module";
import { SubscriptionsService } from "./subscriptions.service";

/**
 * Builds a chainable mock that mimics Drizzle's query builder: every method
 * returns itself so `.from().where().orderBy()` etc. can be called in any
 * order/depth, and the object is awaitable (`.then`) at any point, resolving
 * to `result` — matching how Drizzle's QueryPromise works.
 */
function chainable(result: unknown) {
  const obj: Record<string, unknown> = {
    from: () => obj,
    where: () => obj,
    orderBy: () => obj,
    limit: () => obj,
    values: () => obj,
    set: () => obj,
    returning: () => Promise.resolve(result),
    then: (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) =>
      Promise.resolve(result).then(resolve, reject),
  };
  return obj;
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
    const updated = makeRow({ name: "Netflix Premium" });
    db.update.mockReturnValue(chainable([updated]));

    const input: UpdateSubscriptionInput = { name: "Netflix Premium" };
    const result = await service.update(USER_ID, SUB_ID, input);

    expect(db.update).toHaveBeenCalledTimes(1);
    expect(result).toEqual(updated);
  });

  it("throws NotFoundException updating a subscription not owned by the user", async () => {
    db.update.mockReturnValue(chainable([]));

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
});
