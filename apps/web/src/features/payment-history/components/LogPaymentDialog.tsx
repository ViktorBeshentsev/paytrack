import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { useForm, type Resolver } from "react-hook-form";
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
          Log a payment
        </h2>
        {logPayment.isError && (
          <p className="mt-2 text-sm text-destructive">{(logPayment.error as Error).message}</p>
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
                Amount
              </label>
              <Input
                id="payment-amount"
                type="number"
                step="0.01"
                min="0"
                {...register("amount")}
              />
              {errors.amount && <p className="text-sm text-destructive">{errors.amount.message}</p>}
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-sm font-medium text-foreground" htmlFor="payment-currency">
                Currency
              </label>
              <Select id="payment-currency" {...register("currency")}>
                {CURRENCIES.map((currency) => (
                  <option key={currency} value={currency}>
                    {currency}
                  </option>
                ))}
              </Select>
              {errors.currency && (
                <p className="text-sm text-destructive">{errors.currency.message}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-1">
              <label className="text-sm font-medium text-foreground" htmlFor="payment-paidOn">
                Paid on
              </label>
              <Input id="payment-paidOn" type="date" {...register("paidOn")} />
              {errors.paidOn && <p className="text-sm text-destructive">{errors.paidOn.message}</p>}
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-sm font-medium text-foreground" htmlFor="payment-status">
                Status
              </label>
              <Select id="payment-status" {...register("paymentStatus")}>
                {PAYMENT_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </Select>
              {errors.paymentStatus && (
                <p className="text-sm text-destructive">{errors.paymentStatus.message}</p>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-foreground" htmlFor="payment-notes">
              Notes
            </label>
            <textarea
              id="payment-notes"
              rows={2}
              className="flex w-full rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              {...register("notes")}
            />
            {errors.notes && <p className="text-sm text-destructive">{errors.notes.message}</p>}
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={handleClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={logPayment.isPending}>
              {logPayment.isPending ? "Saving..." : "Log payment"}
            </Button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
