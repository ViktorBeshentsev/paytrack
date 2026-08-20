import { useTranslation } from "react-i18next";
import { formatCurrency, formatDate } from "@/lib/format";
import { translateCategory } from "@/features/subscriptions/format-status";
import type { UpcomingRenewal } from "../types";

export function UpcomingRenewalsTable({
  renewals,
  baseCurrency,
}: {
  renewals: UpcomingRenewal[];
  baseCurrency: string;
}) {
  const { t } = useTranslation("dashboard");
  const { t: tSubscriptions } = useTranslation("subscriptions");

  if (renewals.length === 0) {
    return <p className="text-sm text-muted-foreground">{t("renewalsEmpty")}</p>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-border text-muted-foreground">
            <th className="py-2 pr-4 font-medium">{t("tableName")}</th>
            <th className="py-2 pr-4 font-medium">{t("tableCategory")}</th>
            <th className="py-2 pr-4 font-medium">{t("tableRenews")}</th>
            <th className="py-2 pr-4 text-right font-medium">{t("tablePrice")}</th>
          </tr>
        </thead>
        <tbody>
          {renewals.map((renewal) => (
            <tr key={renewal.id} className="border-b border-border last:border-0">
              <td className="py-2 pr-4 font-medium text-foreground">{renewal.name}</td>
              <td className="py-2 pr-4 text-muted-foreground">
                {translateCategory(renewal.category, tSubscriptions)}
              </td>
              <td className="py-2 pr-4 text-muted-foreground">
                {formatDate(`${renewal.nextRenewalDate}T00:00:00`)}
              </td>
              <td className="py-2 pr-4 text-right tabular-nums text-foreground">
                {formatCurrency(renewal.price, renewal.currency)}
                {renewal.currency !== baseCurrency && renewal.convertedPrice !== null && (
                  <span className="ml-1 text-xs text-muted-foreground">
                    ({formatCurrency(renewal.convertedPrice, baseCurrency)})
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
