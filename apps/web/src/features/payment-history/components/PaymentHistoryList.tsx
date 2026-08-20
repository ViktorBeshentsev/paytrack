import { Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { PaymentStatus } from "@paytrack/shared-schemas";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { formatCurrency, formatDate } from "@/lib/format";
import { useDeletePayment } from "../hooks/useDeletePayment";
import type { PaymentRecord } from "../types";

const STATUS_BADGE_VARIANT: Record<PaymentStatus, BadgeProps["variant"]> = {
  paid: "success",
  failed: "destructive",
  refunded: "outline",
};

export interface PaymentHistoryListProps {
  subscriptionId: string;
  payments: PaymentRecord[];
  isLoading: boolean;
  isError?: boolean;
}

export function PaymentHistoryList({
  subscriptionId,
  payments,
  isLoading,
  isError,
}: PaymentHistoryListProps) {
  const { t } = useTranslation("paymentHistory");
  const deletePayment = useDeletePayment(subscriptionId);
  const [pendingDelete, setPendingDelete] = useState<PaymentRecord | null>(null);

  if (isLoading) {
    return <p className="text-sm text-muted-foreground">{t("loading")}</p>;
  }

  if (isError) {
    return <p className="text-sm text-destructive">{t("loadError")}</p>;
  }

  if (payments.length === 0) {
    return <p className="text-sm text-muted-foreground">{t("empty")}</p>;
  }

  return (
    <>
      <ul className="flex flex-col divide-y divide-border">
        {payments.map((payment) => (
          <li key={payment.id} className="flex items-start justify-between gap-3 py-3">
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <span className="font-medium text-foreground">
                  {formatCurrency(Number(payment.amount), payment.currency)}
                </span>
                <Badge variant={STATUS_BADGE_VARIANT[payment.paymentStatus]}>
                  {t(`status.${payment.paymentStatus}`)}
                </Badge>
              </div>
              <span className="text-xs text-muted-foreground">
                {formatDate(`${payment.paidOn}T00:00:00`)}
              </span>
              {payment.notes && <p className="text-sm text-muted-foreground">{payment.notes}</p>}
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label={t("deletePaymentAriaLabel")}
              onClick={() => setPendingDelete(payment)}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </li>
        ))}
      </ul>

      <ConfirmDialog
        open={pendingDelete !== null}
        title={t("deleteDialog.title")}
        description={t("deleteDialog.description")}
        onConfirm={() => {
          if (!pendingDelete) return;
          deletePayment.mutate(pendingDelete.id);
          setPendingDelete(null);
        }}
        onCancel={() => setPendingDelete(null)}
      />
    </>
  );
}
