import i18n from "@/lib/i18n";

/**
 * Locale-aware currency/date formatting, consolidating the
 * `Intl.NumberFormat(undefined, { style: "currency", ... })` /
 * `toLocaleDateString(undefined, ...)` pattern duplicated across
 * `PaymentHistoryList.tsx`, `SubscriptionsListPage.tsx`,
 * `DuplicateSubscriptionsCard.tsx`, `SpendByCategoryChart.tsx`,
 * `SpendOverTimeChart.tsx`, `UpcomingRenewalsTable.tsx`, `ProfilePage.tsx`
 * and `DashboardPage.tsx`. Passing `i18n.language` explicitly (instead of
 * `undefined`, which defers to the browser's locale) means these follow the
 * user's chosen UI language rather than their OS/browser locale.
 *
 * NOTE: this utility is not yet wired into the call sites above — migrating
 * them to use it is a follow-up, not done as part of this change.
 */
export function formatCurrency(value: number, currency: string): string {
  return new Intl.NumberFormat(i18n.language, { style: "currency", currency }).format(value);
}

export function formatDate(date: string | Date): string {
  const value = typeof date === "string" ? new Date(date) : date;
  return value.toLocaleDateString(i18n.language, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}
