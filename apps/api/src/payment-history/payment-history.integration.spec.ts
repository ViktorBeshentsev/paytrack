/**
 * Real-database integration tier for `PaymentHistoryService` — same pattern
 * as `subscriptions.integration.spec.ts`. `PaymentHistoryService` delegates
 * ownership checks to a real `SubscriptionsService` instance (both
 * constructed directly against the same integration DB, bypassing Nest DI).
 */
import { NotFoundException } from "@nestjs/common";
import type { CreatePaymentInput, CreateSubscriptionInput } from "@paytrack/shared-schemas";
import { eq } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import type { PaymentHistory, Subscription } from "../db/schema";
import { paymentHistory } from "../db/schema";
import {
  createIntegrationDb,
  insertTestUser,
  truncateUserOwnedTables,
  type IntegrationDb,
} from "../test/integration/db";
import { SubscriptionsService } from "../subscriptions/subscriptions.service";
import { PaymentHistoryService } from "./payment-history.service";

function makeSubscriptionInput(
  overrides: Partial<CreateSubscriptionInput> = {},
): CreateSubscriptionInput {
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

function makePaymentInput(overrides: Partial<CreatePaymentInput> = {}): CreatePaymentInput {
  return {
    amount: 15.99,
    currency: "USD",
    paidOn: "2026-08-01",
    paymentStatus: "paid",
    ...overrides,
  };
}

/**
 * `SubscriptionsService.create()`/`PaymentHistoryService.create()`'s inferred
 * return types are `T | undefined` (Drizzle's `[row] = await ... .returning()`
 * destructure, under `noUncheckedIndexedAccess`) even though a successful
 * insert always returns exactly one row. Assert that here once so the rest of
 * the spec can use `.id` etc. without repeating an inline non-null check.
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

async function createPayment(
  service: PaymentHistoryService,
  userId: string,
  subscriptionId: string,
  input: CreatePaymentInput,
): Promise<PaymentHistory> {
  const created = await service.create(userId, subscriptionId, input);
  if (!created) {
    throw new Error("Expected PaymentHistoryService.create() to return the inserted row");
  }
  return created;
}

describe("PaymentHistoryService (integration)", () => {
  let integration: IntegrationDb;
  let subscriptionsService: SubscriptionsService;
  let service: PaymentHistoryService;

  beforeAll(() => {
    integration = createIntegrationDb();
    subscriptionsService = new SubscriptionsService(integration.db);
    service = new PaymentHistoryService(integration.db, subscriptionsService);
  });

  afterEach(async () => {
    await truncateUserOwnedTables(integration.db);
  });

  afterAll(async () => {
    await integration.pool.end();
  });

  describe("create", () => {
    it("persists a payment row scoped to the owning user's subscription", async () => {
      const userId = await insertTestUser(integration.db);
      const subscription = await createSubscription(
        subscriptionsService,
        userId,
        makeSubscriptionInput(),
      );

      const created = await createPayment(service, userId, subscription.id, makePaymentInput());

      const [row] = await integration.db
        .select()
        .from(paymentHistory)
        .where(eq(paymentHistory.id, created.id));

      expect(row?.userId).toBe(userId);
      expect(row?.subscriptionId).toBe(subscription.id);
      expect(row?.amount).toBe("15.99");
      expect(row?.currency).toBe("USD");
      expect(row?.paidOn).toBe("2026-08-01");
      expect(row?.paymentStatus).toBe("paid");
    });

    it("throws NotFoundException when a non-owning user creates against another user's subscription", async () => {
      const owner = await insertTestUser(integration.db);
      const intruder = await insertTestUser(integration.db);
      const subscription = await createSubscription(
        subscriptionsService,
        owner,
        makeSubscriptionInput(),
      );

      await expect(
        service.create(intruder, subscription.id, makePaymentInput()),
      ).rejects.toThrow(NotFoundException);

      const rows = await integration.db
        .select()
        .from(paymentHistory)
        .where(eq(paymentHistory.subscriptionId, subscription.id));
      expect(rows).toHaveLength(0);
    });
  });

  describe("list", () => {
    it("returns payment rows for a subscription owned by the current user", async () => {
      const userId = await insertTestUser(integration.db);
      const subscription = await createSubscription(
        subscriptionsService,
        userId,
        makeSubscriptionInput(),
      );
      await createPayment(service, userId, subscription.id, makePaymentInput({ paidOn: "2026-07-01" }));
      await createPayment(service, userId, subscription.id, makePaymentInput({ paidOn: "2026-08-01" }));

      const result = await service.list(userId, subscription.id);

      expect(result).toHaveLength(2);
      expect(result.every((p) => p.subscriptionId === subscription.id)).toBe(true);
    });

    it("throws NotFoundException when a non-owning user lists another user's subscription payments", async () => {
      const owner = await insertTestUser(integration.db);
      const intruder = await insertTestUser(integration.db);
      const subscription = await createSubscription(
        subscriptionsService,
        owner,
        makeSubscriptionInput(),
      );
      await createPayment(service, owner, subscription.id, makePaymentInput());

      await expect(service.list(intruder, subscription.id)).rejects.toThrow(NotFoundException);
    });
  });

  describe("remove", () => {
    it("deletes the row, verified absent via a fresh read", async () => {
      const userId = await insertTestUser(integration.db);
      const subscription = await createSubscription(
        subscriptionsService,
        userId,
        makeSubscriptionInput(),
      );
      const created = await createPayment(service, userId, subscription.id, makePaymentInput());

      await service.remove(userId, created.id);

      const rows = await integration.db
        .select()
        .from(paymentHistory)
        .where(eq(paymentHistory.id, created.id));
      expect(rows).toHaveLength(0);
    });

    it("throws NotFoundException when a non-owning user deletes another user's payment record", async () => {
      const owner = await insertTestUser(integration.db);
      const intruder = await insertTestUser(integration.db);
      const subscription = await createSubscription(
        subscriptionsService,
        owner,
        makeSubscriptionInput(),
      );
      const created = await createPayment(service, owner, subscription.id, makePaymentInput());

      await expect(service.remove(intruder, created.id)).rejects.toThrow(NotFoundException);

      const rows = await integration.db
        .select()
        .from(paymentHistory)
        .where(eq(paymentHistory.id, created.id));
      expect(rows).toHaveLength(1);
    });
  });
});
