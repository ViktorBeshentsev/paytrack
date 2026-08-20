/**
 * Real-database integration tier for `SubscriptionsService` — runs against
 * Postgres directly (see `src/test/integration/global-setup.ts`), no mocked
 * Drizzle. `SubscriptionsController` is pure pass-through with no logic of
 * its own, so testing at the service layer (constructed directly, bypassing
 * Nest's DI container) is sufficient coverage without the overhead of full
 * HTTP + Better Auth sessions.
 */
import { BadRequestException, ConflictException, NotFoundException } from "@nestjs/common";
import type { CreateSubscriptionInput } from "@paytrack/shared-schemas";
import { and, eq } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import type { Subscription } from "../db/schema";
import { subscriptions } from "../db/schema";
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

describe("SubscriptionsService (integration)", () => {
  let integration: IntegrationDb;
  let service: SubscriptionsService;

  beforeAll(() => {
    integration = createIntegrationDb();
    service = new SubscriptionsService(integration.db);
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

    it("throws ConflictException creating a subscription whose name matches an active one's (case/whitespace-insensitive)", async () => {
      const userId = await insertTestUser(integration.db);
      await createSubscription(service, userId, makeCreateInput({ name: "Netflix" }));

      await expect(
        service.create(userId, makeCreateInput({ name: "  netflix " })),
      ).rejects.toThrow(ConflictException);

      const rows = await integration.db
        .select()
        .from(subscriptions)
        .where(eq(subscriptions.userId, userId));
      expect(rows).toHaveLength(1);
    });

    it("throws ConflictException creating a subscription whose name matches a trial one's", async () => {
      const userId = await insertTestUser(integration.db);
      await createSubscription(
        service,
        userId,
        makeCreateInput({ name: "Netflix", status: "trial", trialEndDate: "2026-12-31" }),
      );

      await expect(
        service.create(userId, makeCreateInput({ name: "Netflix" })),
      ).rejects.toThrow(ConflictException);
    });

    it("allows creating a subscription whose name matches a paused one's — re-subscribing isn't a duplicate", async () => {
      const userId = await insertTestUser(integration.db);
      const first = await createSubscription(service, userId, makeCreateInput({ name: "Netflix" }));
      await service.update(userId, first.id, { status: "paused" });

      const second = await createSubscription(service, userId, makeCreateInput({ name: "Netflix" }));

      expect(second.name).toBe("Netflix");
    });

    it("does not block a different user creating a subscription with the same name", async () => {
      const userA = await insertTestUser(integration.db);
      const userB = await insertTestUser(integration.db);
      await createSubscription(service, userA, makeCreateInput({ name: "Netflix" }));

      const created = await createSubscription(service, userB, makeCreateInput({ name: "Netflix" }));

      expect(created.name).toBe("Netflix");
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
    it("archives a paused subscription via the general update path, setting archivedAt", async () => {
      const userId = await insertTestUser(integration.db);
      const created = await createSubscription(service, userId, makeCreateInput());
      await service.update(userId, created.id, { status: "paused" });

      const archived = await service.update(userId, created.id, { status: "archived" });
      expect(archived.status).toBe("archived");
      expect(archived.archivedAt).toBeInstanceOf(Date);

      const [row] = await integration.db
        .select()
        .from(subscriptions)
        .where(eq(subscriptions.id, created.id));
      expect(row?.status).toBe("archived");
      expect(row?.archivedAt).toBeInstanceOf(Date);
    });

    it("clears nextRenewalDate when pausing an active subscription", async () => {
      const userId = await insertTestUser(integration.db);
      const created = await createSubscription(service, userId, makeCreateInput());
      expect(created.nextRenewalDate).not.toBeNull();

      const paused = await service.update(userId, created.id, { status: "paused" });

      expect(paused.nextRenewalDate).toBeNull();
    });

    it("throws BadRequestException reactivating a paused subscription without a new nextRenewalDate", async () => {
      const userId = await insertTestUser(integration.db);
      const created = await createSubscription(service, userId, makeCreateInput());
      await service.update(userId, created.id, { status: "paused" });

      await expect(
        service.update(userId, created.id, { status: "active" }),
      ).rejects.toThrow(BadRequestException);
    });

    it("allows reactivating a paused subscription when a new nextRenewalDate is provided", async () => {
      const userId = await insertTestUser(integration.db);
      const created = await createSubscription(service, userId, makeCreateInput());
      await service.update(userId, created.id, { status: "paused" });

      const reactivated = await service.update(userId, created.id, {
        status: "active",
        nextRenewalDate: "2026-11-01",
      });

      expect(reactivated.status).toBe("active");
      expect(reactivated.nextRenewalDate).toBe("2026-11-01");
    });

    it("allows archiving a cancelled subscription", async () => {
      const userId = await insertTestUser(integration.db);
      const created = await createSubscription(service, userId, makeCreateInput());
      await service.update(userId, created.id, { status: "cancelled" });

      const archived = await service.update(userId, created.id, { status: "archived" });

      expect(archived.status).toBe("archived");
    });

    it("throws BadRequestException archiving an active subscription", async () => {
      const userId = await insertTestUser(integration.db);
      const created = await createSubscription(service, userId, makeCreateInput());

      await expect(
        service.update(userId, created.id, { status: "archived" }),
      ).rejects.toThrow(BadRequestException);

      const [row] = await integration.db
        .select()
        .from(subscriptions)
        .where(eq(subscriptions.id, created.id));
      expect(row?.status).toBe("active");
    });

    it("throws BadRequestException archiving a trial subscription", async () => {
      const userId = await insertTestUser(integration.db);
      const created = await createSubscription(
        service,
        userId,
        makeCreateInput({ status: "trial", trialEndDate: "2026-12-31" }),
      );

      await expect(
        service.update(userId, created.id, { status: "archived" }),
      ).rejects.toThrow(BadRequestException);
    });

    it("restores an archived subscription back to paused, clearing archivedAt", async () => {
      const userId = await insertTestUser(integration.db);
      const created = await createSubscription(service, userId, makeCreateInput());
      await service.update(userId, created.id, { status: "paused" });
      await service.update(userId, created.id, { status: "archived" });

      const restored = await service.update(userId, created.id, { status: "paused" });

      expect(restored.status).toBe("paused");
      expect(restored.archivedAt).toBeNull();
      expect(restored.nextRenewalDate).toBeNull();
    });

    it("throws NotFoundException archiving a subscription not owned by the user", async () => {
      const owner = await insertTestUser(integration.db);
      const intruder = await insertTestUser(integration.db);
      const created = await createSubscription(service, owner, makeCreateInput());
      await service.update(owner, created.id, { status: "paused" });

      await expect(
        service.update(intruder, created.id, { status: "archived" }),
      ).rejects.toThrow(NotFoundException);

      const [row] = await integration.db
        .select()
        .from(subscriptions)
        .where(eq(subscriptions.id, created.id));
      expect(row?.status).toBe("paused");
    });
  });
});
