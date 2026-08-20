import { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { AlertTriangle, ListChecks } from "lucide-react";
import { useSession } from "@/lib/auth-client";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { AppShell } from "@/components/layout/AppShell";
import { cn } from "@/lib/utils";
import { formatCurrency } from "@/lib/format";
import { useProfile } from "@/features/profile/hooks/useProfile";
import { useDashboardSummary } from "@/features/dashboard/hooks/useDashboardSummary";
import { useSpendOverTime } from "@/features/dashboard/hooks/useSpendOverTime";
import { useSpendByCategory } from "@/features/dashboard/hooks/useSpendByCategory";
import { useUpcomingRenewals } from "@/features/dashboard/hooks/useUpcomingRenewals";
import { useDuplicateSubscriptions } from "@/features/dashboard/hooks/useDuplicateSubscriptions";
import { SpendOverTimeChart } from "@/features/dashboard/components/SpendOverTimeChart";
import { SpendByCategoryChart } from "@/features/dashboard/components/SpendByCategoryChart";
import { UpcomingRenewalsTable } from "@/features/dashboard/components/UpcomingRenewalsTable";
import { DuplicateSubscriptionsCard } from "@/features/dashboard/components/DuplicateSubscriptionsCard";

export function DashboardPage() {
  const { t } = useTranslation("dashboard");
  const { data: session } = useSession();
  const profile = useProfile();
  const summary = useDashboardSummary();
  const [spendOverTimeMonths, setSpendOverTimeMonths] = useState(12);
  const spendOverTime = useSpendOverTime(spendOverTimeMonths);
  const [spendByCategoryMonths, setSpendByCategoryMonths] = useState(12);
  const spendByCategory = useSpendByCategory(spendByCategoryMonths);
  const upcomingRenewals = useUpcomingRenewals(30);
  const duplicateSubscriptions = useDuplicateSubscriptions();

  const baseCurrency = summary.data?.baseCurrency ?? "USD";
  const monthlyBudget = profile.data?.monthlyBudget ?? null;
  const isOverBudget =
    monthlyBudget !== null &&
    summary.data !== undefined &&
    summary.data.totalMonthlySpend >= monthlyBudget;

  return (
    <AppShell>
      <div className="flex flex-col gap-8">
        <h1 className="text-2xl font-semibold">{t("title")}</h1>

        {isOverBudget && monthlyBudget !== null && summary.data && (
          <div className="flex items-start gap-3 rounded-md border border-amber-400/50 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-950 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p>
              {t("budgetWarning", {
                spend: formatCurrency(summary.data.totalMonthlySpend, baseCurrency),
                budget: formatCurrency(monthlyBudget, baseCurrency),
              })}
            </p>
          </div>
        )}

        <Card>
          <CardHeader className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle>
              {session?.user?.name ? t("welcomeWithName", { name: session.user.name }) : t("welcome")}
            </CardTitle>
            <div className="flex flex-wrap items-center gap-4">
              <Link to="/subscriptions" className={cn(buttonVariants({ variant: "outline" }))}>
                <ListChecks className="h-4 w-4" />
                {t("manageSubscriptions")}
              </Link>
              <Link to="/subscriptions/new" className={cn(buttonVariants())}>
                {t("newSubscription")}
              </Link>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-8">
              <div>
                <p className="text-sm text-muted-foreground">{t("monthlySpend")}</p>
                <p className="text-4xl font-extrabold tabular-nums text-primary">
                  {summary.isLoading
                    ? "..."
                    : formatCurrency(summary.data?.totalMonthlySpend ?? 0, baseCurrency)}
                </p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">{t("activeSubscriptions")}</p>
                <p className="text-3xl font-semibold text-foreground">
                  {summary.isLoading ? "..." : (summary.data?.activeSubscriptionCount ?? 0)}
                </p>
              </div>
            </div>
            {summary.isError && (
              <p className="text-sm text-destructive">{t("summaryError")}</p>
            )}
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>{t("spendOverTimeTitle")}</CardTitle>
              <Select
                aria-label={t("spendOverTimePeriodLabel")}
                className="w-auto"
                value={spendOverTimeMonths}
                onChange={(e) => setSpendOverTimeMonths(Number(e.target.value))}
              >
                <option value={3}>{t("last3Months")}</option>
                <option value={6}>{t("last6Months")}</option>
                <option value={12}>{t("last12Months")}</option>
                <option value={24}>{t("last24Months")}</option>
              </Select>
            </CardHeader>
            <CardContent>
              {spendOverTime.isLoading ? (
                <p className="text-sm text-muted-foreground">{t("loading")}</p>
              ) : spendOverTime.isError ? (
                <p className="text-sm text-destructive">{t("spendOverTimeError")}</p>
              ) : (
                <SpendOverTimeChart data={spendOverTime.data ?? []} currency={baseCurrency} />
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>{t("spendByCategoryTitle")}</CardTitle>
              <Select
                aria-label={t("spendByCategoryPeriodLabel")}
                className="w-auto"
                value={spendByCategoryMonths}
                onChange={(e) => setSpendByCategoryMonths(Number(e.target.value))}
              >
                <option value={3}>{t("last3Months")}</option>
                <option value={6}>{t("last6Months")}</option>
                <option value={9}>{t("last9Months")}</option>
                <option value={12}>{t("last12Months")}</option>
              </Select>
            </CardHeader>
            <CardContent>
              {spendByCategory.isLoading ? (
                <p className="text-sm text-muted-foreground">{t("loading")}</p>
              ) : spendByCategory.isError ? (
                <p className="text-sm text-destructive">{t("spendByCategoryError")}</p>
              ) : (
                <SpendByCategoryChart data={spendByCategory.data ?? []} currency={baseCurrency} />
              )}
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>{t("upcomingRenewalsTitle")}</CardTitle>
          </CardHeader>
          <CardContent>
            {upcomingRenewals.isLoading ? (
              <p className="text-sm text-muted-foreground">{t("loading")}</p>
            ) : upcomingRenewals.isError ? (
              <p className="text-sm text-destructive">{t("upcomingRenewalsError")}</p>
            ) : (
              <UpcomingRenewalsTable
                renewals={upcomingRenewals.data ?? []}
                baseCurrency={baseCurrency}
              />
            )}
          </CardContent>
        </Card>

        <DuplicateSubscriptionsCard
          groups={duplicateSubscriptions.data ?? []}
          isLoading={duplicateSubscriptions.isLoading}
          isError={duplicateSubscriptions.isError}
        />
      </div>
    </AppShell>
  );
}
