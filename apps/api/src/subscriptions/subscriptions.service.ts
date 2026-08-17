import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type {
  CreateSubscriptionInput,
  ListSubscriptionsQuery,
  UpdateSubscriptionInput,
} from "@paytrack/shared-schemas";
import { and, asc, eq } from "drizzle-orm";
import { DRIZZLE, type DrizzleDb } from "../db/drizzle.module";
import { subscriptions } from "../db/schema";

@Injectable()
export class SubscriptionsService {
  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDb) {}

  async findAll(userId: string, filters: ListSubscriptionsQuery = {}) {
    const conditions = [eq(subscriptions.userId, userId)];
    if (filters.status) {
      conditions.push(eq(subscriptions.status, filters.status));
    }
    if (filters.category) {
      conditions.push(eq(subscriptions.category, filters.category));
    }

    return this.db
      .select()
      .from(subscriptions)
      .where(and(...conditions))
      .orderBy(asc(subscriptions.nextRenewalDate));
  }

  async findOne(userId: string, id: string) {
    const [subscription] = await this.db
      .select()
      .from(subscriptions)
      .where(and(eq(subscriptions.id, id), eq(subscriptions.userId, userId)))
      .limit(1);

    if (!subscription) {
      throw new NotFoundException("Subscription not found");
    }

    return subscription;
  }

  async create(userId: string, input: CreateSubscriptionInput) {
    const [created] = await this.db
      .insert(subscriptions)
      .values({
        userId,
        name: input.name,
        price: input.price.toString(),
        currency: input.currency,
        billingCycle: input.billingCycle,
        customIntervalDays: input.customIntervalDays ?? null,
        category: input.category,
        nextRenewalDate: input.nextRenewalDate,
        status: input.status,
        notes: input.notes ?? null,
      })
      .returning();

    return created;
  }

  async update(userId: string, id: string, input: UpdateSubscriptionInput) {
    const updateValues: Record<string, unknown> = { updatedAt: new Date() };
    if (input.name !== undefined) updateValues.name = input.name;
    if (input.price !== undefined) updateValues.price = input.price.toString();
    if (input.currency !== undefined) updateValues.currency = input.currency;
    if (input.billingCycle !== undefined) updateValues.billingCycle = input.billingCycle;
    if (input.customIntervalDays !== undefined) {
      updateValues.customIntervalDays = input.customIntervalDays;
    }
    if (input.category !== undefined) updateValues.category = input.category;
    if (input.nextRenewalDate !== undefined) {
      updateValues.nextRenewalDate = input.nextRenewalDate;
    }
    if (input.status !== undefined) updateValues.status = input.status;
    if (input.notes !== undefined) updateValues.notes = input.notes;

    const [updated] = await this.db
      .update(subscriptions)
      .set(updateValues)
      .where(and(eq(subscriptions.id, id), eq(subscriptions.userId, userId)))
      .returning();

    if (!updated) {
      throw new NotFoundException("Subscription not found");
    }

    return updated;
  }

  async remove(userId: string, id: string) {
    const [deleted] = await this.db
      .delete(subscriptions)
      .where(and(eq(subscriptions.id, id), eq(subscriptions.userId, userId)))
      .returning();

    if (!deleted) {
      throw new NotFoundException("Subscription not found");
    }

    return deleted;
  }
}
