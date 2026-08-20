import type { ReactNode } from "react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import type { SubscriptionStatus } from "@paytrack/shared-schemas";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { AppShell } from "@/components/layout/AppShell";
import { cn } from "@/lib/utils";
import { formatCurrency, formatDate } from "@/lib/format";
import { translateErrorMessage } from "@/lib/translate-error-message";
import { useSubscriptions } from "../hooks/useSubscriptions";
import { useArchiveSubscription } from "../hooks/useArchiveSubscription";
import { useRestoreSubscription } from "../hooks/useRestoreSubscription";
import { useExportSubscriptions } from "../hooks/useExportSubscriptions";
import type { Subscription } from "../types";
import {
  BILLING_CYCLE_LABEL_KEY,
  formatSubscriptionStatus,
  subscriptionStatusBadgeVariant,
} from "../format-status";

/**
 * Shared row cells (name/price/cycle/date/status) for both the main and
 * archived tables below — the date column's meaning differs between them
 * (next renewal vs. archive date), so its already-formatted value is passed
 * in rather than computed here; only the trailing actions cell otherwise
 * differs (archived rows never show Edit, only Restore).
 */
function SubscriptionRow({
  subscription,
  t,
  dateValue,
  actions,
}: {
  subscription: Subscription;
  t: TFunction<"subscriptions">;
  dateValue: string;
  actions: ReactNode;
}) {
  return (
    <tr className="border-b border-border">
      <td className="py-2 pr-4">
        <Link
          to={`/subscriptions/${subscription.id}`}
          className="font-medium text-foreground underline"
        >
          {subscription.name}
        </Link>
      </td>
      <td className="py-2 pr-4">
        {formatCurrency(Number(subscription.price), subscription.currency)}
      </td>
      <td className="py-2 pr-4 capitalize">
        {t(BILLING_CYCLE_LABEL_KEY[subscription.billingCycle])}
      </td>
      <td className="py-2 pr-4">{dateValue}</td>
      <td className="py-2 pr-4">
        <Badge variant={subscriptionStatusBadgeVariant(subscription.status)}>
          {formatSubscriptionStatus(subscription, t)}
        </Badge>
      </td>
      <td className="py-2 pr-4 text-right">
        <div className="flex justify-end gap-2">{actions}</div>
      </td>
    </tr>
  );
}

export function SubscriptionsListPage() {
  const { t } = useTranslation("subscriptions");
  const { t: tValidation } = useTranslation("validation");
  const [status, setStatus] = useState<SubscriptionStatus | "">("");
  const { data: allSubscriptions, isLoading, isError } = useSubscriptions(
    status ? { status } : {},
  );
  const { data: archivedSubscriptions } = useSubscriptions({ status: "archived" });
  const archiveSubscription = useArchiveSubscription();
  const restoreSubscription = useRestoreSubscription();
  const exportSubscriptions = useExportSubscriptions();

  // Archived subscriptions live in their own always-visible table below (see
  // `archivedSubscriptions` above, fetched independently of the status
  // filter), so the main table only ever shows non-archived rows here.
  const subscriptions = allSubscriptions?.filter((s) => s.status !== "archived");

  return (
    <AppShell>
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-semibold">{t("list.heading")}</h1>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={() => exportSubscriptions.mutate()}
              disabled={exportSubscriptions.isPending}
            >
              {exportSubscriptions.isPending ? t("list.exporting") : t("list.exportCsv")}
            </Button>
            <Link to="/subscriptions/new" className={cn(buttonVariants())}>
              {t("list.newSubscription")}
            </Link>
          </div>
        </div>
        {exportSubscriptions.isError && (
          <p className="text-sm text-destructive">{t("list.exportError")}</p>
        )}

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>{t("list.allSubscriptions")}</CardTitle>
            <Select
              className="w-40"
              value={status}
              onChange={(e) => setStatus(e.target.value as SubscriptionStatus | "")}
              aria-label={t("list.filterByStatus")}
            >
              <option value="">{t("list.allStatuses")}</option>
              <option value="active">{t("status.active")}</option>
              <option value="trial">{t("status.trial")}</option>
              <option value="paused">{t("status.paused")}</option>
              <option value="cancelled">{t("status.cancelled")}</option>
              {/* No "archived" filter option — archived subscriptions always
                  live in their own table below instead of being filtered in
                  explicitly here. */}
            </Select>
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
            {isLoading && <p className="text-sm text-muted-foreground">{t("list.loading")}</p>}
            {isError && <p className="text-sm text-destructive">{t("list.loadError")}</p>}
            {!isLoading && subscriptions?.length === 0 && (
              <p className="text-sm text-muted-foreground">
                {t("list.emptyState")}{" "}
                <Link to="/subscriptions/new" className="underline">
                  {t("list.addFirstOne")}
                </Link>
                .
              </p>
            )}
            {subscriptions && subscriptions.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-border text-muted-foreground">
                      <th className="py-2 pr-4 font-medium">{t("list.columnName")}</th>
                      <th className="py-2 pr-4 font-medium">{t("list.columnPrice")}</th>
                      <th className="py-2 pr-4 font-medium">{t("list.columnCycle")}</th>
                      <th className="py-2 pr-4 font-medium">{t("list.columnNextRenewal")}</th>
                      <th className="py-2 pr-4 font-medium">{t("list.columnStatus")}</th>
                      <th className="py-2 pr-4 font-medium" />
                    </tr>
                  </thead>
                  <tbody>
                    {subscriptions.map((subscription) => (
                      <SubscriptionRow
                        key={subscription.id}
                        subscription={subscription}
                        t={t}
                        dateValue={
                          subscription.nextRenewalDate
                            ? formatDate(subscription.nextRenewalDate)
                            : "—"
                        }
                        actions={
                          <>
                            {/* Archive comes before Edit so Edit is always
                                the last (rightmost) element — otherwise,
                                with `justify-end`, Edit's position would
                                shift left on rows that also show Archive,
                                misaligning it against rows that don't. */}
                            {(subscription.status === "paused" ||
                              subscription.status === "cancelled") && (
                              <Button
                                variant="destructive"
                                size="sm"
                                onClick={() => archiveSubscription.mutate(subscription.id)}
                                disabled={archiveSubscription.isPending}
                              >
                                {t("list.archive")}
                              </Button>
                            )}
                            <Link
                              to={`/subscriptions/${subscription.id}`}
                              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                            >
                              {t("list.edit")}
                            </Link>
                          </>
                        }
                      />
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        {archivedSubscriptions && archivedSubscriptions.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>{t("list.archivedSubscriptions")}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-border text-muted-foreground">
                      <th className="py-2 pr-4 font-medium">{t("list.columnName")}</th>
                      <th className="py-2 pr-4 font-medium">{t("list.columnPrice")}</th>
                      <th className="py-2 pr-4 font-medium">{t("list.columnCycle")}</th>
                      <th className="py-2 pr-4 font-medium">{t("list.columnArchivedAt")}</th>
                      <th className="py-2 pr-4 font-medium">{t("list.columnStatus")}</th>
                      <th className="py-2 pr-4 font-medium" />
                    </tr>
                  </thead>
                  <tbody>
                    {archivedSubscriptions.map((subscription) => (
                      <SubscriptionRow
                        key={subscription.id}
                        subscription={subscription}
                        t={t}
                        dateValue={
                          subscription.archivedAt ? formatDate(subscription.archivedAt) : "—"
                        }
                        actions={
                          // No Edit link here — an archived subscription only
                          // becomes editable again once restored.
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => restoreSubscription.mutate(subscription.id)}
                            disabled={restoreSubscription.isPending}
                          >
                            {t("list.restore")}
                          </Button>
                        }
                      />
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
