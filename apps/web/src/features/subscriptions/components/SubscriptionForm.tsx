import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, type Resolver } from "react-hook-form";
import {
  BILLING_CYCLES,
  CURRENCIES,
  SUBSCRIPTION_STATUSES,
  createSubscriptionSchema,
  updateSubscriptionSchema,
  type CreateSubscriptionInput,
} from "@paytrack/shared-schemas";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import type { Subscription } from "../types";

/**
 * The form always works with the full (create) shape — even in "edit" mode
 * every field is prefilled from the existing subscription, so there's no
 * meaningful "only some fields present" case at the form-state level. The
 * distinction between createSubscriptionSchema/updateSubscriptionSchema is
 * still applied for validation (see `schema` below), matching each mode's
 * wire-level contract.
 */
type FormValues = CreateSubscriptionInput;

interface SubscriptionFormProps {
  mode: "create" | "edit";
  defaultValues?: Subscription;
  submitting?: boolean;
  submitLabel?: string;
  onSubmit: (values: CreateSubscriptionInput) => void | Promise<void>;
  onCancel?: () => void;
}

function toDefaultValues(subscription?: Subscription): Partial<FormValues> {
  if (!subscription) {
    return {
      billingCycle: "monthly",
      status: "active",
      currency: "USD",
      category: "other",
      nextRenewalDate: toDateInputValue(new Date()),
    };
  }
  return {
    name: subscription.name,
    price: Number(subscription.price),
    currency: subscription.currency,
    billingCycle: subscription.billingCycle,
    customIntervalDays: subscription.customIntervalDays ?? undefined,
    category: subscription.category,
    nextRenewalDate: toDateInputValue(subscription.nextRenewalDate),
    status: subscription.status,
    notes: subscription.notes ?? undefined,
  };
}

function toDateInputValue(date: Date | string | undefined): string {
  if (!date) return "";
  const d = typeof date === "string" ? new Date(date) : date;
  return Number.isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 10);
}

export function SubscriptionForm({
  mode,
  defaultValues,
  submitting,
  submitLabel,
  onSubmit,
  onCancel,
}: SubscriptionFormProps) {
  const schema = mode === "create" ? createSubscriptionSchema : updateSubscriptionSchema;
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema) as unknown as Resolver<FormValues>,
    defaultValues: toDefaultValues(defaultValues),
  });

  const billingCycle = watch("billingCycle");

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={handleSubmit((values) => onSubmit(values))}
    >
      <div className="flex flex-col gap-1">
        <label className="text-sm font-medium text-slate-700" htmlFor="name">
          Name
        </label>
        <Input id="name" placeholder="Netflix" {...register("name")} />
        {errors.name && <p className="text-sm text-red-600">{errors.name.message}</p>}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium text-slate-700" htmlFor="price">
            Price
          </label>
          <Input id="price" type="number" step="0.01" min="0" {...register("price")} />
          {errors.price && <p className="text-sm text-red-600">{errors.price.message}</p>}
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium text-slate-700" htmlFor="currency">
            Currency
          </label>
          <Select id="currency" {...register("currency")}>
            {CURRENCIES.map((currency) => (
              <option key={currency} value={currency}>
                {currency}
              </option>
            ))}
          </Select>
          {errors.currency && <p className="text-sm text-red-600">{errors.currency.message}</p>}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium text-slate-700" htmlFor="billingCycle">
            Billing cycle
          </label>
          <Select id="billingCycle" {...register("billingCycle")}>
            {BILLING_CYCLES.map((cycle) => (
              <option key={cycle} value={cycle}>
                {cycle}
              </option>
            ))}
          </Select>
          {errors.billingCycle && (
            <p className="text-sm text-red-600">{errors.billingCycle.message}</p>
          )}
        </div>

        {billingCycle === "custom" && (
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-slate-700" htmlFor="customIntervalDays">
              Interval (days)
            </label>
            <Input
              id="customIntervalDays"
              type="number"
              min="1"
              {...register("customIntervalDays")}
            />
            {errors.customIntervalDays && (
              <p className="text-sm text-red-600">{errors.customIntervalDays.message}</p>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium text-slate-700" htmlFor="category">
            Category
          </label>
          <Input id="category" placeholder="entertainment" {...register("category")} />
          {errors.category && <p className="text-sm text-red-600">{errors.category.message}</p>}
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium text-slate-700" htmlFor="status">
            Status
          </label>
          <Select id="status" {...register("status")}>
            {SUBSCRIPTION_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </Select>
          {errors.status && <p className="text-sm text-red-600">{errors.status.message}</p>}
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <label className="text-sm font-medium text-slate-700" htmlFor="nextRenewalDate">
          Next renewal date
        </label>
        <Input id="nextRenewalDate" type="date" {...register("nextRenewalDate")} />
        {errors.nextRenewalDate && (
          <p className="text-sm text-red-600">{errors.nextRenewalDate.message}</p>
        )}
      </div>

      <div className="flex flex-col gap-1">
        <label className="text-sm font-medium text-slate-700" htmlFor="notes">
          Notes
        </label>
        <textarea
          id="notes"
          rows={3}
          className="flex w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
          {...register("notes")}
        />
        {errors.notes && <p className="text-sm text-red-600">{errors.notes.message}</p>}
      </div>

      <div className="flex justify-end gap-2">
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button type="submit" disabled={submitting}>
          {submitting ? "Saving..." : (submitLabel ?? "Save")}
        </Button>
      </div>
    </form>
  );
}
