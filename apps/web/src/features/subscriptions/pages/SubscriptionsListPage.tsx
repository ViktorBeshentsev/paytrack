import { useState } from "react";
import { Link } from "react-router-dom";
import type { SubscriptionStatus } from "@paytrack/shared-schemas";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { AppShell } from "@/components/layout/AppShell";
import { cn } from "@/lib/utils";
import { useSubscriptions } from "../hooks/useSubscriptions";
import { useDeleteSubscription } from "../hooks/useDeleteSubscription";

function formatPrice(price: string, currency: string) {
  const value = Number(price);
  return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(value);
}

export function SubscriptionsListPage() {
  const [status, setStatus] = useState<SubscriptionStatus | "">("");
  const { data: subscriptions, isLoading, isError } = useSubscriptions(
    status ? { status } : {},
  );
  const deleteSubscription = useDeleteSubscription();

  return (
    <AppShell>
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-semibold">Subscriptions</h1>
          <Link to="/subscriptions/new" className={cn(buttonVariants())}>
            New subscription
          </Link>
        </div>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>All subscriptions</CardTitle>
            <Select
              className="w-40"
              value={status}
              onChange={(e) => setStatus(e.target.value as SubscriptionStatus | "")}
            >
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="paused">Paused</option>
              <option value="cancelled">Cancelled</option>
            </Select>
          </CardHeader>
          <CardContent>
            {isLoading && <p className="text-sm text-slate-500">Loading...</p>}
            {isError && <p className="text-sm text-red-600">Failed to load subscriptions.</p>}
            {!isLoading && subscriptions?.length === 0 && (
              <p className="text-sm text-slate-500">
                No subscriptions yet.{" "}
                <Link to="/subscriptions/new" className="underline">
                  Add your first one
                </Link>
                .
              </p>
            )}
            {subscriptions && subscriptions.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-4 font-medium">Name</th>
                      <th className="py-2 pr-4 font-medium">Price</th>
                      <th className="py-2 pr-4 font-medium">Cycle</th>
                      <th className="py-2 pr-4 font-medium">Next renewal</th>
                      <th className="py-2 pr-4 font-medium">Status</th>
                      <th className="py-2 pr-4 font-medium" />
                    </tr>
                  </thead>
                  <tbody>
                    {subscriptions.map((subscription) => (
                      <tr key={subscription.id} className="border-b border-slate-100">
                        <td className="py-2 pr-4">
                          <Link
                            to={`/subscriptions/${subscription.id}`}
                            className="font-medium text-slate-900 underline"
                          >
                            {subscription.name}
                          </Link>
                        </td>
                        <td className="py-2 pr-4">
                          {formatPrice(subscription.price, subscription.currency)}
                        </td>
                        <td className="py-2 pr-4 capitalize">{subscription.billingCycle}</td>
                        <td className="py-2 pr-4">
                          {new Date(subscription.nextRenewalDate).toLocaleDateString()}
                        </td>
                        <td className="py-2 pr-4 capitalize">{subscription.status}</td>
                        <td className="py-2 pr-4 text-right">
                          <div className="flex justify-end gap-2">
                            <Link
                              to={`/subscriptions/${subscription.id}`}
                              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                            >
                              Edit
                            </Link>
                            <Button
                              variant="destructive"
                              size="sm"
                              onClick={() => {
                                if (confirm(`Delete ${subscription.name}?`)) {
                                  deleteSubscription.mutate(subscription.id);
                                }
                              }}
                            >
                              Delete
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
