import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { CreatePaymentInput } from "@paytrack/shared-schemas";
import { and, desc, eq } from "drizzle-orm";
import { DRIZZLE, type DrizzleDb } from "../db/drizzle.module";
import { paymentHistory } from "../db/schema";
import { SubscriptionsService } from "../subscriptions/subscriptions.service";

@Injectable()
export class PaymentHistoryService {
  constructor(
    @Inject(DRIZZLE) private readonly db: DrizzleDb,
    private readonly subscriptionsService: SubscriptionsService,
  ) {}

  async list(userId: string, subscriptionId: string) {
    // Throws NotFoundException (not 403) when the subscription doesn't exist
    // or isn't owned by this user — reuses SubscriptionsService's existing
    // ownership check rather than duplicating the WHERE-id-AND-userId query.
    await this.subscriptionsService.findOne(userId, subscriptionId);

    // Defense-in-depth: scope by both subscriptionId and userId, matching
    // the pattern already used in remove() below — even though ownership is
    // already verified via `subscriptionsService.findOne()` above, this
    // query should never rely solely on the upstream check.
    return this.db
      .select()
      .from(paymentHistory)
      .where(and(eq(paymentHistory.subscriptionId, subscriptionId), eq(paymentHistory.userId, userId)))
      .orderBy(desc(paymentHistory.paidOn));
  }

  async create(userId: string, subscriptionId: string, input: CreatePaymentInput) {
    await this.subscriptionsService.findOne(userId, subscriptionId);

    const [created] = await this.db
      .insert(paymentHistory)
      .values({
        userId,
        subscriptionId,
        amount: input.amount.toString(),
        currency: input.currency,
        paidOn: input.paidOn,
        paymentStatus: input.paymentStatus,
        notes: input.notes ?? null,
      })
      .returning();

    return created;
  }

  async remove(userId: string, paymentId: string) {
    // `payment_history` carries its own denormalized `userId` column, so
    // ownership is scoped directly here — no join/lookup through
    // subscriptions needed for a delete-by-id.
    const [deleted] = await this.db
      .delete(paymentHistory)
      .where(and(eq(paymentHistory.id, paymentId), eq(paymentHistory.userId, userId)))
      .returning();

    if (!deleted) {
      throw new NotFoundException("Payment record not found");
    }

    return deleted;
  }
}
