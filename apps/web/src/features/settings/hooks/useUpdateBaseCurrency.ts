import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { Currency } from "@paytrack/shared-schemas";
import { apiClient } from "@/lib/api-client";

export function useUpdateBaseCurrency() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (baseCurrency: Currency) =>
      apiClient.patch<{ id: string; baseCurrency: string }>("/api/users/me", { baseCurrency }),
    onSuccess: () => {
      // Every dashboard endpoint re-reads `user.baseCurrency` from the DB on
      // each request, so invalidating is enough to reflect the new currency
      // — no client-side session field needs to be patched.
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}
