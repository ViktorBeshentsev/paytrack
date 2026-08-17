import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import type { DashboardSummary } from "../types";

export function useDashboardSummary() {
  return useQuery({
    queryKey: ["dashboard", "summary"] as const,
    queryFn: () => apiClient.get<DashboardSummary>("/api/dashboard/summary"),
  });
}
