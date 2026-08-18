import { Inject, Injectable } from "@nestjs/common";
import { and, eq } from "drizzle-orm";
import { DRIZZLE, type DrizzleDb } from "../db/drizzle.module";
import { subscriptions, user, type Subscription } from "../db/schema";
import { FxRatesService } from "../fx-rates/fx-rates.service";

export interface DashboardSummary {
  totalMonthlySpend: number;
  baseCurrency: string;
  activeSubscriptionCount: number;
}

export interface SpendOverTimePoint {
  month: string; // "YYYY-MM"
  totalMonthlySpend: number;
}

export interface SpendByCategoryEntry {
  category: string;
  totalSpend: number;
}

export interface SpendByBillingCycleEntry {
  billingCycle: Subscription["billingCycle"];
  totalSpend: number;
}

export interface UpcomingRenewal {
  id: string;
  name: string;
  price: number;
  currency: string;
  convertedPrice: number;
  billingCycle: Subscription["billingCycle"];
  nextRenewalDate: string;
  category: string;
}

/**
 * Monthly-equivalent multiplier for each billing cycle, used to normalize
 * subscriptions of different cadences onto a common "spend per month"
 * basis. This is an approximation (e.g. weekly * 4.345 ~= average weeks per
 * month) — good enough for dashboard aggregates, not for exact accounting.
 */
function monthlyMultiplier(sub: Pick<Subscription, "billingCycle" | "customIntervalDays">): number {
  switch (sub.billingCycle) {
    case "weekly":
      return 4.345;
    case "monthly":
      return 1;
    case "quarterly":
      return 1 / 3;
    case "yearly":
      return 1 / 12;
    case "custom": {
      const days = sub.customIntervalDays ?? 30;
      return 30 / days;
    }
    default:
      return 1;
  }
}

@Injectable()
export class DashboardService {
  constructor(
    @Inject(DRIZZLE) private readonly db: DrizzleDb,
    private readonly fxRatesService: FxRatesService,
  ) {}

  private async getBaseCurrency(userId: string): Promise<string> {
    const [row] = await this.db
      .select({ baseCurrency: user.baseCurrency })
      .from(user)
      .where(eq(user.id, userId))
      .limit(1);
    return row?.baseCurrency ?? "USD";
  }

  private async getActiveSubscriptions(userId: string): Promise<Subscription[]> {
    return this.db
      .select()
      .from(subscriptions)
      .where(and(eq(subscriptions.userId, userId), eq(subscriptions.status, "active")));
  }

  /** Converts a subscription's price to `baseCurrency` and normalizes it to a monthly equivalent. */
  private async monthlyEquivalent(sub: Subscription, baseCurrency: string): Promise<number> {
    const converted = await this.fxRatesService.convert(
      Number(sub.price),
      sub.currency,
      baseCurrency,
    );
    return converted * monthlyMultiplier(sub);
  }

  async getSummary(userId: string): Promise<DashboardSummary> {
    const baseCurrency = await this.getBaseCurrency(userId);
    const active = await this.getActiveSubscriptions(userId);

    const monthlyAmounts = await Promise.all(
      active.map((sub) => this.monthlyEquivalent(sub, baseCurrency)),
    );
    const totalMonthlySpend = monthlyAmounts.reduce((sum, amount) => sum + amount, 0);

    return {
      totalMonthlySpend,
      baseCurrency,
      activeSubscriptionCount: active.length,
    };
  }

  /**
   * MVP simplification: there's no historical price-change tracking, so
   * this projects the *current* active subscriptions' monthly-equivalent
   * cost across each of the trailing N months rather than reconstructing
   * what was actually active/priced in the past.
   */
  async getSpendOverTime(userId: string, months: number): Promise<SpendOverTimePoint[]> {
    const baseCurrency = await this.getBaseCurrency(userId);
    const active = await this.getActiveSubscriptions(userId);

    const monthlyAmounts = await Promise.all(
      active.map((sub) => this.monthlyEquivalent(sub, baseCurrency)),
    );
    const totalMonthlySpend = monthlyAmounts.reduce((sum, amount) => sum + amount, 0);

    const now = new Date();
    const points: SpendOverTimePoint[] = [];
    for (let i = months - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const month = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      points.push({ month, totalMonthlySpend });
    }
    return points;
  }

  /**
   * `months` scales each category's monthly-equivalent cost into a
   * projected total over that period (e.g. months=6 -> "what you're on
   * track to spend on each category over the next 6 months"), so the
   * dashboard's period selector actually changes the values shown —
   * unlike `getSpendOverTime`, whose "months" only affects how many
   * (identical) x-axis points are drawn, this doesn't reconstruct real
   * historical spend either, it's still a projection from current
   * active subscriptions.
   */
  async getSpendByCategory(userId: string, months: number): Promise<SpendByCategoryEntry[]> {
    const baseCurrency = await this.getBaseCurrency(userId);
    const active = await this.getActiveSubscriptions(userId);

    const totals = new Map<string, number>();
    for (const sub of active) {
      const amount = await this.monthlyEquivalent(sub, baseCurrency);
      totals.set(sub.category, (totals.get(sub.category) ?? 0) + amount);
    }

    return [...totals.entries()]
      .map(([category, monthlyTotal]) => ({ category, totalSpend: monthlyTotal * months }))
      .sort((a, b) => b.totalSpend - a.totalSpend);
  }

  /**
   * Same projection semantics as `getSpendByCategory`, grouped by
   * `billingCycle` instead of `category`.
   */
  async getSpendByBillingCycle(userId: string, months: number): Promise<SpendByBillingCycleEntry[]> {
    const baseCurrency = await this.getBaseCurrency(userId);
    const active = await this.getActiveSubscriptions(userId);

    const totals = new Map<Subscription["billingCycle"], number>();
    for (const sub of active) {
      const amount = await this.monthlyEquivalent(sub, baseCurrency);
      totals.set(sub.billingCycle, (totals.get(sub.billingCycle) ?? 0) + amount);
    }

    return [...totals.entries()]
      .map(([billingCycle, monthlyTotal]) => ({ billingCycle, totalSpend: monthlyTotal * months }))
      .sort((a, b) => b.totalSpend - a.totalSpend);
  }

  async getUpcomingRenewals(userId: string, days: number): Promise<UpcomingRenewal[]> {
    const baseCurrency = await this.getBaseCurrency(userId);
    const active = await this.getActiveSubscriptions(userId);

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const cutoff = new Date(today);
    cutoff.setDate(cutoff.getDate() + days);

    const withinWindow = active.filter((sub) => {
      const renewal = new Date(`${sub.nextRenewalDate}T00:00:00`);
      return renewal >= today && renewal <= cutoff;
    });

    const results = await Promise.all(
      withinWindow.map(async (sub) => ({
        id: sub.id,
        name: sub.name,
        price: Number(sub.price),
        currency: sub.currency,
        convertedPrice: await this.fxRatesService.convert(Number(sub.price), sub.currency, baseCurrency),
        billingCycle: sub.billingCycle,
        nextRenewalDate: sub.nextRenewalDate,
        category: sub.category,
      })),
    );

    return results.sort((a, b) => a.nextRenewalDate.localeCompare(b.nextRenewalDate));
  }
}
