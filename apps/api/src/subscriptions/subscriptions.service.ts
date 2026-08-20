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
import { and, asc, eq, inArray } from "drizzle-orm";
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
 * Blocks status transitions that don't make domain sense. A trial can end by
 * converting to "active" (handled by the reminder-generation job) or by the
 * user cancelling outright, but pausing mid-trial has no defined meaning —
 * the trial-ending job logic assumes a subscription is either "trial" or has
 * already converted, so allowing "paused" here would leave it in limbo.
 *
 * Archiving is only meaningful once a subscription is no longer being
 * actively billed or trialed — an "active" or "trial" subscription must be
 * paused or cancelled first, so the intent to stop it is explicit rather
 * than silently masked by the Archive action.
 */
function assertValidStatusTransition(
  current: { status: SubscriptionStatus },
  next: { status?: SubscriptionStatus },
): void {
  if (current.status === "trial" && next.status === "paused") {
    throw new BadRequestException("A trial subscription cannot be paused");
  }
  if (next.status === "archived" && current.status !== "paused" && current.status !== "cancelled") {
    throw new BadRequestException("Only paused or cancelled subscriptions can be archived");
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

  /**
   * Hard-blocks creating a subscription whose name matches (trimmed,
   * case-insensitive) one the user already has active or on trial — rather
   * than only warning about likely duplicates after the fact, this stops
   * the accidental re-add before it happens. Paused/cancelled/archived
   * subscriptions don't count: re-subscribing to something you'd stopped
   * is a legitimate, common case, not a duplicate.
   */
  private async assertNoDuplicateActiveSubscription(userId: string, name: string): Promise<void> {
    const normalizedName = name.trim().toLowerCase();
    const active = await this.db
      .select()
      .from(subscriptions)
      .where(
        and(eq(subscriptions.userId, userId), inArray(subscriptions.status, ["active", "trial"])),
      );

    const isDuplicate = active.some((sub) => sub.name.trim().toLowerCase() === normalizedName);
    if (isDuplicate) {
      throw new ConflictException(
        `An active or trial subscription named "${name.trim()}" already exists`,
      );
    }
  }

  async create(userId: string, input: CreateSubscriptionInput) {
    await this.assertNoDuplicateActiveSubscription(userId, input.name);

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
        archivedAt: input.status === "archived" ? new Date() : null,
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
    const resultingStatus = input.status ?? current.status;

    if (input.status !== undefined || input.trialEndDate !== undefined) {
      const resultingTrialEndDate =
        input.trialEndDate !== undefined ? input.trialEndDate : current.trialEndDate;
      if (resultingStatus === "trial" && resultingTrialEndDate) {
        if (resultingTrialEndDate < todayUtcIsoDate()) {
          throw new BadRequestException("trialEndDate must not be before today");
        }
      }
    }

    // Same re-check pattern as trialEndDate above: the shared Zod schema
    // only sees the partial payload, so a partial update that doesn't touch
    // `status`/`nextRenewalDate` at all can't be judged from the payload
    // alone — re-check against the merged (payload + current row) result.
    if (input.status !== undefined || input.nextRenewalDate !== undefined) {
      const resultingNextRenewalDate =
        input.nextRenewalDate !== undefined ? input.nextRenewalDate : current.nextRenewalDate;
      if (
        (resultingStatus === "active" || resultingStatus === "trial") &&
        !resultingNextRenewalDate
      ) {
        throw new BadRequestException("nextRenewalDate is required when status is 'active' or 'trial'");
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
    // Only active/trial subscriptions have a next renewal date — force it to
    // null on any other resulting status (regardless of what the payload
    // sent), rather than merely validating the payload's shape, so this
    // invariant holds even for a bare `{ status: "paused" }` PATCH that
    // never touches nextRenewalDate at all.
    if (resultingStatus === "active" || resultingStatus === "trial") {
      if (input.nextRenewalDate !== undefined) {
        updateValues.nextRenewalDate = input.nextRenewalDate;
      }
    } else {
      updateValues.nextRenewalDate = null;
    }
    if (input.status !== undefined) updateValues.status = input.status;
    if (input.trialEndDate !== undefined) updateValues.trialEndDate = input.trialEndDate;
    if (input.notes !== undefined) updateValues.notes = input.notes;

    // Track when a subscription entered/left "archived" — drives the
    // archived-subscriptions table's "Archive date" column, and is cleared
    // on restore rather than left stale.
    if (resultingStatus === "archived" && current.status !== "archived") {
      updateValues.archivedAt = new Date();
    } else if (resultingStatus !== "archived" && current.status === "archived") {
      updateValues.archivedAt = null;
    }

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
}
