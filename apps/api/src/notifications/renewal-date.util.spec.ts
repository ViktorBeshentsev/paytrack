import { describe, expect, it } from "vitest";
import { advanceByBillingCycle, daysUntil, formatIsoDate, parseIsoDate } from "./renewal-date.util";

describe("renewal-date.util", () => {
  describe("daysUntil", () => {
    it("returns 0 for today", () => {
      const today = parseIsoDate("2026-08-17");
      expect(daysUntil("2026-08-17", today)).toBe(0);
    });

    it("returns a positive count for a future date", () => {
      const today = parseIsoDate("2026-08-17");
      expect(daysUntil("2026-08-24", today)).toBe(7);
    });

    it("returns a negative count for a past date", () => {
      const today = parseIsoDate("2026-08-17");
      expect(daysUntil("2026-08-16", today)).toBe(-1);
    });
  });

  describe("advanceByBillingCycle", () => {
    it("advances weekly by 7 days", () => {
      expect(advanceByBillingCycle("2026-08-10", "weekly", null)).toBe("2026-08-17");
    });

    it("advances monthly by 1 month", () => {
      expect(advanceByBillingCycle("2026-08-10", "monthly", null)).toBe("2026-09-10");
    });

    it("advances quarterly by 3 months", () => {
      expect(advanceByBillingCycle("2026-08-10", "quarterly", null)).toBe("2026-11-10");
    });

    it("advances yearly by 1 year", () => {
      expect(advanceByBillingCycle("2026-08-10", "yearly", null)).toBe("2027-08-10");
    });

    it("advances custom by customIntervalDays", () => {
      expect(advanceByBillingCycle("2026-08-10", "custom", 45)).toBe("2026-09-24");
    });

    it("falls back to 30 days for custom with no customIntervalDays", () => {
      expect(advanceByBillingCycle("2026-08-10", "custom", null)).toBe("2026-09-09");
    });

    it("handles month-end rollover correctly (monthly)", () => {
      // Jan 31 + 1 month -> JS Date normalizes to Mar 3 (Feb has 28 days in
      // 2026), matching native Date arithmetic semantics.
      expect(advanceByBillingCycle("2026-01-31", "monthly", null)).toBe("2026-03-03");
    });
  });

  describe("formatIsoDate", () => {
    it("round-trips through parseIsoDate", () => {
      expect(formatIsoDate(parseIsoDate("2026-12-25"))).toBe("2026-12-25");
    });
  });
});
