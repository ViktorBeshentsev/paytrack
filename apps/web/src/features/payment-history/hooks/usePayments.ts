import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import type { PaymentRecord } from "../types";

export function paymentsQueryKey(subscriptionId: string) {
  return ["payments", subscriptionId] as const;
}

export function usePayments(subscriptionId: string | undefined) {
  return useQuery({
    queryKey: paymentsQueryKey(subscriptionId ?? ""),
    queryFn: () =>
      apiClient.get<PaymentRecord[]>(`/api/subscriptions/${subscriptionId}/payments`),
    enabled: Boolean(subscriptionId),
  });
}
