import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import type { DuplicateSubscriptionGroup } from "../types";

export function useDuplicateSubscriptions() {
  return useQuery({
    queryKey: ["dashboard", "duplicate-subscriptions"] as const,
    queryFn: () =>
      apiClient.get<DuplicateSubscriptionGroup[]>("/api/dashboard/duplicate-subscriptions"),
  });
}
