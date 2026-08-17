import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import type { SpendByCategoryEntry } from "../types";

export function useSpendByCategory() {
  return useQuery({
    queryKey: ["dashboard", "spend-by-category"] as const,
    queryFn: () => apiClient.get<SpendByCategoryEntry[]>("/api/dashboard/spend-by-category"),
  });
}
