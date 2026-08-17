import { useQuery } from "@tanstack/react-query";
import type { ListSubscriptionsQuery } from "@paytrack/shared-schemas";
import { apiClient } from "@/lib/api-client";
import type { Subscription } from "../types";

export function subscriptionsQueryKey(filters?: ListSubscriptionsQuery) {
  return ["subscriptions", filters ?? {}] as const;
}

export function useSubscriptions(filters: ListSubscriptionsQuery = {}) {
  return useQuery({
    queryKey: subscriptionsQueryKey(filters),
    queryFn: () =>
      apiClient.get<Subscription[]>("/api/subscriptions", {
        status: filters.status,
        category: filters.category,
      }),
  });
}
