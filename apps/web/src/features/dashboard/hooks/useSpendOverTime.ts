import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import type { SpendOverTimePoint } from "../types";

export function useSpendOverTime(months = 12) {
  return useQuery({
    queryKey: ["dashboard", "spend-over-time", months] as const,
    queryFn: () =>
      apiClient.get<SpendOverTimePoint[]>("/api/dashboard/spend-over-time", { months }),
  });
}
