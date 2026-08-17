import { Link, useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AppShell } from "@/components/layout/AppShell";
import { SubscriptionForm } from "../components/SubscriptionForm";
import { useCreateSubscription } from "../hooks/useCreateSubscription";

export function SubscriptionNewPage() {
  const navigate = useNavigate();
  const createSubscription = useCreateSubscription();

  return (
    <AppShell>
      <div className="flex max-w-xl flex-col gap-6">
        <Link to="/subscriptions" className="text-sm text-muted-foreground underline">
          &larr; Subscriptions
        </Link>
        <Card>
          <CardHeader>
            <CardTitle>New subscription</CardTitle>
          </CardHeader>
          <CardContent>
            {createSubscription.isError && (
              <p className="mb-3 text-sm text-destructive">
                {(createSubscription.error as Error).message}
              </p>
            )}
            <SubscriptionForm
              mode="create"
              submitting={createSubscription.isPending}
              submitLabel="Create"
              onCancel={() => navigate("/subscriptions")}
              onSubmit={async (values) => {
                await createSubscription.mutateAsync(values);
                navigate("/subscriptions");
              }}
            />
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
