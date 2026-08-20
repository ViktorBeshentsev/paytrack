import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";

export function useUpdateMonthlyBudget() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (monthlyBudget: number | null) =>
      apiClient.patch<{ id: string; monthlyBudget: number | null }>("/api/users/me", {
        monthlyBudget,
      }),
    onSuccess: () => {
      // The dashboard's over-budget banner reads `monthlyBudget` off the
      // profile query and compares it against the dashboard summary, so both
      // caches need to stay fresh after a change.
      queryClient.invalidateQueries({ queryKey: ["profile"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}
