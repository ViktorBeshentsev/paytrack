/** Mirrors `apps/api/src/dashboard/dashboard.service.ts`'s response shapes. */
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
  /** `null` when the currency has no available FX rate — omit the conversion rather than showing a fabricated 0. */
  convertedPrice: number | null;
  billingCycle: string;
  nextRenewalDate: string;
  category: string;
}

export interface DuplicateSubscriptionMember {
  id: string;
  name: string;
  price: number;
  currency: string;
  billingCycle: string;
}

export interface DuplicateSubscriptionGroup {
  knownServiceId: string | null;
  label: string;
  category: string;
  subscriptions: DuplicateSubscriptionMember[];
}
