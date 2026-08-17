import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DrizzleDb } from "../db/drizzle.module";
import { KnownServicesService } from "./known-services.service";

/**
 * Builds a chainable mock that mimics Drizzle's query builder: every method
 * returns itself so `.from().where().limit()` etc. can be called in any
 * order/depth, and the object is awaitable (`.then`) at any point, resolving
 * to `result` — matching how Drizzle's QueryPromise works.
 */
function chainable(result: unknown) {
  const obj: Record<string, unknown> = {
    from: () => obj,
    where: () => obj,
    limit: () => obj,
    values: () => obj,
    returning: () => Promise.resolve(result),
    then: (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) =>
      Promise.resolve(result).then(resolve, reject),
  };
  return obj;
}

function makeRow(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: "svc-1",
    name: "Netflix",
    domain: "netflix.com",
    category: "entertainment",
    createdAt: new Date(),
    ...overrides,
  };
}

describe("KnownServicesService", () => {
  let db: { select: ReturnType<typeof vi.fn>; insert: ReturnType<typeof vi.fn> };
  let service: KnownServicesService;

  beforeEach(() => {
    db = { select: vi.fn(), insert: vi.fn() };
    service = new KnownServicesService(db as unknown as DrizzleDb);
  });

  it("searches by a case-insensitive partial name match", async () => {
    const rows = [makeRow()];
    db.select.mockReturnValue(chainable(rows));

    const result = await service.search("net");

    expect(db.select).toHaveBeenCalledTimes(1);
    expect(result).toEqual(rows);
  });

  it("returns the existing row instead of creating a duplicate when the name already exists (case-insensitive)", async () => {
    const existing = makeRow({ name: "Netflix" });
    db.select.mockReturnValue(chainable([existing]));

    const result = await service.create({ name: "NETFLIX", category: "entertainment" });

    expect(db.insert).not.toHaveBeenCalled();
    expect(result).toEqual(existing);
  });

  it("inserts a new row when no existing service matches the name", async () => {
    db.select.mockReturnValue(chainable([]));
    const created = makeRow({ name: "Gym Membership", domain: null, category: "fitness" });
    db.insert.mockReturnValue(chainable([created]));

    const result = await service.create({ name: "Gym Membership", category: "fitness" });

    expect(db.insert).toHaveBeenCalledTimes(1);
    expect(result).toEqual(created);
  });
});
