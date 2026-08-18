import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import type { SpendByBillingCycleEntry } from "../types";

export function useSpendByBillingCycle(months = 12) {
  return useQuery({
    queryKey: ["dashboard", "spend-by-billing-cycle", months] as const,
    queryFn: () =>
      apiClient.get<SpendByBillingCycleEntry[]>("/api/dashboard/spend-by-billing-cycle", { months }),
  });
}
