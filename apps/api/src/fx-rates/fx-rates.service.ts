import { Inject, Injectable, Logger, ServiceUnavailableException } from "@nestjs/common";
import { eq } from "drizzle-orm";
import type Redis from "ioredis";
import { DRIZZLE, type DrizzleDb } from "../db/drizzle.module";
import { fxRates } from "../db/schema";
import { REDIS_CLIENT } from "../queue/queue.module";

export const FX_PIVOT_CURRENCY = "EUR";
const CACHE_TTL_SECONDS = 25 * 60 * 60; // 25h: slightly longer than the daily refresh cadence.

function cacheKey(base: string): string {
  return `fx:rates:${base}`;
}

/**
 * Converts amounts between currencies using rates pivoted through EUR (the
 * base frankfurter.app always returns). Reads a Redis-cached rates map first
 * (populated by `FxRateRefreshProcessor`); falls back to the `fx_rates`
 * table if Redis is cold (e.g. right after a deploy, before the first job
 * run/cache write).
 *
 * Note: UAH is a supported app currency (`packages/shared-schemas/src/currencies.ts`)
 * that frankfurter.app never returns a rate for (it mirrors ECB reference
 * rates, which don't include UAH) — `FxRateRefreshProcessor` covers this by
 * additionally pulling UAH's rate from the National Bank of Ukraine
 * (`NbuClient`) and merging it into the same EUR-pivoted map, so UAH
 * conversion works transparently here like any other currency. The
 * "missing rate" path below is a best-effort fallback for when that NBU
 * fetch itself failed on the last refresh cycle, not an expected steady
 * state for UAH specifically.
 */
@Injectable()
export class FxRatesService {
  private readonly logger = new Logger(FxRatesService.name);

  constructor(
    @Inject(DRIZZLE) private readonly db: DrizzleDb,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {}

  async cacheRates(base: string, rates: Record<string, number>): Promise<void> {
    await this.redis.set(cacheKey(base), JSON.stringify(rates), "EX", CACHE_TTL_SECONDS);
  }

  private async getRatesMap(base: string): Promise<Record<string, number>> {
    const cached = await this.redis.get(cacheKey(base));
    if (cached) {
      return JSON.parse(cached) as Record<string, number>;
    }

    this.logger.warn(`FX rate cache miss for base ${base}; falling back to DB`);
    const rows = await this.db.select().from(fxRates).where(eq(fxRates.baseCurrency, base));
    if (rows.length === 0) {
      throw new ServiceUnavailableException(
        "FX rates are not available yet; the refresh job may not have run.",
      );
    }

    const map: Record<string, number> = { [base]: 1 };
    for (const row of rows) {
      map[row.quoteCurrency] = Number(row.rate);
    }

    // Warm the cache so the next call doesn't hit the DB again.
    await this.cacheRates(base, map);
    return map;
  }

  async convert(amount: number, from: string, to: string): Promise<number> {
    if (from === to) {
      return amount;
    }

    const rates = await this.getRatesMap(FX_PIVOT_CURRENCY);
    const rateFrom = rates[from];
    const rateTo = rates[to];
    if (rateFrom === undefined || rateTo === undefined) {
      throw new ServiceUnavailableException(
        `No FX rate available for ${from} or ${to} relative to ${FX_PIVOT_CURRENCY}`,
      );
    }

    // amount_in_EUR = amount / rateFrom; amount_in_to = amount_in_EUR * rateTo.
    return (amount / rateFrom) * rateTo;
  }
}
