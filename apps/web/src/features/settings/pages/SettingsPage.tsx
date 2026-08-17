import { useState } from "react";
import { CURRENCIES, type Currency } from "@paytrack/shared-schemas";
import { useSession } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AppShell } from "@/components/layout/AppShell";
import { useUpdateBaseCurrency } from "../hooks/useUpdateBaseCurrency";

export function SettingsPage() {
  const { data: session } = useSession();
  const sessionUser = session?.user as { baseCurrency?: string } | undefined;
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

  return (
    <AppShell>
      <div className="flex max-w-md flex-col gap-6">
        <h1 className="text-2xl font-semibold">Settings</h1>
        <Card>
          <CardHeader>
            <CardTitle>Base currency</CardTitle>
            <CardDescription>
              All dashboard totals are converted into this currency.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form className="flex flex-col gap-3" onSubmit={handleSubmit}>
              <Select
                value={baseCurrency}
                onChange={(e) => {
                  setBaseCurrency(e.target.value as Currency);
                  setSaved(false);
                }}
              >
                {CURRENCIES.map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </Select>
              {mutation.isError && (
                <p className="text-sm text-destructive">Failed to save. Please try again.</p>
              )}
              {saved && <p className="text-sm text-emerald-600">Saved.</p>}
              <Button type="submit" disabled={mutation.isPending}>
                {mutation.isPending ? "Saving..." : "Save"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
