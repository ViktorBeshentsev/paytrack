import type { Subscription } from "../db/schema";

/**
 * Parses a "YYYY-MM-DD" date-column string into a UTC midnight `Date`,
 * matching the Drizzle `date` column's string mode used by `subscriptions`.
 * Using UTC (rather than the server's local timezone) keeps day-difference
 * math exact regardless of where the process runs.
 */
export function parseIsoDate(value: string): Date {
  const parts = value.split("-").map(Number);
  const year = parts[0] ?? 1970;
  const month = parts[1] ?? 1;
  const day = parts[2] ?? 1;
  return new Date(Date.UTC(year, month - 1, day));
}

export function formatIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Whole number of days from `today` to `target` (negative if `target` is in the past). */
export function daysUntil(target: string, today: Date): number {
  const targetDate = parseIsoDate(target);
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.round((targetDate.getTime() - today.getTime()) / msPerDay);
}

/**
 * Rolls `nextRenewalDate` forward by exactly one billing-cycle interval.
 * Called once a renewal date has passed for a still-active subscription so
 * recurring subscriptions auto-advance without manual edits.
 */
export function advanceByBillingCycle(
  dateStr: string,
  billingCycle: Subscription["billingCycle"],
  customIntervalDays: number | null,
): string {
  const date = parseIsoDate(dateStr);

  switch (billingCycle) {
    case "weekly":
      date.setUTCDate(date.getUTCDate() + 7);
      break;
    case "monthly":
      date.setUTCMonth(date.getUTCMonth() + 1);
      break;
    case "quarterly":
      date.setUTCMonth(date.getUTCMonth() + 3);
      break;
    case "yearly":
      date.setUTCFullYear(date.getUTCFullYear() + 1);
      break;
    case "custom":
      date.setUTCDate(date.getUTCDate() + (customIntervalDays ?? 30));
      break;
  }

  return formatIsoDate(date);
}
