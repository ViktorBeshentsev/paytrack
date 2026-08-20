import type { TFunction } from "i18next";
import type {
  BillingCycle,
  SubscriptionCategory,
  SubscriptionStatus,
} from "@paytrack/shared-schemas";
import type { BadgeProps } from "@/components/ui/badge";
import i18n from "@/lib/i18n";
import type { Subscription } from "./types";

/**
 * Matches `UpcomingRenewalsTable.tsx`'s date-formatting convention (short:
 * no year) — intentionally distinct from the shared `formatDate` in
 * `lib/format.ts` (which always includes the year), so it isn't a candidate
 * for that dedupe. Passing `i18n.language` (rather than `undefined`) keeps it
 * locale-aware, matching the rest of the app's date formatting.
 */
function formatShortDate(iso: string): string {
  return new Date(`${iso}T00:00:00`).toLocaleDateString(i18n.language, {
    month: "short",
    day: "numeric",
  });
}

/**
 * Enum-value-to-`t()`-key lookups for the `subscriptions` namespace, shared
 * by `SubscriptionForm.tsx` (option labels) and `SubscriptionsListPage.tsx`
 * (the "Cycle" column and status badge) so both stay in sync with a single
 * source of truth.
 */
export const STATUS_LABEL_KEY = {
  active: "status.active",
  trial: "status.trial",
  paused: "status.paused",
  cancelled: "status.cancelled",
  archived: "status.archived",
} as const satisfies Record<SubscriptionStatus, string>;

export const BILLING_CYCLE_LABEL_KEY = {
  weekly: "billingCycle.weekly",
  monthly: "billingCycle.monthly",
  quarterly: "billingCycle.quarterly",
  yearly: "billingCycle.yearly",
  custom: "billingCycle.custom",
} as const satisfies Record<BillingCycle, string>;

export const CATEGORY_LABEL_KEY = {
  entertainment: "category.entertainment",
  software: "category.software",
  utilities: "category.utilities",
  fitness: "category.fitness",
  finance: "category.finance",
  food: "category.food",
  shopping: "category.shopping",
  education: "category.education",
  productivity: "category.productivity",
  other: "category.other",
} as const satisfies Record<SubscriptionCategory, string>;

/**
 * Translates a category value that arrived as a plain string from an API
 * response not typed against `SubscriptionCategory` (e.g. dashboard
 * aggregates like `SpendByCategoryEntry`/`UpcomingRenewal`/duplicate-group
 * responses) — falls back to the raw value for anything unrecognized rather
 * than throwing, since these come from a less strictly-typed boundary than
 * `Subscription` itself.
 */
export function translateCategory(category: string, t: TFunction<"subscriptions">): string {
  const key = (CATEGORY_LABEL_KEY as Record<string, (typeof CATEGORY_LABEL_KEY)[SubscriptionCategory]>)[
    category
  ];
  return key ? t(key) : category;
}

/** Same untyped-API-boundary rationale as `translateCategory`, for billing cycle. */
export function translateBillingCycle(billingCycle: string, t: TFunction<"subscriptions">): string {
  const key = (
    BILLING_CYCLE_LABEL_KEY as Record<string, (typeof BILLING_CYCLE_LABEL_KEY)[BillingCycle]>
  )[billingCycle];
  return key ? t(key) : billingCycle;
}

/**
 * Human-readable status label for a subscription row/detail view. For
 * "trial" this appends the trial end date (e.g. "Trial · ends Mar 3") since
 * the raw status alone doesn't convey when the trial ends.
 */
export function formatSubscriptionStatus(
  subscription: Pick<Subscription, "status" | "trialEndDate">,
  t: TFunction<"subscriptions">,
): string {
  if (subscription.status === "trial") {
    return subscription.trialEndDate
      ? `${t("status.trial")} · ${t("status.trialEndsShort", {
          date: formatShortDate(subscription.trialEndDate),
        })}`
      : t("status.trial");
  }
  return t(STATUS_LABEL_KEY[subscription.status]);
}

const STATUS_BADGE_VARIANT: Record<SubscriptionStatus, BadgeProps["variant"]> = {
  active: "success",
  trial: "success",
  paused: "outline",
  cancelled: "outline",
  archived: "outline",
};

/** Badge variant for a subscription's status — see `Badge`'s variants in `ui/badge.tsx`. */
export function subscriptionStatusBadgeVariant(status: SubscriptionStatus): BadgeProps["variant"] {
  return STATUS_BADGE_VARIANT[status];
}
