/**
 * Real-database integration tier for `SubscriptionsService` — runs against
 * Postgres directly (see `src/test/integration/global-setup.ts`), no mocked
 * Drizzle. `SubscriptionsController` is pure pass-through with no logic of
 * its own, so testing at the service layer (constructed directly, bypassing
 * Nest's DI container) is sufficient coverage without the overhead of full
 * HTTP + Better Auth sessions.
 */
import { NotFoundException } from "@nestjs/common";
import type { CreatePaymentInput, CreateSubscriptionInput } from "@paytrack/shared-schemas";
import { and, eq } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import type { Subscription } from "../db/schema";
import { subscriptions } from "../db/schema";
import { PaymentHistoryService } from "../payment-history/payment-history.service";
import {
  createIntegrationDb,
  insertTestUser,
  truncateUserOwnedTables,
  type IntegrationDb,
} from "../test/integration/db";
import { SubscriptionsService } from "./subscriptions.service";

function makeCreateInput(overrides: Partial<CreateSubscriptionInput> = {}): CreateSubscriptionInput {
  return {
    name: "Netflix",
    price: 15.99,
    currency: "USD",
    billingCycle: "monthly",
    category: "entertainment",
    nextRenewalDate: "2026-09-01",
    status: "active",
    ...overrides,
  };
}

/**
 * `SubscriptionsService.create()`'s inferred return type is
 * `Subscription | undefined` (Drizzle's `[row] = await ... .returning()`
 * destructure, under `noUncheckedIndexedAccess`) even though a successful
 * insert always returns exactly one row. Assert that here once so the rest
 * of the spec can use `.id` etc. without repeating an inline non-null check.
 */
async function createSubscription(
  service: SubscriptionsService,
  userId: string,
  input: CreateSubscriptionInput,
): Promise<Subscription> {
  const created = await service.create(userId, input);
  if (!created) {
    throw new Error("Expected SubscriptionsService.create() to return the inserted row");
  }
  return created;
}

function makePaymentInput(overrides: Partial<CreatePaymentInput> = {}): CreatePaymentInput {
  return {
    amount: 15.99,
    currency: "USD",
    paidOn: "2026-08-01",
    paymentStatus: "paid",
    ...overrides,
  };
}

describe("SubscriptionsService (integration)", () => {
  let integration: IntegrationDb;
  let service: SubscriptionsService;
  let paymentHistoryService: PaymentHistoryService;

  beforeAll(() => {
    integration = createIntegrationDb();
    service = new SubscriptionsService(integration.db);
    paymentHistoryService = new PaymentHistoryService(integration.db, service);
  });

  afterEach(async () => {
    await truncateUserOwnedTables(integration.db);
  });

  afterAll(async () => {
    await integration.pool.end();
  });

  describe("create", () => {
    it("persists a row scoped to the seeded user, exactly as stored", async () => {
      const userId = await insertTestUser(integration.db);

      const created = await createSubscription(service, userId, makeCreateInput());

      const [row] = await integration.db
        .select()
        .from(subscriptions)
        .where(eq(subscriptions.id, created.id));

      expect(row).toBeDefined();
      expect(row?.userId).toBe(userId);
      expect(row?.name).toBe("Netflix");
      expect(row?.price).toBe("15.99");
      expect(row?.currency).toBe("USD");
      expect(row?.billingCycle).toBe("monthly");
      expect(row?.category).toBe("entertainment");
      expect(row?.nextRenewalDate).toBe("2026-09-01");
      expect(row?.status).toBe("active");
    });
  });

  describe("findAll", () => {
    it("lists only the calling user's subscriptions", async () => {
      const userA = await insertTestUser(integration.db);
      const userB = await insertTestUser(integration.db);

      await createSubscription(service, userA, makeCreateInput({ name: "A - Netflix" }));
      await createSubscription(service, userA, makeCreateInput({ name: "A - Spotify" }));
      await createSubscription(service, userB, makeCreateInput({ name: "B - Hulu" }));

      const resultA = await service.findAll(userA);
      const resultB = await service.findAll(userB);

      expect(resultA).toHaveLength(2);
      expect(resultA.every((s) => s.userId === userA)).toBe(true);
      expect(resultB).toHaveLength(1);
      expect(resultB[0]?.userId).toBe(userB);
      expect(resultB[0]?.name).toBe("B - Hulu");
    });

    it("filters by status and category against real SQL", async () => {
      const userId = await insertTestUser(integration.db);

      await createSubscription(
        service,
        userId,
        makeCreateInput({ name: "Active Entertainment", status: "active", category: "entertainment" }),
      );
      await createSubscription(
        service,
        userId,
        makeCreateInput({ name: "Paused Entertainment", status: "paused", category: "entertainment" }),
      );
      await createSubscription(
        service,
        userId,
        makeCreateInput({ name: "Active Software", status: "active", category: "software" }),
      );

      const activeOnly = await service.findAll(userId, { status: "active" });
      expect(activeOnly.map((s) => s.name).sort()).toEqual(
        ["Active Entertainment", "Active Software"].sort(),
      );

      const entertainmentOnly = await service.findAll(userId, { category: "entertainment" });
      expect(entertainmentOnly.map((s) => s.name).sort()).toEqual(
        ["Active Entertainment", "Paused Entertainment"].sort(),
      );

      const activeEntertainment = await service.findAll(userId, {
        status: "active",
        category: "entertainment",
      });
      expect(activeEntertainment).toHaveLength(1);
      expect(activeEntertainment[0]?.name).toBe("Active Entertainment");
    });
  });

  describe("findOne", () => {
    it("returns an owned subscription", async () => {
      const userId = await insertTestUser(integration.db);
      const created = await createSubscription(service, userId, makeCreateInput());

      const found = await service.findOne(userId, created.id);

      expect(found.id).toBe(created.id);
      expect(found.userId).toBe(userId);
    });

    it("throws NotFoundException when a non-owning user requests it", async () => {
      const owner = await insertTestUser(integration.db);
      const intruder = await insertTestUser(integration.db);
      const created = await createSubscription(service, owner, makeCreateInput());

      await expect(service.findOne(intruder, created.id)).rejects.toThrow(NotFoundException);
    });
  });

  describe("update", () => {
    it("persists changes, verified via a fresh read", async () => {
      const userId = await insertTestUser(integration.db);
      const created = await createSubscription(service, userId, makeCreateInput());

      await service.update(userId, created.id, { name: "Netflix Premium", price: 19.99 });

      const [row] = await integration.db
        .select()
        .from(subscriptions)
        .where(and(eq(subscriptions.id, created.id), eq(subscriptions.userId, userId)));

      expect(row?.name).toBe("Netflix Premium");
      expect(row?.price).toBe("19.99");
    });

    it("throws NotFoundException for a non-owning user", async () => {
      const owner = await insertTestUser(integration.db);
      const intruder = await insertTestUser(integration.db);
      const created = await createSubscription(service, owner, makeCreateInput());

      await expect(
        service.update(intruder, created.id, { name: "Hijacked" }),
      ).rejects.toThrow(NotFoundException);

      const [row] = await integration.db
        .select()
        .from(subscriptions)
        .where(eq(subscriptions.id, created.id));
      expect(row?.name).toBe("Netflix");
    });
  });

  describe("archive/restore", () => {
    it("archives via the general update path even with existing payment history, unlike the old hard-delete", async () => {
      // This is the exact scenario hard-delete used to block outright (a
      // real Postgres FK violation via payment_history's `onDelete:
      // "restrict"`) — archiving is a pure status update, so it never
      // touches that constraint and always succeeds regardless of history.
      const userId = await insertTestUser(integration.db);
      const created = await createSubscription(service, userId, makeCreateInput());
      const payment = await paymentHistoryService.create(userId, created.id, makePaymentInput());
      if (!payment) {
        throw new Error("Expected PaymentHistoryService.create() to return the inserted row");
      }

      const archived = await service.update(userId, created.id, { status: "archived" });
      expect(archived.status).toBe("archived");

      const [row] = await integration.db
        .select()
        .from(subscriptions)
        .where(eq(subscriptions.id, created.id));
      expect(row?.status).toBe("archived");

      const paymentStillThere = await paymentHistoryService.list(userId, created.id);
      expect(paymentStillThere).toHaveLength(1);
    });

    it("restores an archived subscription back to active", async () => {
      const userId = await insertTestUser(integration.db);
      const created = await createSubscription(service, userId, makeCreateInput());
      await service.update(userId, created.id, { status: "archived" });

      const restored = await service.update(userId, created.id, { status: "active" });

      expect(restored.status).toBe("active");
    });

    it("throws NotFoundException archiving a subscription not owned by the user", async () => {
      const owner = await insertTestUser(integration.db);
      const intruder = await insertTestUser(integration.db);
      const created = await createSubscription(service, owner, makeCreateInput());

      await expect(
        service.update(intruder, created.id, { status: "archived" }),
      ).rejects.toThrow(NotFoundException);

      const [row] = await integration.db
        .select()
        .from(subscriptions)
        .where(eq(subscriptions.id, created.id));
      expect(row?.status).toBe("active");
    });
  });
});
