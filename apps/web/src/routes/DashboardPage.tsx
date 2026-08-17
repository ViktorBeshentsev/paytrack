import { Link } from "react-router-dom";
import { useSession } from "@/lib/auth-client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AppShell } from "@/components/layout/AppShell";
import { useDashboardSummary } from "@/features/dashboard/hooks/useDashboardSummary";
import { useSpendOverTime } from "@/features/dashboard/hooks/useSpendOverTime";
import { useSpendByCategory } from "@/features/dashboard/hooks/useSpendByCategory";
import { useUpcomingRenewals } from "@/features/dashboard/hooks/useUpcomingRenewals";
import { SpendOverTimeChart } from "@/features/dashboard/components/SpendOverTimeChart";
import { SpendByCategoryChart } from "@/features/dashboard/components/SpendByCategoryChart";
import { UpcomingRenewalsTable } from "@/features/dashboard/components/UpcomingRenewalsTable";

function formatCurrency(value: number, currency: string): string {
  return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(value);
}

export function DashboardPage() {
  const { data: session } = useSession();
  const summary = useDashboardSummary();
  const spendOverTime = useSpendOverTime(12);
  const spendByCategory = useSpendByCategory();
  const upcomingRenewals = useUpcomingRenewals(30);

  const baseCurrency = summary.data?.baseCurrency ?? "USD";

  return (
    <AppShell>
      <div className="flex flex-col gap-6">
        <h1 className="text-2xl font-semibold">Dashboard</h1>

        <Card>
          <CardHeader>
            <CardTitle>Welcome{session?.user?.name ? `, ${session.user.name}` : ""}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-8">
              <div>
                <p className="text-sm text-slate-500">Monthly spend</p>
                <p className="text-3xl font-semibold text-slate-900">
                  {summary.isLoading
                    ? "..."
                    : formatCurrency(summary.data?.totalMonthlySpend ?? 0, baseCurrency)}
                </p>
              </div>
              <div>
                <p className="text-sm text-slate-500">Active subscriptions</p>
                <p className="text-3xl font-semibold text-slate-900">
                  {summary.isLoading ? "..." : (summary.data?.activeSubscriptionCount ?? 0)}
                </p>
              </div>
            </div>
            {summary.isError && (
              <p className="text-sm text-red-600">
                Failed to load dashboard summary. Please try refreshing.
              </p>
            )}
            <Link to="/subscriptions" className="font-medium text-slate-900 underline">
              Manage subscriptions &rarr;
            </Link>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Spend over time</CardTitle>
            </CardHeader>
            <CardContent>
              {spendOverTime.isLoading ? (
                <p className="text-sm text-slate-500">Loading...</p>
              ) : spendOverTime.isError ? (
                <p className="text-sm text-red-600">Failed to load spend over time.</p>
              ) : (
                <SpendOverTimeChart data={spendOverTime.data ?? []} currency={baseCurrency} />
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Spend by category</CardTitle>
            </CardHeader>
            <CardContent>
              {spendByCategory.isLoading ? (
                <p className="text-sm text-slate-500">Loading...</p>
              ) : spendByCategory.isError ? (
                <p className="text-sm text-red-600">Failed to load spend by category.</p>
              ) : (
                <SpendByCategoryChart data={spendByCategory.data ?? []} currency={baseCurrency} />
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
              <p className="text-sm text-slate-500">Loading...</p>
            ) : upcomingRenewals.isError ? (
              <p className="text-sm text-red-600">Failed to load upcoming renewals.</p>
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
