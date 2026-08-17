import { Inject, Injectable, Logger, type OnModuleInit } from "@nestjs/common";
import { InjectQueue, Processor, WorkerHost } from "@nestjs/bullmq";
import type { Job, Queue } from "bullmq";
import { DRIZZLE, type DrizzleDb } from "../db/drizzle.module";
import { fxRates } from "../db/schema";
import { FrankfurterClient } from "./frankfurter.client";
import { FX_PIVOT_CURRENCY, FxRatesService } from "./fx-rates.service";

export const FX_RATE_REFRESH_QUEUE = "fx-rate-refresh";
export const FX_RATE_REFRESH_JOB_NAME = "refresh";
const REPEATABLE_JOB_KEY_ID = "fx-rate-refresh-daily";
const DAILY_CRON = "0 3 * * *"; // 03:00 every day.

/**
 * BullMQ worker for the `fx-rate-refresh` queue: fetches the latest
 * frankfurter.app rates (pivoted through EUR), upserts them into `fx_rates`,
 * and refreshes the Redis cache that `FxRatesService.convert()` reads.
 */
@Injectable()
@Processor(FX_RATE_REFRESH_QUEUE)
export class FxRateRefreshProcessor extends WorkerHost implements OnModuleInit {
  private readonly logger = new Logger(FxRateRefreshProcessor.name);

  constructor(
    @InjectQueue(FX_RATE_REFRESH_QUEUE) private readonly queue: Queue,
    @Inject(DRIZZLE) private readonly db: DrizzleDb,
    private readonly frankfurter: FrankfurterClient,
    private readonly fxRatesService: FxRatesService,
  ) {
    super();
  }

  /**
   * Registers the daily job scheduler on boot. `upsertJobScheduler` is
   * inherently idempotent — keyed by `REPEATABLE_JOB_KEY_ID`, it creates the
   * scheduler once and updates it in place on subsequent calls (e.g. app
   * restarts), so this never duplicates the daily schedule.
   */
  async onModuleInit(): Promise<void> {
    await this.queue.upsertJobScheduler(
      REPEATABLE_JOB_KEY_ID,
      { pattern: DAILY_CRON },
      {
        name: FX_RATE_REFRESH_JOB_NAME,
        opts: {
          attempts: 3,
          backoff: { type: "exponential", delay: 5_000 },
        },
      },
    );
    this.logger.log(`Scheduled daily fx-rate-refresh job (${DAILY_CRON})`);
  }

  /** Manual trigger for local dev/testing — runs the refresh once, immediately. */
  async triggerNow(): Promise<void> {
    await this.refresh();
  }

  async process(_job: Job): Promise<void> {
    await this.refresh();
  }

  private async refresh(): Promise<void> {
    const { base, rates } = await this.frankfurter.fetchLatest(FX_PIVOT_CURRENCY);
    const fullMap: Record<string, number> = { [base]: 1, ...rates };

    for (const [quoteCurrency, rate] of Object.entries(fullMap)) {
      await this.db
        .insert(fxRates)
        .values({
          baseCurrency: base,
          quoteCurrency,
          rate: rate.toString(),
          fetchedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [fxRates.baseCurrency, fxRates.quoteCurrency],
          set: { rate: rate.toString(), fetchedAt: new Date() },
        });
    }

    await this.fxRatesService.cacheRates(base, fullMap);
    this.logger.log(`fx-rate-refresh: upserted ${Object.keys(fullMap).length} rates for base ${base}`);
  }
}
