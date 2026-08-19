import type {
  BillingCycle,
  Currency,
  SubscriptionCategory,
  SubscriptionStatus,
} from "@paytrack/shared-schemas";

/**
 * Shape returned by the API for a subscription row. Mirrors
 * `apps/api/src/db/schema/subscriptions.schema.ts` — kept here rather than
 * imported from the API since `apps/web` never imports from `apps/api`
 * directly (only the shared Zod schemas are shared).
 */
export interface Subscription {
  id: string;
  userId: string;
  name: string;
  price: string;
  currency: Currency;
  billingCycle: BillingCycle;
  customIntervalDays: number | null;
  category: SubscriptionCategory;
  nextRenewalDate: string;
  status: SubscriptionStatus;
  trialEndDate: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}
