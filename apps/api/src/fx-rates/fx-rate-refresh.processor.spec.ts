import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DrizzleDb } from "../db/drizzle.module";
import { FxRateRefreshProcessor } from "./fx-rate-refresh.processor";
import type { FrankfurterClient } from "./frankfurter.client";
import type { FxRatesService } from "./fx-rates.service";
import type { NbuClient } from "./nbu.client";

/**
 * Chainable mock for the `insert().values().onConflictDoUpdate()` upsert
 * pattern — same chainable-mock style as `subscriptions.service.spec.ts`,
 * extended with `onConflictDoUpdate` and recording every upserted row.
 */
function makeDb() {
  const upserted: unknown[] = [];

  function chainable() {
    const obj: Record<string, unknown> = {
      values: (values: unknown) => {
        upserted.push(values);
        return obj;
      },
      onConflictDoUpdate: () => Promise.resolve(undefined),
    };
    return obj;
  }

  return {
    db: { insert: vi.fn(() => chainable()) },
    upserted,
  };
}

describe("FxRateRefreshProcessor", () => {
  let queue: { upsertJobScheduler: ReturnType<typeof vi.fn> };
  let frankfurter: { fetchLatest: ReturnType<typeof vi.fn> };
  let nbu: { fetchRate: ReturnType<typeof vi.fn> };
  let fxRatesService: { cacheRates: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    queue = { upsertJobScheduler: vi.fn().mockResolvedValue(undefined) };
    frankfurter = {
      fetchLatest: vi.fn().mockResolvedValue({
        amount: 1,
        base: "EUR",
        date: "2026-08-17",
        rates: { USD: 1.1, GBP: 0.85 },
      }),
    };
    nbu = { fetchRate: vi.fn().mockResolvedValue(52.13) };
    fxRatesService = { cacheRates: vi.fn().mockResolvedValue(undefined) };
  });

  function makeProcessor(db: unknown) {
    return new FxRateRefreshProcessor(
      queue as unknown as never,
      db as DrizzleDb,
      frankfurter as unknown as FrankfurterClient,
      nbu as unknown as NbuClient,
      fxRatesService as unknown as FxRatesService,
    );
  }

  describe("onModuleInit", () => {
    it("registers the daily job scheduler idempotently via upsertJobScheduler", async () => {
      const { db } = makeDb();
      const processor = makeProcessor(db);

      await processor.onModuleInit();

      expect(queue.upsertJobScheduler).toHaveBeenCalledTimes(1);
      const [key, repeatOpts, jobOpts] = queue.upsertJobScheduler.mock.calls[0] ?? [];
      expect(key).toBe("fx-rate-refresh-daily");
      expect(repeatOpts).toEqual({ pattern: "0 3 * * *" });
      expect(jobOpts).toMatchObject({
        name: "refresh",
        opts: { attempts: 3, backoff: { type: "exponential", delay: 5_000 } },
      });
    });
  });

  describe("refresh (via triggerNow/process)", () => {
    it("fetches latest rates, merges in the NBU-sourced UAH rate, upserts each quote currency plus the base (rate 1), and warms the cache", async () => {
      const { db, upserted } = makeDb();
      const processor = makeProcessor(db);

      await processor.triggerNow();

      expect(nbu.fetchRate).toHaveBeenCalledWith("EUR");
      expect(db.insert).toHaveBeenCalledTimes(4); // EUR (base) + USD + GBP + UAH
      expect(upserted).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ baseCurrency: "EUR", quoteCurrency: "EUR", rate: "1" }),
          expect.objectContaining({ baseCurrency: "EUR", quoteCurrency: "USD", rate: "1.1" }),
          expect.objectContaining({ baseCurrency: "EUR", quoteCurrency: "GBP", rate: "0.85" }),
          expect.objectContaining({ baseCurrency: "EUR", quoteCurrency: "UAH", rate: "52.13" }),
        ]),
      );
      expect(fxRatesService.cacheRates).toHaveBeenCalledWith("EUR", {
        EUR: 1,
        USD: 1.1,
        GBP: 0.85,
        UAH: 52.13,
      });
    });

    it("process(job) drives the same refresh logic as triggerNow", async () => {
      const { db } = makeDb();
      const processor = makeProcessor(db);

      await processor.process({} as never);

      expect(db.insert).toHaveBeenCalledTimes(4);
      expect(fxRatesService.cacheRates).toHaveBeenCalledTimes(1);
    });

    it("propagates a frankfurter.app fetch failure without upserting or caching anything", async () => {
      const { db } = makeDb();
      frankfurter.fetchLatest.mockRejectedValue(new Error("frankfurter.app request failed: 500"));
      const processor = makeProcessor(db);

      await expect(processor.triggerNow()).rejects.toThrow("frankfurter.app request failed");

      expect(db.insert).not.toHaveBeenCalled();
      expect(fxRatesService.cacheRates).not.toHaveBeenCalled();
    });

    it("continues the refresh without UAH when the NBU fetch fails, rather than failing the whole cycle", async () => {
      const { db, upserted } = makeDb();
      nbu.fetchRate.mockRejectedValue(new Error("NBU exchange rate request failed: 503"));
      const processor = makeProcessor(db);

      await processor.triggerNow();

      expect(db.insert).toHaveBeenCalledTimes(3); // EUR (base) + USD + GBP, no UAH
      expect(upserted).not.toEqual(
        expect.arrayContaining([expect.objectContaining({ quoteCurrency: "UAH" })]),
      );
      expect(fxRatesService.cacheRates).toHaveBeenCalledWith("EUR", {
        EUR: 1,
        USD: 1.1,
        GBP: 0.85,
      });
    });
  });
});
