import type { Subscription } from "./types";

/** Matches `UpcomingRenewalsTable.tsx`'s date-formatting convention. */
function formatShortDate(iso: string): string {
  return new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

/**
 * Human-readable status label for a subscription row/detail view. For
 * "trial" this appends the trial end date (e.g. "Trial · ends Mar 3") since
 * the raw status alone doesn't convey when the trial ends.
 */
export function formatSubscriptionStatus(
  subscription: Pick<Subscription, "status" | "trialEndDate">,
): string {
  if (subscription.status === "trial") {
    return subscription.trialEndDate
      ? `Trial · ends ${formatShortDate(subscription.trialEndDate)}`
      : "Trial";
  }
  return capitalize(subscription.status);
}
