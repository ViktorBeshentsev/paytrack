import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { useForm, type Resolver } from "react-hook-form";
import { useTranslation } from "react-i18next";
import {
  CURRENCIES,
  PAYMENT_STATUSES,
  createPaymentSchema,
  type CreatePaymentInput,
  type Currency,
} from "@paytrack/shared-schemas";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { translateErrorMessage } from "@/lib/translate-error-message";
import { useLogPayment } from "../hooks/useLogPayment";

/** "YYYY-MM-DD" for today, matching the HTML date input's expected value. */
function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export interface LogPaymentDialogProps {
  open: boolean;
  subscriptionId: string;
  defaultCurrency: Currency;
  onClose: () => void;
}

/**
 * Small "log a historical payment" form, in the same hand-written portal
 * modal style as `ConfirmDialog` (no Radix dependency).
 */
export function LogPaymentDialog({
  open,
  subscriptionId,
  defaultCurrency,
  onClose,
}: LogPaymentDialogProps) {
  const { t } = useTranslation("paymentHistory");
  const { t: tValidation } = useTranslation("validation");
  const logPayment = useLogPayment(subscriptionId);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreatePaymentInput>({
    resolver: zodResolver(createPaymentSchema) as unknown as Resolver<CreatePaymentInput>,
    defaultValues: {
      currency: defaultCurrency,
      paidOn: todayIsoDate(),
      paymentStatus: "paid",
    },
  });

  function handleClose() {
    reset();
    onClose();
  }

  useEffect(() => {
    if (!open) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        reset();
        onClose();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose, reset]);

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={handleClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="log-payment-title"
        className="max-h-[90vh] w-full max-w-sm overflow-y-auto rounded-lg border border-border bg-card p-6 text-card-foreground shadow-lg"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="log-payment-title" className="text-lg font-semibold">
          {t("logPayment.title")}
        </h2>
        {logPayment.isError && (
          <p className="mt-2 text-sm text-destructive">
            {translateErrorMessage((logPayment.error as Error).message, tValidation)}
          </p>
        )}
        <form
          className="mt-4 flex flex-col gap-4"
          onSubmit={handleSubmit((values) => {
            logPayment.mutate(values, {
              onSuccess: () => {
                reset();
                onClose();
              },
            });
          })}
        >
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-1">
              <label className="text-sm font-medium text-foreground" htmlFor="payment-amount">
                {t("logPayment.amountLabel")}
              </label>
              <Input
                id="payment-amount"
                type="number"
                step="0.01"
                min="0"
                {...register("amount")}
              />
              {errors.amount && (
                <p className="text-sm text-destructive">
                  {translateErrorMessage(errors.amount.message, tValidation)}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-sm font-medium text-foreground" htmlFor="payment-currency">
                {t("logPayment.currencyLabel")}
              </label>
              <Select id="payment-currency" {...register("currency")}>
                {CURRENCIES.map((currency) => (
                  <option key={currency} value={currency}>
                    {currency}
                  </option>
                ))}
              </Select>
              {errors.currency && (
                <p className="text-sm text-destructive">
                  {translateErrorMessage(errors.currency.message, tValidation)}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-1">
              <label className="text-sm font-medium text-foreground" htmlFor="payment-paidOn">
                {t("logPayment.paidOnLabel")}
              </label>
              <Input id="payment-paidOn" type="date" {...register("paidOn")} />
              {errors.paidOn && (
                <p className="text-sm text-destructive">
                  {translateErrorMessage(errors.paidOn.message, tValidation)}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-sm font-medium text-foreground" htmlFor="payment-status">
                {t("logPayment.statusLabel")}
              </label>
              <Select id="payment-status" {...register("paymentStatus")}>
                {PAYMENT_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {t(`status.${status}`)}
                  </option>
                ))}
              </Select>
              {errors.paymentStatus && (
                <p className="text-sm text-destructive">
                  {translateErrorMessage(errors.paymentStatus.message, tValidation)}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-foreground" htmlFor="payment-notes">
              {t("logPayment.notesLabel")}
            </label>
            <textarea
              id="payment-notes"
              rows={2}
              className="flex w-full rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              {...register("notes")}
            />
            {errors.notes && (
              <p className="text-sm text-destructive">
                {translateErrorMessage(errors.notes.message, tValidation)}
              </p>
            )}
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={handleClose}>
              {t("logPayment.cancel")}
            </Button>
            <Button type="submit" disabled={logPayment.isPending}>
              {logPayment.isPending ? t("logPayment.saving") : t("logPayment.submit")}
            </Button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
