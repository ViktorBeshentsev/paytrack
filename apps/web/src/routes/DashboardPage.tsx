import { useState } from "react";
import { Link } from "react-router-dom";
import { ListChecks } from "lucide-react";
import { useSession } from "@/lib/auth-client";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { AppShell } from "@/components/layout/AppShell";
import { cn } from "@/lib/utils";
import { useDashboardSummary } from "@/features/dashboard/hooks/useDashboardSummary";
import { useSpendOverTime } from "@/features/dashboard/hooks/useSpendOverTime";
import { useSpendByCategory } from "@/features/dashboard/hooks/useSpendByCategory";
import { useSpendByBillingCycle } from "@/features/dashboard/hooks/useSpendByBillingCycle";
import { useUpcomingRenewals } from "@/features/dashboard/hooks/useUpcomingRenewals";
import { SpendOverTimeChart } from "@/features/dashboard/components/SpendOverTimeChart";
import { SpendByCategoryChart } from "@/features/dashboard/components/SpendByCategoryChart";
import { SpendByBillingCycleChart } from "@/features/dashboard/components/SpendByBillingCycleChart";
import { UpcomingRenewalsTable } from "@/features/dashboard/components/UpcomingRenewalsTable";

function formatCurrency(value: number, currency: string): string {
  return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(value);
}

export function DashboardPage() {
  const { data: session } = useSession();
  const summary = useDashboardSummary();
  const [spendOverTimeMonths, setSpendOverTimeMonths] = useState(12);
  const spendOverTime = useSpendOverTime(spendOverTimeMonths);
  const [spendByCategoryMonths, setSpendByCategoryMonths] = useState(12);
  const spendByCategory = useSpendByCategory(spendByCategoryMonths);
  const [spendByBillingCycleMonths, setSpendByBillingCycleMonths] = useState(12);
  const spendByBillingCycle = useSpendByBillingCycle(spendByBillingCycleMonths);
  const upcomingRenewals = useUpcomingRenewals(30);

  const baseCurrency = summary.data?.baseCurrency ?? "USD";

  return (
    <AppShell>
      <div className="flex flex-col gap-6">
        <h1 className="text-2xl font-semibold">Dashboard</h1>

        <Card>
          <CardHeader className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle>Welcome{session?.user?.name ? `, ${session.user.name}` : ""}</CardTitle>
            <div className="flex flex-wrap items-center gap-4">
              <Link to="/subscriptions" className={cn(buttonVariants({ variant: "outline" }))}>
                <ListChecks className="h-4 w-4" />
                Manage subscriptions
              </Link>
              <Link to="/subscriptions/new" className={cn(buttonVariants())}>
                New subscription
              </Link>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-8">
              <div>
                <p className="text-sm text-muted-foreground">Monthly spend</p>
                <p className="text-3xl font-semibold text-foreground">
                  {summary.isLoading
                    ? "..."
                    : formatCurrency(summary.data?.totalMonthlySpend ?? 0, baseCurrency)}
                </p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Active subscriptions</p>
                <p className="text-3xl font-semibold text-foreground">
                  {summary.isLoading ? "..." : (summary.data?.activeSubscriptionCount ?? 0)}
                </p>
              </div>
            </div>
            {summary.isError && (
              <p className="text-sm text-destructive">
                Failed to load dashboard summary. Please try refreshing.
              </p>
            )}
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>Spend over time</CardTitle>
              <Select
                aria-label="Spend over time period"
                className="w-auto"
                value={spendOverTimeMonths}
                onChange={(e) => setSpendOverTimeMonths(Number(e.target.value))}
              >
                <option value={3}>Last 3 months</option>
                <option value={6}>Last 6 months</option>
                <option value={12}>Last 12 months</option>
                <option value={24}>Last 24 months</option>
              </Select>
            </CardHeader>
            <CardContent>
              {spendOverTime.isLoading ? (
                <p className="text-sm text-muted-foreground">Loading...</p>
              ) : spendOverTime.isError ? (
                <p className="text-sm text-destructive">Failed to load spend over time.</p>
              ) : (
                <SpendOverTimeChart data={spendOverTime.data ?? []} currency={baseCurrency} />
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>Spend by category</CardTitle>
              <Select
                aria-label="Spend by category period"
                className="w-auto"
                value={spendByCategoryMonths}
                onChange={(e) => setSpendByCategoryMonths(Number(e.target.value))}
              >
                <option value={3}>Last 3 months</option>
                <option value={6}>Last 6 months</option>
                <option value={9}>Last 9 months</option>
                <option value={12}>Last 12 months</option>
              </Select>
            </CardHeader>
            <CardContent>
              {spendByCategory.isLoading ? (
                <p className="text-sm text-muted-foreground">Loading...</p>
              ) : spendByCategory.isError ? (
                <p className="text-sm text-destructive">Failed to load spend by category.</p>
              ) : (
                <SpendByCategoryChart data={spendByCategory.data ?? []} currency={baseCurrency} />
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>Spend by billing cycle</CardTitle>
              <Select
                aria-label="Spend by billing cycle period"
                className="w-auto"
                value={spendByBillingCycleMonths}
                onChange={(e) => setSpendByBillingCycleMonths(Number(e.target.value))}
              >
                <option value={3}>Last 3 months</option>
                <option value={6}>Last 6 months</option>
                <option value={9}>Last 9 months</option>
                <option value={12}>Last 12 months</option>
              </Select>
            </CardHeader>
            <CardContent>
              {spendByBillingCycle.isLoading ? (
                <p className="text-sm text-muted-foreground">Loading...</p>
              ) : spendByBillingCycle.isError ? (
                <p className="text-sm text-destructive">Failed to load spend by billing cycle.</p>
              ) : (
                <SpendByBillingCycleChart data={spendByBillingCycle.data ?? []} currency={baseCurrency} />
              )}
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Upcoming renewals (next 30 days)</CardTitle>
          </CardHeader>
          <CardContent>
            {upcomingRenewals.isLoading ? (
              <p className="text-sm text-muted-foreground">Loading...</p>
            ) : upcomingRenewals.isError ? (
              <p className="text-sm text-destructive">Failed to load upcoming renewals.</p>
            ) : (
              <UpcomingRenewalsTable
                renewals={upcomingRenewals.data ?? []}
                baseCurrency={baseCurrency}
              />
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
