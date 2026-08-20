import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { useTranslation } from "react-i18next";
import {
  BILLING_CYCLES,
  CURRENCIES,
  EDITABLE_SUBSCRIPTION_STATUSES,
  SUBSCRIPTION_CATEGORIES,
  createSubscriptionSchema,
  updateSubscriptionSchema,
  type CreateSubscriptionInput,
  type SubscriptionCategory,
} from "@paytrack/shared-schemas";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import { translateErrorMessage } from "@/lib/translate-error-message";
import { useCreateKnownService } from "../hooks/useCreateKnownService";
import { useSearchKnownServices } from "../hooks/useSearchKnownServices";
import { POPULAR_SERVICES } from "../popular-services";
import { BILLING_CYCLE_LABEL_KEY, CATEGORY_LABEL_KEY, STATUS_LABEL_KEY } from "../format-status";
import type { Subscription } from "../types";
import { ServiceLogo } from "./ServiceLogo";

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
    nextRenewalDate: subscription.nextRenewalDate
      ? toDateInputValue(subscription.nextRenewalDate)
      : undefined,
    status: subscription.status,
    trialEndDate: subscription.trialEndDate
      ? toDateInputValue(subscription.trialEndDate)
      : undefined,
    notes: subscription.notes ?? undefined,
  };
}

function toDateInputValue(date: Date | string | null | undefined): string {
  if (!date) return "";
  const d = typeof date === "string" ? new Date(date) : date;
  return Number.isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 10);
}

// Fixed count as a proxy for "~3 rows" at this grid's typical tile width —
// exact row-counting would need DOM layout measurement, not worth it here.
const INITIAL_VISIBLE_SERVICES = 12;

export function SubscriptionForm({
  mode,
  defaultValues,
  submitting,
  submitLabel,
  onSubmit,
  onCancel,
}: SubscriptionFormProps) {
  const { t } = useTranslation("subscriptions");
  const { t: tValidation } = useTranslation("validation");
  const schema = mode === "create" ? createSubscriptionSchema : updateSubscriptionSchema;
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema) as unknown as Resolver<FormValues>,
    defaultValues: toDefaultValues(defaultValues),
  });

  const billingCycle = watch("billingCycle");
  const status = watch("status");

  // Mirrors the schema's refinement that `trialEndDate` must not be set
  // unless `status === "trial"`: react-hook-form keeps an unmounted
  // uncontrolled field's last value around (no `shouldUnregister`), so
  // switching away from "trial" needs an explicit clear to avoid resubmitting
  // a stale trialEndDate and tripping that refinement.
  useEffect(() => {
    if (status !== "trial") {
      setValue("trialEndDate", undefined);
    }
  }, [status, setValue]);

  const isRenewingStatus = status === "active" || status === "trial";

  // Same reasoning as the trialEndDate effect above, for the symmetric
  // refinement: nextRenewalDate must not be set unless status is "active" or
  // "trial" — a paused/cancelled/archived subscription has no renewal date.
  useEffect(() => {
    if (!isRenewingStatus) {
      setValue("nextRenewalDate", null);
    }
  }, [isRenewingStatus, setValue]);

  const [showAllServices, setShowAllServices] = useState(false);
  const visibleServices = showAllServices
    ? POPULAR_SERVICES
    : POPULAR_SERVICES.slice(0, INITIAL_VISIBLE_SERVICES);

  function selectService(name: string, category: SubscriptionCategory) {
    setValue("name", name);
    setValue("category", category);
    setSelectedName(name);
  }

  // Name autocomplete: debounce what's typed, search the backend's known-
  // services catalog, and offer to add it as a new one when nothing matches.
  // Suppressed once the current name exactly matches a just-selected
  // suggestion/tile, so picking one doesn't immediately reopen its own
  // dropdown.
  const [selectedName, setSelectedName] = useState<string | null>(null);
  const nameValue = (watch("name") ?? "").trim();
  const categoryValue = watch("category");
  const debouncedName = useDebouncedValue(nameValue, 300);
  const searchActive = mode === "create" && nameValue.length > 0 && nameValue !== selectedName;
  const searchSettled = searchActive && debouncedName === nameValue;
  const { data: suggestions, isFetched: suggestionsFetched } = useSearchKnownServices(
    searchSettled ? debouncedName : "",
  );
  const createKnownService = useCreateKnownService();

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={handleSubmit((values) => onSubmit(values))}
    >
      {mode === "create" && (
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium text-foreground">{t("form.popularServices")}</span>
          <div className="flex flex-wrap gap-2">
            {visibleServices.map((service) => (
              <button
                key={service.name}
                type="button"
                className="flex items-center gap-2 rounded-full border border-input bg-card px-3 py-1.5 text-sm text-foreground shadow-sm transition-colors hover:bg-muted"
                onClick={() => selectService(service.name, service.category)}
              >
                <ServiceLogo domain={service.domain} name={service.name} size={20} />
                {service.name}
              </button>
            ))}
          </div>
          {POPULAR_SERVICES.length > INITIAL_VISIBLE_SERVICES && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="self-start"
              onClick={() => setShowAllServices((value) => !value)}
            >
              {showAllServices ? t("form.showLess") : t("form.showMore")}
            </Button>
          )}
        </div>
      )}

      <div className="relative flex flex-col gap-1">
        <label className="text-sm font-medium text-foreground" htmlFor="name">
          {t("form.nameLabel")}
        </label>
        <Input
          id="name"
          placeholder={t("form.namePlaceholder")}
          autoComplete="off"
          {...register("name")}
        />
        {errors.name && (
          <p className="text-sm text-destructive">
            {translateErrorMessage(errors.name.message, tValidation)}
          </p>
        )}

        {searchSettled && (
          <div className="absolute top-full z-10 mt-1 w-full rounded-md border border-border bg-card text-sm shadow-lg">
            {suggestions && suggestions.length > 0 ? (
              <ul>
                {suggestions.map((suggestion) => (
                  <li key={suggestion.id}>
                    <button
                      type="button"
                      className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-muted"
                      onClick={() => selectService(suggestion.name, suggestion.category)}
                    >
                      <ServiceLogo
                        domain={suggestion.domain ?? undefined}
                        name={suggestion.name}
                        size={20}
                      />
                      {suggestion.name}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              suggestionsFetched && (
                <div className="flex items-center justify-between gap-2 px-3 py-2">
                  <span className="text-muted-foreground">
                    {t("form.noMatchesFor", { name: debouncedName })}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={createKnownService.isPending}
                    onClick={() =>
                      createKnownService.mutate(
                        { name: debouncedName, category: categoryValue },
                        { onSuccess: () => setSelectedName(debouncedName) },
                      )
                    }
                  >
                    {t("form.addAsNewService")}
                  </Button>
                </div>
              )
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium text-foreground" htmlFor="price">
            {t("form.priceLabel")}
          </label>
          <Input id="price" type="number" step="0.01" min="0" {...register("price")} />
          {errors.price && (
            <p className="text-sm text-destructive">
              {translateErrorMessage(errors.price.message, tValidation)}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium text-foreground" htmlFor="currency">
            {t("form.currencyLabel")}
          </label>
          <Select id="currency" {...register("currency")}>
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

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium text-foreground" htmlFor="billingCycle">
            {t("form.billingCycleLabel")}
          </label>
          <Select id="billingCycle" {...register("billingCycle")}>
            {BILLING_CYCLES.map((cycle) => (
              <option key={cycle} value={cycle}>
                {t(BILLING_CYCLE_LABEL_KEY[cycle])}
              </option>
            ))}
          </Select>
          {errors.billingCycle && (
            <p className="text-sm text-destructive">
              {translateErrorMessage(errors.billingCycle.message, tValidation)}
            </p>
          )}
        </div>

        {billingCycle === "custom" && (
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-foreground" htmlFor="customIntervalDays">
              {t("form.intervalDaysLabel")}
            </label>
            <Input
              id="customIntervalDays"
              type="number"
              min="1"
              {...register("customIntervalDays")}
            />
            {errors.customIntervalDays && (
              <p className="text-sm text-destructive">
                {translateErrorMessage(errors.customIntervalDays.message, tValidation)}
              </p>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium text-foreground" htmlFor="category">
            {t("form.categoryLabel")}
          </label>
          <Select id="category" {...register("category")}>
            {SUBSCRIPTION_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {t(CATEGORY_LABEL_KEY[category])}
              </option>
            ))}
          </Select>
          {errors.category && (
            <p className="text-sm text-destructive">
              {translateErrorMessage(errors.category.message, tValidation)}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium text-foreground" htmlFor="status">
            {t("form.statusLabel")}
          </label>
          <Select id="status" {...register("status")}>
            {EDITABLE_SUBSCRIPTION_STATUSES.map((statusOption) => (
              <option key={statusOption} value={statusOption}>
                {t(STATUS_LABEL_KEY[statusOption])}
              </option>
            ))}
          </Select>
          {errors.status && (
            <p className="text-sm text-destructive">
              {translateErrorMessage(errors.status.message, tValidation)}
            </p>
          )}
        </div>
      </div>

      {status === "trial" && (
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium text-foreground" htmlFor="trialEndDate">
            {t("form.trialEndsLabel")}
          </label>
          <Input id="trialEndDate" type="date" {...register("trialEndDate")} />
          {errors.trialEndDate && (
            <p className="text-sm text-destructive">
              {translateErrorMessage(errors.trialEndDate.message, tValidation)}
            </p>
          )}
        </div>
      )}

      {isRenewingStatus && (
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium text-foreground" htmlFor="nextRenewalDate">
            {t("form.nextRenewalDateLabel")}
          </label>
          <Input id="nextRenewalDate" type="date" {...register("nextRenewalDate")} />
          {errors.nextRenewalDate && (
            <p className="text-sm text-destructive">
              {translateErrorMessage(errors.nextRenewalDate.message, tValidation)}
            </p>
          )}
        </div>
      )}

      <div className="flex flex-col gap-1">
        <label className="text-sm font-medium text-foreground" htmlFor="notes">
          {t("form.notesLabel")}
        </label>
        <textarea
          id="notes"
          rows={3}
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
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel}>
            {t("form.cancel")}
          </Button>
        )}
        <Button type="submit" disabled={submitting}>
          {submitting ? t("form.saving") : (submitLabel ?? t("form.save"))}
        </Button>
      </div>
    </form>
  );
}
