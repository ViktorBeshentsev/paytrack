import { Inject, Injectable, Logger } from "@nestjs/common";
import { and, eq, inArray } from "drizzle-orm";
import { DRIZZLE, type DrizzleDb } from "../db/drizzle.module";
import { knownServices, subscriptions, user, type Subscription } from "../db/schema";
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

export interface UpcomingRenewal {
  id: string;
  name: string;
  price: number;
  currency: string;
  /** `null` when the currency has no available FX rate (see `convertOrZero`'s doc) — omit the conversion rather than showing a fabricated 0. */
  convertedPrice: number | null;
  billingCycle: Subscription["billingCycle"];
  nextRenewalDate: string;
  category: string;
}

export interface DuplicateSubscriptionMember {
  id: string;
  name: string;
  price: number;
  currency: string;
  billingCycle: Subscription["billingCycle"];
}

export interface DuplicateSubscriptionGroup {
  /** Matched known-service id, or `null` when grouped by name+category fallback. */
  knownServiceId: string | null;
  /** The known service's canonical name, or the (first-seen) subscription name when unmatched. */
  label: string;
  category: string;
  subscriptions: DuplicateSubscriptionMember[];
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
  private readonly logger = new Logger(DashboardService.name);

  constructor(
    @Inject(DRIZZLE) private readonly db: DrizzleDb,
    private readonly fxRatesService: FxRatesService,
  ) {}

  /**
   * Wraps `FxRatesService.convert()` so one subscription's unconvertible
   * currency (e.g. UAH, which the FX provider doesn't publish a rate for —
   * see `FxRatesService`'s class doc) can't take down an entire dashboard
   * aggregate. Without this, `Promise.all(active.map(monthlyEquivalent))`
   * rejects as soon as any single subscription's conversion fails, turning
   * one unsupported-currency subscription into a 503 for the user's whole
   * dashboard (summary, both charts, upcoming renewals) — confirmed via a
   * real 503 across all four endpoints from just one UAH subscription.
   * Falls back to 0 (excluded from the total, not a fabricated rate) rather
   * than a fake converted amount — consistent with "never silently convert
   * currencies" (rules/domain.md): this doesn't invent a rate, it omits
   * what can't be converted and logs why.
   */
  private async convertOrZero(amount: number, from: string, to: string): Promise<number> {
    try {
      return await this.fxRatesService.convert(amount, from, to);
    } catch (error) {
      this.logger.warn(
        `Could not convert ${from} to ${to} for a dashboard aggregate; treating as 0. ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      return 0;
    }
  }

  /**
   * Like `convertOrZero`, but for a single line-item display (upcoming
   * renewals) rather than a summed aggregate — `null` on failure so the
   * frontend can omit the conversion instead of rendering a fabricated
   * "(0.00 USD)" next to a real price.
   */
  private async tryConvert(amount: number, from: string, to: string): Promise<number | null> {
    try {
      return await this.fxRatesService.convert(amount, from, to);
    } catch (error) {
      this.logger.warn(
        `Could not convert ${from} to ${to} for an upcoming renewal; omitting the converted price. ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      return null;
    }
  }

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

  /**
   * Candidate set for duplicate detection: unlike spend aggregates (which
   * exclude `trial` because a trial isn't yet billed spend), a duplicate
   * subscription is still a duplicate while one copy is on a free trial —
   * e.g. the user already pays for Netflix and just started a second trial
   * of it. So this scopes to `active` + `trial`, deliberately not reusing
   * `getActiveSubscriptions()`.
   */
  private async getDuplicateCandidateSubscriptions(userId: string): Promise<Subscription[]> {
    return this.db
      .select()
      .from(subscriptions)
      .where(
        and(eq(subscriptions.userId, userId), inArray(subscriptions.status, ["active", "trial"])),
      );
  }

  /** Converts a subscription's price to `baseCurrency` and normalizes it to a monthly equivalent. */
  private async monthlyEquivalent(sub: Subscription, baseCurrency: string): Promise<number> {
    const converted = await this.convertOrZero(Number(sub.price), sub.currency, baseCurrency);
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

  async getUpcomingRenewals(userId: string, days: number): Promise<UpcomingRenewal[]> {
    const baseCurrency = await this.getBaseCurrency(userId);
    const active = await this.getActiveSubscriptions(userId);

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const cutoff = new Date(today);
    cutoff.setDate(cutoff.getDate() + days);

    // `active` is scoped to status "active" only, which always has a
    // nextRenewalDate (enforced in SubscriptionsService.update()/create()).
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
        convertedPrice: await this.tryConvert(Number(sub.price), sub.currency, baseCurrency),
        billingCycle: sub.billingCycle,
        nextRenewalDate: sub.nextRenewalDate as string,
        category: sub.category,
      })),
    );

    return results.sort((a, b) => a.nextRenewalDate.localeCompare(b.nextRenewalDate));
  }

  /**
   * Detects likely duplicate subscriptions: two or more of the user's
   * active/trial subscriptions that resolve to the same known service (see
   * `KnownServicesService` / the `known_services` catalog), matched by
   * case-insensitive exact name — reusing that catalog rather than adding
   * new fuzzy-matching logic. Subscriptions whose name doesn't match any
   * known service fall back to grouping by normalized (trimmed,
   * case-insensitive) name + category, so two independently-typed "Netflix"
   * entries still group even before/without a catalog entry existing.
   * Groups of size 1 (no duplicate found) are dropped from the result.
   */
  async getDuplicateSubscriptions(userId: string): Promise<DuplicateSubscriptionGroup[]> {
    const candidates = await this.getDuplicateCandidateSubscriptions(userId);
    if (candidates.length === 0) {
      return [];
    }

    const catalog = await this.db.select().from(knownServices);
    const catalogByLowerName = new Map(catalog.map((row) => [row.name.trim().toLowerCase(), row]));

    const groups = new Map<string, DuplicateSubscriptionGroup>();

    for (const sub of candidates) {
      const normalizedName = sub.name.trim().toLowerCase();
      const matched = catalogByLowerName.get(normalizedName);
      const groupKey = matched
        ? `known:${matched.id}`
        : `fallback:${normalizedName}|${sub.category.trim().toLowerCase()}`;

      const member: DuplicateSubscriptionMember = {
        id: sub.id,
        name: sub.name,
        price: Number(sub.price),
        currency: sub.currency,
        billingCycle: sub.billingCycle,
      };

      const existing = groups.get(groupKey);
      if (existing) {
        existing.subscriptions.push(member);
      } else {
        groups.set(groupKey, {
          knownServiceId: matched?.id ?? null,
          label: matched?.name ?? sub.name,
          category: matched?.category ?? sub.category,
          subscriptions: [member],
        });
      }
    }

    return [...groups.values()]
      .filter((group) => group.subscriptions.length > 1)
      .sort((a, b) => b.subscriptions.length - a.subscriptions.length);
  }
}
