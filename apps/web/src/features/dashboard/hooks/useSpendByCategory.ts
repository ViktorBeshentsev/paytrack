import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import type { SpendByCategoryEntry } from "../types";

export function useSpendByCategory(months = 12) {
  return useQuery({
    queryKey: ["dashboard", "spend-by-category", months] as const,
    queryFn: () =>
      apiClient.get<SpendByCategoryEntry[]>("/api/dashboard/spend-by-category", { months }),
  });
}
