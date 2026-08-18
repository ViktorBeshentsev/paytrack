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

export interface SpendByBillingCycleEntry {
  billingCycle: "weekly" | "monthly" | "quarterly" | "yearly" | "custom";
  totalSpend: number;
}

export interface UpcomingRenewal {
  id: string;
  name: string;
  price: number;
  currency: string;
  convertedPrice: number;
  billingCycle: string;
  nextRenewalDate: string;
  category: string;
}
