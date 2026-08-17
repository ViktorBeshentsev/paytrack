import { Link, useNavigate, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AppShell } from "@/components/layout/AppShell";
import { SubscriptionForm } from "../components/SubscriptionForm";
import { useSubscription } from "../hooks/useSubscription";
import { useUpdateSubscription } from "../hooks/useUpdateSubscription";
import { useDeleteSubscription } from "../hooks/useDeleteSubscription";

export function SubscriptionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: subscription, isLoading, isError } = useSubscription(id);
  const updateSubscription = useUpdateSubscription(id ?? "");
  const deleteSubscription = useDeleteSubscription();

  return (
    <AppShell>
      <div className="flex max-w-xl flex-col gap-6">
        <Link to="/subscriptions" className="text-sm text-slate-500 underline">
          &larr; Subscriptions
        </Link>

        {isLoading && <p className="text-sm text-slate-500">Loading...</p>}
        {isError && <p className="text-sm text-red-600">Subscription not found.</p>}

        {subscription && (
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>Edit {subscription.name}</CardTitle>
              <Button
                variant="destructive"
                size="sm"
                onClick={() => {
                  if (confirm(`Delete ${subscription.name}?`)) {
                    deleteSubscription.mutate(subscription.id, {
                      onSuccess: () => navigate("/subscriptions"),
                    });
                  }
                }}
              >
                Delete
              </Button>
            </CardHeader>
            <CardContent>
              {updateSubscription.isError && (
                <p className="mb-3 text-sm text-red-600">
                  {(updateSubscription.error as Error).message}
                </p>
              )}
              <SubscriptionForm
                mode="edit"
                defaultValues={subscription}
                submitting={updateSubscription.isPending}
                submitLabel="Save changes"
                onCancel={() => navigate("/subscriptions")}
                onSubmit={async (values) => {
                  await updateSubscription.mutateAsync(values);
                  navigate("/subscriptions");
                }}
              />
            </CardContent>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
