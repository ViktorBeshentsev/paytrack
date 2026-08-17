import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import type { UpcomingRenewal } from "../types";

export function useUpcomingRenewals(days = 30) {
  return useQuery({
    queryKey: ["dashboard", "upcoming-renewals", days] as const,
    queryFn: () => apiClient.get<UpcomingRenewal[]>("/api/dashboard/upcoming-renewals", { days }),
  });
}
