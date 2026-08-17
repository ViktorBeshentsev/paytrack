import { Inject, Injectable, Logger, type OnModuleInit } from "@nestjs/common";
import { InjectQueue, Processor, WorkerHost } from "@nestjs/bullmq";
import type { Job, Queue } from "bullmq";
import { and, eq, gte } from "drizzle-orm";
import { DRIZZLE, type DrizzleDb } from "../db/drizzle.module";
import { notifications, subscriptions, type Subscription } from "../db/schema";
import { advanceByBillingCycle, daysUntil } from "./renewal-date.util";

type NotificationType = "renewal_upcoming" | "renewal_today";

export const REMINDER_GENERATION_QUEUE = "reminder-generation";
export const REMINDER_GENERATION_JOB_NAME = "generate";
const REPEATABLE_JOB_KEY_ID = "reminder-generation-hourly";
const HOURLY_CRON = "0 * * * *"; // top of every hour.

/** Only generate a reminder when a subscription crosses one of these thresholds. */
const REMINDER_THRESHOLDS_DAYS = [7, 3, 1, 0] as const;

function messageFor(sub: Subscription, days: number): string {
  if (days === 0) {
    return `${sub.name} renews today (${sub.price} ${sub.currency}).`;
  }
  return `${sub.name} renews in ${days} day${days === 1 ? "" : "s"} (${sub.price} ${sub.currency}).`;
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

  private async generate(): Promise<void> {
    const now = new Date();
    const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

    const activeSubs = await this.db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.status, "active"));

    let rolledOver = 0;
    let created = 0;

    for (const sub of activeSubs) {
      let renewalDate = sub.nextRenewalDate;

      // Roll the renewal date forward past any cycles that have already
      // elapsed (handles the job having been down/skipped for a while too).
      while (daysUntil(renewalDate, today) < 0) {
        renewalDate = advanceByBillingCycle(renewalDate, sub.billingCycle, sub.customIntervalDays);
      }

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

      const type = days === 0 ? "renewal_today" : "renewal_upcoming";
      const alreadyNotified = await this.hasNotificationToday(sub.id, type, today);
      if (alreadyNotified) {
        continue;
      }

      await this.db.insert(notifications).values({
        userId: sub.userId,
        subscriptionId: sub.id,
        type,
        message: messageFor({ ...sub, nextRenewalDate: renewalDate }, days),
      });
      created += 1;
    }

    this.logger.log(
      `reminder-generation: checked ${activeSubs.length} active subscriptions, rolled over ${rolledOver}, created ${created} notifications`,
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
