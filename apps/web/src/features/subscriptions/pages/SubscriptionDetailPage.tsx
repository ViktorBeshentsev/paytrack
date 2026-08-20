import { Link, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AppShell } from "@/components/layout/AppShell";
import { formatCurrency } from "@/lib/format";
import { translateErrorMessage } from "@/lib/translate-error-message";
import { SubscriptionForm } from "../components/SubscriptionForm";
import { BILLING_CYCLE_LABEL_KEY, CATEGORY_LABEL_KEY, formatSubscriptionStatus } from "../format-status";
import { useSubscription } from "../hooks/useSubscription";
import { useUpdateSubscription } from "../hooks/useUpdateSubscription";
import { useArchiveSubscription } from "../hooks/useArchiveSubscription";
import { useRestoreSubscription } from "../hooks/useRestoreSubscription";

export function SubscriptionDetailPage() {
  const { t } = useTranslation("subscriptions");
  const { t: tValidation } = useTranslation("validation");
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: subscription, isLoading, isError } = useSubscription(id);
  const updateSubscription = useUpdateSubscription(id ?? "");
  const archiveSubscription = useArchiveSubscription();
  const restoreSubscription = useRestoreSubscription();

  return (
    <AppShell>
      <div className="flex max-w-xl flex-col gap-6">
        <Link to="/subscriptions" className="text-sm text-muted-foreground underline">
          &larr; {t("detail.backLink")}
        </Link>

        {isLoading && <p className="text-sm text-muted-foreground">{t("detail.loading")}</p>}
        {isError && <p className="text-sm text-destructive">{t("detail.notFound")}</p>}

        {subscription && (
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div className="flex flex-col gap-1">
                <CardTitle>{t("detail.editHeading", { name: subscription.name })}</CardTitle>
                <span className="text-sm text-muted-foreground">
                  {formatSubscriptionStatus(subscription, t)}
                </span>
              </div>
              {subscription.status === "archived" && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    restoreSubscription.mutate(subscription.id, {
                      onSuccess: () => navigate("/subscriptions"),
                    })
                  }
                  disabled={restoreSubscription.isPending}
                >
                  {t("detail.restore")}
                </Button>
              )}
              {(subscription.status === "paused" || subscription.status === "cancelled") && (
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() =>
                    archiveSubscription.mutate(subscription.id, {
                      onSuccess: () => navigate("/subscriptions"),
                    })
                  }
                  disabled={archiveSubscription.isPending}
                >
                  {t("detail.archive")}
                </Button>
              )}
            </CardHeader>
            <CardContent>
              {(archiveSubscription.isError || restoreSubscription.isError) && (
                <p className="mb-3 text-sm text-destructive">
                  {translateErrorMessage(
                    ((archiveSubscription.error ?? restoreSubscription.error) as Error).message,
                    tValidation,
                  )}
                </p>
              )}
              {subscription.status === "archived" ? (
                // An archived subscription can't be edited directly — its
                // status has no corresponding option in the form's status
                // dropdown (archived is only ever reached via the Archive
                // action), so rendering the full editable form here would
                // submit a mismatched/invalid status. Show a read-only
                // summary instead; editing resumes once restored.
                <div className="flex flex-col gap-3 text-sm">
                  <p className="text-muted-foreground">{t("detail.archivedNotice")}</p>
                  <div className="grid grid-cols-2 gap-x-6 gap-y-3">
                    <div>
                      <p className="text-xs text-muted-foreground">{t("form.priceLabel")}</p>
                      <p className="text-foreground">
                        {formatCurrency(Number(subscription.price), subscription.currency)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">{t("form.billingCycleLabel")}</p>
                      <p className="text-foreground">
                        {t(BILLING_CYCLE_LABEL_KEY[subscription.billingCycle])}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">{t("form.categoryLabel")}</p>
                      <p className="text-foreground">{t(CATEGORY_LABEL_KEY[subscription.category])}</p>
                    </div>
                  </div>
                  {subscription.notes && (
                    <div>
                      <p className="text-xs text-muted-foreground">{t("form.notesLabel")}</p>
                      <p className="whitespace-pre-wrap text-foreground">{subscription.notes}</p>
                    </div>
                  )}
                </div>
              ) : (
                <>
                  {updateSubscription.isError && (
                    <p className="mb-3 text-sm text-destructive">
                      {translateErrorMessage(
                        (updateSubscription.error as Error).message,
                        tValidation,
                      )}
                    </p>
                  )}
                  <SubscriptionForm
                    mode="edit"
                    defaultValues={subscription}
                    submitting={updateSubscription.isPending}
                    submitLabel={t("detail.saveChangesLabel")}
                    onCancel={() => navigate("/subscriptions")}
                    onSubmit={(values) => {
                      // `mutate` (not `mutateAsync`) so a rejected request
                      // doesn't also surface as an unhandled promise
                      // rejection — the error is already reflected via
                      // `updateSubscription.isError` above, and `onSuccess`
                      // is the only case that should navigate.
                      updateSubscription.mutate(values, {
                        onSuccess: () => navigate("/subscriptions"),
                      });
                    }}
                  />
                </>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
