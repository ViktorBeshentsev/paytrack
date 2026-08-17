import { ServiceUnavailableException } from "@nestjs/common";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DrizzleDb } from "../db/drizzle.module";
import { FxRatesService } from "./fx-rates.service";

/**
 * Chainable mock in the same style as `subscriptions.service.spec.ts` —
 * `select().from().where()` resolves to `result`.
 */
function chainable(result: unknown) {
  const obj: Record<string, unknown> = {
    from: () => obj,
    where: () => obj,
    then: (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) =>
      Promise.resolve(result).then(resolve, reject),
  };
  return obj;
}

function makeFxRateRow(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: "rate-1",
    baseCurrency: "EUR",
    quoteCurrency: "USD",
    rate: "1.1",
    fetchedAt: new Date(),
    ...overrides,
  };
}

describe("FxRatesService", () => {
  let db: { select: ReturnType<typeof vi.fn> };
  let redis: { get: ReturnType<typeof vi.fn>; set: ReturnType<typeof vi.fn> };
  let service: FxRatesService;

  beforeEach(() => {
    db = { select: vi.fn() };
    redis = { get: vi.fn(), set: vi.fn() };
    service = new FxRatesService(db as unknown as DrizzleDb, redis as unknown as never);
  });

  describe("convert", () => {
    it("returns the amount unchanged for a same-currency conversion (no rate lookup)", async () => {
      const result = await service.convert(42.5, "USD", "USD");

      expect(result).toBe(42.5);
      expect(redis.get).not.toHaveBeenCalled();
      expect(db.select).not.toHaveBeenCalled();
    });

    it("converts cross-currency using the cached EUR-pivoted rates map", async () => {
      redis.get.mockResolvedValue(JSON.stringify({ EUR: 1, USD: 1.1, GBP: 0.85 }));

      // 110 USD -> EUR -> GBP: (110 / 1.1) * 0.85 = 85
      const result = await service.convert(110, "USD", "GBP");

      expect(result).toBeCloseTo(85);
      expect(db.select).not.toHaveBeenCalled();
    });

    it("falls back to the fx_rates table on a Redis cache miss, then warms the cache", async () => {
      redis.get.mockResolvedValue(null);
      db.select.mockReturnValue(
        chainable([makeFxRateRow({ quoteCurrency: "USD", rate: "1.1" })]),
      );

      const result = await service.convert(11, "EUR", "USD");

      expect(result).toBeCloseTo(12.1);
      expect(db.select).toHaveBeenCalledTimes(1);
      expect(redis.set).toHaveBeenCalledWith(
        "fx:rates:EUR",
        JSON.stringify({ EUR: 1, USD: 1.1 }),
        "EX",
        expect.any(Number),
      );
    });

    it("throws ServiceUnavailableException when no rates exist in Redis or the DB", async () => {
      redis.get.mockResolvedValue(null);
      db.select.mockReturnValue(chainable([]));

      await expect(service.convert(10, "EUR", "USD")).rejects.toThrow(
        ServiceUnavailableException,
      );
    });

    it("throws ServiceUnavailableException when the rates map is missing one of the requested currencies", async () => {
      redis.get.mockResolvedValue(JSON.stringify({ EUR: 1, USD: 1.1 }));

      await expect(service.convert(10, "USD", "JPY")).rejects.toThrow(
        ServiceUnavailableException,
      );
    });
  });

  describe("cacheRates", () => {
    it("writes the rates map to Redis with the expected TTL", async () => {
      await service.cacheRates("EUR", { EUR: 1, USD: 1.1 });

      expect(redis.set).toHaveBeenCalledWith(
        "fx:rates:EUR",
        JSON.stringify({ EUR: 1, USD: 1.1 }),
        "EX",
        expect.any(Number),
      );
    });
  });
});
