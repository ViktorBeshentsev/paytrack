import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AppShell } from "@/components/layout/AppShell";
import { LogPaymentDialog } from "@/features/payment-history/components/LogPaymentDialog";
import { PaymentHistoryList } from "@/features/payment-history/components/PaymentHistoryList";
import { usePayments } from "@/features/payment-history/hooks/usePayments";
import { useExportPaymentHistory } from "@/features/payment-history/hooks/useExportPaymentHistory";
import { SubscriptionForm } from "../components/SubscriptionForm";
import { formatSubscriptionStatus } from "../format-status";
import { useSubscription } from "../hooks/useSubscription";
import { useUpdateSubscription } from "../hooks/useUpdateSubscription";
import { useArchiveSubscription } from "../hooks/useArchiveSubscription";
import { useRestoreSubscription } from "../hooks/useRestoreSubscription";

export function SubscriptionDetailPage() {
  const { t } = useTranslation("subscriptions");
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: subscription, isLoading, isError } = useSubscription(id);
  const updateSubscription = useUpdateSubscription(id ?? "");
  const archiveSubscription = useArchiveSubscription();
  const restoreSubscription = useRestoreSubscription();
  const {
    data: payments,
    isLoading: isPaymentsLoading,
    isError: isPaymentsError,
  } = usePayments(id);
  const [loggingPayment, setLoggingPayment] = useState(false);
  const exportPaymentHistory = useExportPaymentHistory();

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
              {subscription.status === "archived" ? (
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
              ) : (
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
                  {((archiveSubscription.error ?? restoreSubscription.error) as Error).message}
                </p>
              )}
              {updateSubscription.isError && (
                <p className="mb-3 text-sm text-destructive">
                  {(updateSubscription.error as Error).message}
                </p>
              )}
              <SubscriptionForm
                mode="edit"
                defaultValues={subscription}
                submitting={updateSubscription.isPending}
                submitLabel={t("detail.saveChangesLabel")}
                onCancel={() => navigate("/subscriptions")}
                onSubmit={(values) => {
                  // `mutate` (not `mutateAsync`) so a rejected request doesn't
                  // also surface as an unhandled promise rejection — the
                  // error is already reflected via
                  // `updateSubscription.isError` above, and `onSuccess` is
                  // the only case that should navigate.
                  updateSubscription.mutate(values, {
                    onSuccess: () => navigate("/subscriptions"),
                  });
                }}
              />
            </CardContent>
          </Card>
        )}

        {subscription && (
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>{t("detail.paymentHistory")}</CardTitle>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => exportPaymentHistory.mutate()}
                  disabled={exportPaymentHistory.isPending}
                >
                  {exportPaymentHistory.isPending ? t("detail.exporting") : t("detail.exportCsv")}
                </Button>
                <Button size="sm" onClick={() => setLoggingPayment(true)}>
                  {t("detail.logPayment")}
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {exportPaymentHistory.isError && (
                <p className="mb-3 text-sm text-destructive">{t("detail.exportError")}</p>
              )}
              <PaymentHistoryList
                subscriptionId={subscription.id}
                payments={payments ?? []}
                isLoading={isPaymentsLoading}
                isError={isPaymentsError}
              />
            </CardContent>
          </Card>
        )}
      </div>

      {subscription && (
        <LogPaymentDialog
          open={loggingPayment}
          subscriptionId={subscription.id}
          defaultCurrency={subscription.currency}
          onClose={() => setLoggingPayment(false)}
        />
      )}
    </AppShell>
  );
}
