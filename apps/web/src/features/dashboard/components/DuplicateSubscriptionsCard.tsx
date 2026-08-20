import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/format";
import { translateBillingCycle, translateCategory } from "@/features/subscriptions/format-status";
import type { DuplicateSubscriptionGroup } from "../types";

export interface DuplicateSubscriptionsCardProps {
  groups: DuplicateSubscriptionGroup[];
  isLoading: boolean;
  isError?: boolean;
}

/**
 * Surfaces groups of subscriptions that look like the same service (see
 * `GET /api/dashboard/duplicate-subscriptions`). Hidden entirely once loaded
 * successfully with no groups — there's nothing actionable to show — but
 * loading/error states still render so a failed fetch isn't silently
 * indistinguishable from "no duplicates".
 */
export function DuplicateSubscriptionsCard({
  groups,
  isLoading,
  isError,
}: DuplicateSubscriptionsCardProps) {
  const { t } = useTranslation("dashboard");
  const { t: tSubscriptions } = useTranslation("subscriptions");

  if (!isLoading && !isError && groups.length === 0) {
    return null;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("duplicateSubscriptionsTitle")}</CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading && <p className="text-sm text-muted-foreground">{t("loading")}</p>}
        {!isLoading && isError && (
          <p className="text-sm text-destructive">{t("duplicateSubscriptionsError")}</p>
        )}
        {!isLoading && !isError && groups.length > 0 && (
          <ul className="flex flex-col gap-4">
            {groups.map((group) => (
              <li key={`${group.knownServiceId ?? group.label}-${group.category}`}>
                <p className="text-sm font-medium text-foreground">{group.label}</p>
                <p className="text-xs text-muted-foreground">
                  {translateCategory(group.category, tSubscriptions)}
                </p>
                <ul className="mt-2 flex flex-col gap-1">
                  {group.subscriptions.map((subscription) => (
                    <li
                      key={subscription.id}
                      className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm"
                    >
                      <Link
                        to={`/subscriptions/${subscription.id}`}
                        className="font-medium text-primary hover:underline"
                      >
                        {subscription.name}
                      </Link>
                      <span className="text-muted-foreground">
                        {formatCurrency(subscription.price, subscription.currency)} /{" "}
                        {translateBillingCycle(subscription.billingCycle, tSubscriptions)}
                      </span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
