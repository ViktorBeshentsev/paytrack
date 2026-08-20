import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { CreatePaymentInput } from "@paytrack/shared-schemas";
import { and, desc, eq } from "drizzle-orm";
import { toCsv } from "../common/csv.util";
import { DRIZZLE, type DrizzleDb } from "../db/drizzle.module";
import { paymentHistory, subscriptions } from "../db/schema";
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

  /**
   * Builds a CSV export of every payment-history row owned by `userId`,
   * across all of their subscriptions (unlike `list`, which is scoped to a
   * single subscription). Scoped directly by `payment_history.userId` (the
   * denormalized column, same as `remove()`) rather than through a
   * subscription-ownership lookup — the join to `subscriptions` here is only
   * to read the subscription's name for display, not for authorization.
   */
  async exportCsv(userId: string): Promise<string> {
    const rows = await this.db
      .select({
        subscriptionName: subscriptions.name,
        amount: paymentHistory.amount,
        currency: paymentHistory.currency,
        paidOn: paymentHistory.paidOn,
        paymentStatus: paymentHistory.paymentStatus,
      })
      .from(paymentHistory)
      .innerJoin(subscriptions, eq(paymentHistory.subscriptionId, subscriptions.id))
      .where(eq(paymentHistory.userId, userId))
      .orderBy(desc(paymentHistory.paidOn));

    return toCsv(
      ["Subscription", "Amount", "Currency", "Paid On", "Status"],
      rows.map((row) => [
        row.subscriptionName,
        row.amount,
        row.currency,
        row.paidOn,
        row.paymentStatus,
      ]),
    );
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
