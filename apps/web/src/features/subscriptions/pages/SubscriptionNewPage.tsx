import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AppShell } from "@/components/layout/AppShell";
import { translateErrorMessage } from "@/lib/translate-error-message";
import { SubscriptionForm } from "../components/SubscriptionForm";
import { useCreateSubscription } from "../hooks/useCreateSubscription";

export function SubscriptionNewPage() {
  const { t } = useTranslation("subscriptions");
  const { t: tValidation } = useTranslation("validation");
  const navigate = useNavigate();
  const createSubscription = useCreateSubscription();

  return (
    <AppShell>
      <div className="flex max-w-xl flex-col gap-6">
        <Link to="/subscriptions" className="text-sm text-muted-foreground underline">
          &larr; {t("new.backLink")}
        </Link>
        <Card>
          <CardHeader>
            <CardTitle>{t("new.heading")}</CardTitle>
          </CardHeader>
          <CardContent>
            {createSubscription.isError && (
              <p className="mb-3 text-sm text-destructive">
                {translateErrorMessage((createSubscription.error as Error).message, tValidation)}
              </p>
            )}
            <SubscriptionForm
              mode="create"
              submitting={createSubscription.isPending}
              submitLabel={t("new.submitLabel")}
              onCancel={() => navigate("/subscriptions")}
              onSubmit={(values) => {
                // `mutate` (not `mutateAsync`) so a rejected request doesn't
                // also surface as an unhandled promise rejection — the error
                // is already reflected via `createSubscription.isError`
                // above, and `onSuccess` is the only case that should navigate.
                createSubscription.mutate(values, {
                  onSuccess: () => navigate("/subscriptions"),
                });
              }}
            />
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
