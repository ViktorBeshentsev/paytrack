import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import type { Subscription } from "../types";

export function subscriptionQueryKey(id: string) {
  return ["subscriptions", "detail", id] as const;
}

export function useSubscription(id: string | undefined) {
  return useQuery({
    queryKey: subscriptionQueryKey(id ?? ""),
    queryFn: () => apiClient.get<Subscription>(`/api/subscriptions/${id}`),
    enabled: Boolean(id),
  });
}
