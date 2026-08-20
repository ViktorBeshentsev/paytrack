import { useState } from "react";
import { Link } from "react-router-dom";
import type { SubscriptionStatus } from "@paytrack/shared-schemas";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Select } from "@/components/ui/select";
import { AppShell } from "@/components/layout/AppShell";
import { cn } from "@/lib/utils";
import { useSubscriptions } from "../hooks/useSubscriptions";
import { useDeleteSubscription } from "../hooks/useDeleteSubscription";
import { useExportSubscriptions } from "../hooks/useExportSubscriptions";
import { formatSubscriptionStatus, subscriptionStatusBadgeVariant } from "../format-status";
import type { Subscription } from "../types";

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
  const [pendingDelete, setPendingDelete] = useState<Subscription | null>(null);
  const exportSubscriptions = useExportSubscriptions();

  return (
    <AppShell>
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-semibold">Subscriptions</h1>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={() => exportSubscriptions.mutate()}
              disabled={exportSubscriptions.isPending}
            >
              {exportSubscriptions.isPending ? "Exporting..." : "Export CSV"}
            </Button>
            <Link to="/subscriptions/new" className={cn(buttonVariants())}>
              New subscription
            </Link>
          </div>
        </div>
        {exportSubscriptions.isError && (
          <p className="text-sm text-destructive">
            Failed to export subscriptions. Please try again.
          </p>
        )}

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
              <option value="trial">Trial</option>
              <option value="paused">Paused</option>
              <option value="cancelled">Cancelled</option>
            </Select>
          </CardHeader>
          <CardContent>
            {deleteSubscription.isError && (
              <p className="mb-3 text-sm text-destructive">
                {(deleteSubscription.error as Error).message}
              </p>
            )}
            {isLoading && <p className="text-sm text-muted-foreground">Loading...</p>}
            {isError && <p className="text-sm text-destructive">Failed to load subscriptions.</p>}
            {!isLoading && subscriptions?.length === 0 && (
              <p className="text-sm text-muted-foreground">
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
                    <tr className="border-b border-border text-muted-foreground">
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
                      <tr key={subscription.id} className="border-b border-border">
                        <td className="py-2 pr-4">
                          <Link
                            to={`/subscriptions/${subscription.id}`}
                            className="font-medium text-foreground underline"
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
                        <td className="py-2 pr-4">
                          <Badge variant={subscriptionStatusBadgeVariant(subscription.status)}>
                            {formatSubscriptionStatus(subscription)}
                          </Badge>
                        </td>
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
                              onClick={() => setPendingDelete(subscription)}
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

      <ConfirmDialog
        open={pendingDelete !== null}
        title={`Delete ${pendingDelete?.name}?`}
        onConfirm={() => {
          if (!pendingDelete) return;
          deleteSubscription.mutate(pendingDelete.id);
          setPendingDelete(null);
        }}
        onCancel={() => setPendingDelete(null)}
      />
    </AppShell>
  );
}
