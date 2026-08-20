import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { CURRENCIES, updateUserSchema, type Currency } from "@paytrack/shared-schemas";
import { useSession } from "@/lib/auth-client";
import { translateErrorMessage } from "@/lib/translate-error-message";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AppShell } from "@/components/layout/AppShell";
import { useUpdateBaseCurrency } from "../hooks/useUpdateBaseCurrency";
import { useUpdateMonthlyBudget } from "../hooks/useUpdateMonthlyBudget";

// Reuses the field schema straight off `updateUserSchema` rather than
// redefining the positive/nullable validation locally — `.pick()` isn't
// available on a refined object schema in Zod 4, but the field schema itself
// is still reachable via `.shape`.
const budgetFormSchema = z.object({ monthlyBudget: updateUserSchema.shape.monthlyBudget });
type BudgetFormValues = z.infer<typeof budgetFormSchema>;

export function SettingsPage() {
  const { t } = useTranslation("settings");
  const { t: tValidation } = useTranslation("validation");
  const { data: session } = useSession();
  const sessionUser = session?.user as
    | { baseCurrency?: string; monthlyBudget?: number | null }
    | undefined;
  const [baseCurrency, setBaseCurrency] = useState<Currency>(
    (sessionUser?.baseCurrency as Currency) ?? "USD",
  );
  const [saved, setSaved] = useState(false);
  const mutation = useUpdateBaseCurrency();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaved(false);
    mutation.mutate(baseCurrency, { onSuccess: () => setSaved(true) });
  }

  const [budgetSaved, setBudgetSaved] = useState(false);
  const budgetMutation = useUpdateMonthlyBudget();
  const {
    register: registerBudget,
    handleSubmit: handleBudgetSubmit,
    watch: watchBudget,
    formState: { errors: budgetErrors },
  } = useForm<BudgetFormValues>({
    resolver: zodResolver(budgetFormSchema),
    defaultValues: { monthlyBudget: sessionUser?.monthlyBudget ?? null },
  });

  const watchedBudget = watchBudget("monthlyBudget");
  useEffect(() => {
    setBudgetSaved(false);
    // Only clear the "Saved." confirmation when the user actually edits the
    // field again — not relevant on first mount, but harmless either way.
  }, [watchedBudget]);

  function onBudgetSubmit(values: BudgetFormValues) {
    budgetMutation.mutate(values.monthlyBudget ?? null, { onSuccess: () => setBudgetSaved(true) });
  }

  return (
    <AppShell>
      <div className="flex max-w-md flex-col gap-6">
        <h1 className="text-2xl font-semibold">{t("title")}</h1>
        <Card>
          <CardHeader>
            <CardTitle>{t("baseCurrency.title")}</CardTitle>
            <CardDescription>{t("baseCurrency.description")}</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="flex flex-col gap-3" onSubmit={handleSubmit}>
              <Select
                value={baseCurrency}
                onChange={(e) => {
                  setBaseCurrency(e.target.value as Currency);
                  setSaved(false);
                }}
                aria-label={t("baseCurrency.label")}
              >
                {CURRENCIES.map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </Select>
              {mutation.isError && (
                <p className="text-sm text-destructive">{t("baseCurrency.error")}</p>
              )}
              {saved && <p className="text-sm text-emerald-600">{t("baseCurrency.saved")}</p>}
              <Button type="submit" disabled={mutation.isPending}>
                {mutation.isPending ? t("baseCurrency.saving") : t("baseCurrency.save")}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("monthlyBudget.title")}</CardTitle>
            <CardDescription>{t("monthlyBudget.description")}</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="flex flex-col gap-3" onSubmit={handleBudgetSubmit(onBudgetSubmit)}>
              <Input
                type="number"
                step="0.01"
                placeholder={t("monthlyBudget.placeholder")}
                aria-label={t("monthlyBudget.label")}
                {...registerBudget("monthlyBudget", {
                  setValueAs: (value: string) =>
                    value === "" || value === null || value === undefined ? null : Number(value),
                })}
              />
              {budgetErrors.monthlyBudget && (
                <p className="text-sm text-destructive">
                  {translateErrorMessage(budgetErrors.monthlyBudget.message, tValidation)}
                </p>
              )}
              {budgetMutation.isError && (
                <p className="text-sm text-destructive">{t("monthlyBudget.error")}</p>
              )}
              {budgetSaved && <p className="text-sm text-emerald-600">{t("monthlyBudget.saved")}</p>}
              <Button type="submit" disabled={budgetMutation.isPending}>
                {budgetMutation.isPending ? t("monthlyBudget.saving") : t("monthlyBudget.save")}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
