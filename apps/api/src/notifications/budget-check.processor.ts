import { Inject, Injectable, Logger, type OnModuleInit } from "@nestjs/common";
import { InjectQueue, Processor, WorkerHost } from "@nestjs/bullmq";
import type { Job, Queue } from "bullmq";
import { and, eq, gte, isNotNull } from "drizzle-orm";
import { DRIZZLE, type DrizzleDb } from "../db/drizzle.module";
import { notifications, user } from "../db/schema";
import { DashboardService } from "../dashboard/dashboard.service";

export const BUDGET_CHECK_QUEUE = "budget-check";
export const BUDGET_CHECK_JOB_NAME = "check";
const REPEATABLE_JOB_KEY_ID = "budget-check-hourly";
const HOURLY_CRON = "0 * * * *"; // top of every hour.

function formatMoney(amount: number, currency: string): string {
  return `${amount.toFixed(2)} ${currency}`;
}

/**
 * BullMQ worker for the `budget-check` queue. Once an hour it checks every
 * user who has set a `monthlyBudget` and, if their current total
 * monthly-equivalent spend (the same FX-converted figure the dashboard
 * shows, from `DashboardService.getSummary()`) has reached or exceeded that
 * budget, inserts a deduped `budget_exceeded` notification.
 *
 * Unlike `ReminderGenerationProcessor`'s per-subscription notifications,
 * this is a user-level check — there's no single subscription to attach the
 * notification to, so `subscriptionId` is left `null` (see
 * `db/schema/notifications.schema.ts`).
 *
 * Dedupe strategy: one `budget_exceeded` notification per user per calendar
 * day, regardless of how many times spend re-crosses the budget that day —
 * mirrors the reminder processor's "one per calendar day" dedupe, just
 * scoped by (userId, type) instead of (subscriptionId, type).
 */
@Injectable()
@Processor(BUDGET_CHECK_QUEUE)
export class BudgetCheckProcessor extends WorkerHost implements OnModuleInit {
  private readonly logger = new Logger(BudgetCheckProcessor.name);

  constructor(
    @InjectQueue(BUDGET_CHECK_QUEUE) private readonly queue: Queue,
    @Inject(DRIZZLE) private readonly db: DrizzleDb,
    private readonly dashboardService: DashboardService,
  ) {
    super();
  }

  async onModuleInit(): Promise<void> {
    await this.queue.upsertJobScheduler(
      REPEATABLE_JOB_KEY_ID,
      { pattern: HOURLY_CRON },
      { name: BUDGET_CHECK_JOB_NAME },
    );
    this.logger.log(`Scheduled hourly budget-check job (${HOURLY_CRON})`);
  }

  /** Manual trigger for local dev/testing — runs the job once, immediately. */
  async triggerNow(): Promise<void> {
    await this.check();
  }

  async process(_job: Job): Promise<void> {
    await this.check();
  }

  private async check(): Promise<void> {
    const now = new Date();
    const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

    const usersWithBudget = await this.db
      .select({ id: user.id, monthlyBudget: user.monthlyBudget })
      .from(user)
      .where(isNotNull(user.monthlyBudget));

    let created = 0;

    for (const row of usersWithBudget) {
      if (row.monthlyBudget === null) continue;
      const budget = Number(row.monthlyBudget);

      const summary = await this.dashboardService.getSummary(row.id);
      if (summary.totalMonthlySpend < budget) {
        continue;
      }

      const alreadyNotified = await this.hasNotificationToday(row.id, today);
      if (alreadyNotified) {
        continue;
      }

      await this.db.insert(notifications).values({
        userId: row.id,
        subscriptionId: null,
        type: "budget_exceeded",
        message: `Your monthly spend of ${formatMoney(summary.totalMonthlySpend, summary.baseCurrency)} has reached your ${formatMoney(budget, summary.baseCurrency)} budget.`,
        // Captured at creation time, not re-derived later — spend/budget
        // are point-in-time values that can drift from what triggered this
        // notification (see NotificationsList.tsx, which renders a
        // translated sentence from these instead of the English `message`).
        metadata: { spend: summary.totalMonthlySpend, budget, currency: summary.baseCurrency },
      });
      created += 1;
    }

    this.logger.log(
      `budget-check: checked ${usersWithBudget.length} users with a budget set, created ${created} notifications`,
    );
  }

  private async hasNotificationToday(userId: string, today: Date): Promise<boolean> {
    const [existing] = await this.db
      .select({ id: notifications.id })
      .from(notifications)
      .where(
        and(
          eq(notifications.userId, userId),
          eq(notifications.type, "budget_exceeded"),
          gte(notifications.createdAt, today),
        ),
      )
      .limit(1);

    return Boolean(existing);
  }
}
