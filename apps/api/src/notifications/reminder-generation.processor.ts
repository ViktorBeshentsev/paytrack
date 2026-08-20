import { Inject, Injectable, Logger, type OnModuleInit } from "@nestjs/common";
import { InjectQueue, Processor, WorkerHost } from "@nestjs/bullmq";
import type { Job, Queue } from "bullmq";
import { and, eq, gte, inArray } from "drizzle-orm";
import { DRIZZLE, type DrizzleDb } from "../db/drizzle.module";
import { notifications, subscriptions, type Subscription } from "../db/schema";
import { advanceByBillingCycle, daysUntil } from "./renewal-date.util";

type NotificationType = "renewal_upcoming" | "renewal_today" | "trial_ending";

export const REMINDER_GENERATION_QUEUE = "reminder-generation";
export const REMINDER_GENERATION_JOB_NAME = "generate";
const REPEATABLE_JOB_KEY_ID = "reminder-generation-hourly";
const HOURLY_CRON = "0 * * * *"; // top of every hour.

/** Only generate a reminder when a subscription crosses one of these thresholds. */
const REMINDER_THRESHOLDS_DAYS = [7, 3, 1, 0] as const;

/**
 * Returns both a plain-English fallback message (for older clients/DB rows
 * and debugging) and structured `metadata` the frontend renders a
 * translated sentence from via i18next interpolation — see
 * `apps/web/src/features/notifications/components/NotificationsList.tsx`.
 */
function notificationFor(
  sub: Subscription,
  days: number,
  type: NotificationType = "renewal_upcoming",
): { message: string; metadata: Record<string, unknown> } {
  if (type === "trial_ending") {
    const message =
      days === 0
        ? `${sub.name}'s trial ends today.`
        : `${sub.name}'s trial ends in ${days} day${days === 1 ? "" : "s"}.`;
    return { message, metadata: { name: sub.name, days } };
  }
  const message =
    days === 0
      ? `${sub.name} renews today (${sub.price} ${sub.currency}).`
      : `${sub.name} renews in ${days} day${days === 1 ? "" : "s"} (${sub.price} ${sub.currency}).`;
  return { message, metadata: { name: sub.name, price: sub.price, currency: sub.currency, days } };
}

/**
 * BullMQ worker for the `reminder-generation` queue. Once an hour it:
 *  1. Rolls `nextRenewalDate` forward by one billing-cycle interval for any
 *     active subscription whose renewal date has already passed, so
 *     recurring subscriptions keep advancing without manual edits.
 *  2. Inserts a deduped `notifications` row for any active subscription
 *     whose (possibly just-advanced) renewal date is exactly 7, 3, 1, or 0
 *     days away.
 *
 * Dedupe strategy: rather than a rolling time window (which would either
 * miss legitimate later thresholds for the same subscription, e.g. the
 * 3-day reminder following the 7-day one, or let the same threshold be
 * re-inserted on every hourly tick), we dedupe on
 * (subscriptionId, type, same calendar day as now). Each threshold can only
 * be "crossed" once per calendar day (nextRenewalDate only changes once a
 * day, via rollover), so this is both sufficient to stop hourly duplicate
 * inserts and precise enough to still allow one notification per distinct
 * threshold crossed on different days.
 */
@Injectable()
@Processor(REMINDER_GENERATION_QUEUE)
export class ReminderGenerationProcessor extends WorkerHost implements OnModuleInit {
  private readonly logger = new Logger(ReminderGenerationProcessor.name);

  constructor(
    @InjectQueue(REMINDER_GENERATION_QUEUE) private readonly queue: Queue,
    @Inject(DRIZZLE) private readonly db: DrizzleDb,
  ) {
    super();
  }

  async onModuleInit(): Promise<void> {
    await this.queue.upsertJobScheduler(
      REPEATABLE_JOB_KEY_ID,
      { pattern: HOURLY_CRON },
      { name: REMINDER_GENERATION_JOB_NAME },
    );
    this.logger.log(`Scheduled hourly reminder-generation job (${HOURLY_CRON})`);
  }

  /** Manual trigger for local dev/testing — runs the job once, immediately. */
  async triggerNow(): Promise<void> {
    await this.generate();
  }

  async process(_job: Job): Promise<void> {
    await this.generate();
  }

  /**
   * Rolls `anchorDate` forward by whole billing-cycle intervals until it's no
   * longer in the past, catching up multiple elapsed cycles at once (e.g. if
   * the hourly job was down for a while). Shared by the active-subscription
   * rollover and the trial-to-active conversion, which both need identical
   * "roll forward until future" semantics.
   */
  private advanceUntilFuture(
    anchorDate: string,
    billingCycle: Subscription["billingCycle"],
    customIntervalDays: number | null,
    today: Date,
  ): string {
    let date = anchorDate;
    while (daysUntil(date, today) < 0) {
      date = advanceByBillingCycle(date, billingCycle, customIntervalDays);
    }
    return date;
  }

  private async generate(): Promise<void> {
    const now = new Date();
    const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

    const subs = await this.db
      .select()
      .from(subscriptions)
      .where(inArray(subscriptions.status, ["active", "trial"]));

    let rolledOver = 0;
    let created = 0;
    let convertedToActive = 0;

    for (const sub of subs) {
      if (sub.status === "active") {
        // Active subscriptions always have a nextRenewalDate (enforced in
        // SubscriptionsService.update()/create()) — this guard is defensive,
        // not an expected steady state.
        if (!sub.nextRenewalDate) {
          this.logger.warn(
            `Subscription ${sub.id} has status "active" but no nextRenewalDate — skipping.`,
          );
          continue;
        }

        // Roll the renewal date forward past any cycles that have already
        // elapsed (handles the job having been down/skipped for a while too).
        const renewalDate = this.advanceUntilFuture(
          sub.nextRenewalDate,
          sub.billingCycle,
          sub.customIntervalDays,
          today,
        );

        if (renewalDate !== sub.nextRenewalDate) {
          await this.db
            .update(subscriptions)
            .set({ nextRenewalDate: renewalDate, updatedAt: new Date() })
            .where(eq(subscriptions.id, sub.id));
          rolledOver += 1;
        }

        const days = daysUntil(renewalDate, today);
        if (!(REMINDER_THRESHOLDS_DAYS as readonly number[]).includes(days)) {
          continue;
        }

        const type: NotificationType = days === 0 ? "renewal_today" : "renewal_upcoming";
        const alreadyNotified = await this.hasNotificationToday(sub.id, type, today);
        if (alreadyNotified) {
          continue;
        }

        await this.db.insert(notifications).values({
          userId: sub.userId,
          subscriptionId: sub.id,
          type,
          ...notificationFor({ ...sub, nextRenewalDate: renewalDate }, days),
        });
        created += 1;
        continue;
      }

      // sub.status === "trial"
      const trialEndDate = sub.trialEndDate;
      if (!trialEndDate) {
        this.logger.warn(
          `Subscription ${sub.id} has status "trial" but no trialEndDate — skipping.`,
        );
        continue;
      }

      const daysLeft = daysUntil(trialEndDate, today);

      if (daysLeft < 0) {
        // The trial period has ended — convert to a normal active
        // subscription and schedule its first real renewal. Uses the same
        // catch-up loop as the active-subscription rollover above, so a
        // trialEndDate that's several cycles in the past (e.g. the job was
        // down for a while) still lands on a future renewal date in one
        // pass, rather than needing a second tick to finish catching up.
        // `trialEndDate` itself is left untouched, remaining the immutable
        // historical record of when the trial ended.
        const nextRenewalDate = this.advanceUntilFuture(
          trialEndDate,
          sub.billingCycle,
          sub.customIntervalDays,
          today,
        );

        // Mirrors the active-subscription rollover above: check whether the
        // freshly-computed renewal date already sits at a reminder
        // threshold, and if so prepare that notification too, so both the
        // status/date change and the notification insert land atomically.
        const postConversionDays = daysUntil(nextRenewalDate, today);
        let pendingNotification:
          | { type: NotificationType; message: string; metadata: Record<string, unknown> }
          | null = null;
        if ((REMINDER_THRESHOLDS_DAYS as readonly number[]).includes(postConversionDays)) {
          const type: NotificationType = postConversionDays === 0 ? "renewal_today" : "renewal_upcoming";
          const alreadyNotified = await this.hasNotificationToday(sub.id, type, today);
          if (!alreadyNotified) {
            pendingNotification = {
              type,
              ...notificationFor({ ...sub, nextRenewalDate }, postConversionDays, type),
            };
          }
        }

        await this.db.transaction(async (tx) => {
          await tx
            .update(subscriptions)
            .set({ status: "active", nextRenewalDate, updatedAt: new Date() })
            .where(and(eq(subscriptions.id, sub.id), eq(subscriptions.status, "trial")));

          if (pendingNotification) {
            await tx.insert(notifications).values({
              userId: sub.userId,
              subscriptionId: sub.id,
              type: pendingNotification.type,
              message: pendingNotification.message,
              metadata: pendingNotification.metadata,
            });
          }
        });

        convertedToActive += 1;
        if (pendingNotification) {
          created += 1;
        }
        continue;
      }

      if (!(REMINDER_THRESHOLDS_DAYS as readonly number[]).includes(daysLeft)) {
        continue;
      }

      const alreadyNotified = await this.hasNotificationToday(sub.id, "trial_ending", today);
      if (alreadyNotified) {
        continue;
      }

      await this.db.insert(notifications).values({
        userId: sub.userId,
        subscriptionId: sub.id,
        type: "trial_ending",
        ...notificationFor(sub, daysLeft, "trial_ending"),
      });
      created += 1;
    }

    this.logger.log(
      `reminder-generation: checked ${subs.length} subscriptions, rolled over ${rolledOver}, converted ${convertedToActive} trials to active, created ${created} notifications`,
    );
  }

  private async hasNotificationToday(
    subscriptionId: string,
    type: NotificationType,
    today: Date,
  ): Promise<boolean> {
    const [existing] = await this.db
      .select({ id: notifications.id })
      .from(notifications)
      .where(
        and(
          eq(notifications.subscriptionId, subscriptionId),
          eq(notifications.type, type),
          gte(notifications.createdAt, today),
        ),
      )
      .limit(1);

    return Boolean(existing);
  }
}
