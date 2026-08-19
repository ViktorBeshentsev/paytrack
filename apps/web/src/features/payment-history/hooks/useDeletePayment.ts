import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import { paymentsQueryKey } from "./usePayments";

export function useDeletePayment(subscriptionId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => apiClient.delete<void>(`/api/payments/${id}`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: paymentsQueryKey(subscriptionId) });
    },
  });
}
