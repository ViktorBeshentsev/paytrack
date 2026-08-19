import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { CreatePaymentInput } from "@paytrack/shared-schemas";
import { apiClient } from "@/lib/api-client";
import { paymentsQueryKey } from "./usePayments";
import type { PaymentRecord } from "../types";

export function useLogPayment(subscriptionId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreatePaymentInput) =>
      apiClient.post<PaymentRecord>(`/api/subscriptions/${subscriptionId}/payments`, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: paymentsQueryKey(subscriptionId) });
    },
  });
}
