import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DrizzleDb } from "../db/drizzle.module";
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
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

describe("UsersService", () => {
  let db: { update: ReturnType<typeof vi.fn> };
  let service: UsersService;

  beforeEach(() => {
    lastSetValues = undefined;
    lastWhereCondition = undefined;
    db = { update: vi.fn() };
    service = new UsersService(db as unknown as DrizzleDb);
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
});
