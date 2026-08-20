import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type {
  CreateSubscriptionInput,
  ListSubscriptionsQuery,
  SubscriptionStatus,
  UpdateSubscriptionInput,
} from "@paytrack/shared-schemas";
import { and, asc, eq } from "drizzle-orm";
import { toCsv } from "../common/csv.util";
import { DRIZZLE, type DrizzleDb } from "../db/drizzle.module";
import { subscriptions } from "../db/schema";

/**
 * "YYYY-MM-DD" for the current instant, in UTC. Plain ISO date strings of
 * this shape sort lexicographically the same as chronologically, so string
 * comparison is enough — matches the equivalent helper in
 * `packages/shared-schemas/src/subscriptions.ts`.
 */
function todayUtcIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Postgres's `foreign_key_violation` error code. `node-postgres` surfaces
 * this as a plain `.code` string property on the thrown error (not a typed
 * exception class). Drizzle additionally wraps the driver error in its own
 * `DrizzleQueryError`, with the original `pg` error (and its `.code`)
 * available on `.cause` — so check both the error itself and its `.cause`
 * structurally, rather than importing driver/ORM-specific error types.
 */
const POSTGRES_FOREIGN_KEY_VIOLATION = "23503";

function pgErrorCode(error: unknown): unknown {
  return typeof error === "object" && error !== null
    ? (error as { code?: unknown }).code
    : undefined;
}

function isForeignKeyViolation(error: unknown): boolean {
  if (pgErrorCode(error) === POSTGRES_FOREIGN_KEY_VIOLATION) {
    return true;
  }
  const cause = typeof error === "object" && error !== null ? (error as { cause?: unknown }).cause : undefined;
  return pgErrorCode(cause) === POSTGRES_FOREIGN_KEY_VIOLATION;
}

/**
 * Blocks status transitions that don't make domain sense. A trial can end by
 * converting to "active" (handled by the reminder-generation job) or by the
 * user cancelling outright, but pausing mid-trial has no defined meaning —
 * the trial-ending job logic assumes a subscription is either "trial" or has
 * already converted, so allowing "paused" here would leave it in limbo.
 */
function assertValidStatusTransition(
  current: { status: SubscriptionStatus },
  next: { status?: SubscriptionStatus },
): void {
  if (current.status === "trial" && next.status === "paused") {
    throw new BadRequestException("A trial subscription cannot be paused");
  }
}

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

  /**
   * Builds a CSV export of every subscription owned by `userId`, reusing
   * `findAll` (unfiltered) rather than a new raw query — see
   * `.claude/rules/backend.md`.
   */
  async exportCsv(userId: string): Promise<string> {
    const rows = await this.findAll(userId);

    return toCsv(
      ["Name", "Price", "Currency", "Billing Cycle", "Status", "Next Renewal Date", "Category"],
      rows.map((row) => [
        row.name,
        row.price,
        row.currency,
        row.billingCycle,
        row.status,
        row.nextRenewalDate,
        row.category,
      ]),
    );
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
        trialEndDate: input.trialEndDate ?? null,
        notes: input.notes ?? null,
      })
      .returning();

    return created;
  }

  async update(userId: string, id: string, input: UpdateSubscriptionInput) {
    const current = await this.findOne(userId, id);

    assertValidStatusTransition(current, input);

    // A partial update might not touch `status` at all, in which case the
    // shared Zod schema (which only sees the partial payload) can't know
    // whether the persisted status is "trial" — re-check here against the
    // resulting status once merged with the current row. But only actually
    // run this check when the payload touches `status` and/or
    // `trialEndDate`: a stale-but-not-yet-converted trial row (the reminder
    // job hasn't ticked yet) must still accept unrelated edits, e.g. a plain
    // rename, without being rejected for a trialEndDate the user isn't even
    // setting/confirming.
    if (input.status !== undefined || input.trialEndDate !== undefined) {
      const resultingStatus = input.status ?? current.status;
      const resultingTrialEndDate =
        input.trialEndDate !== undefined ? input.trialEndDate : current.trialEndDate;
      if (resultingStatus === "trial" && resultingTrialEndDate) {
        if (resultingTrialEndDate < todayUtcIsoDate()) {
          throw new BadRequestException("trialEndDate must not be before today");
        }
      }
    }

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
    if (input.trialEndDate !== undefined) updateValues.trialEndDate = input.trialEndDate;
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
    let deleted;
    try {
      [deleted] = await this.db
        .delete(subscriptions)
        .where(and(eq(subscriptions.id, id), eq(subscriptions.userId, userId)))
        .returning();
    } catch (error) {
      // `payment_history.subscription_id` now has `onDelete: "restrict"`
      // (see `.claude/rules/domain.md` — historical payment records must
      // remain immutable, so deleting a subscription must never silently
      // cascade into wiping its payment history). Surface that as a clear
      // 409 rather than an opaque 500.
      if (isForeignKeyViolation(error)) {
        throw new ConflictException(
          "Cannot delete a subscription with payment history. Delete its payment history first.",
        );
      }
      throw error;
    }

    if (!deleted) {
      throw new NotFoundException("Subscription not found");
    }

    return deleted;
  }
}
