import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { UpdateSubscriptionInput } from "@paytrack/shared-schemas";
import { apiClient } from "@/lib/api-client";
import type { Subscription } from "../types";
import { subscriptionQueryKey } from "./useSubscription";

export function useUpdateSubscription(id: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: UpdateSubscriptionInput) =>
      apiClient.patch<Subscription>(`/api/subscriptions/${id}`, input),
    onSuccess: (updated) => {
      queryClient.setQueryData(subscriptionQueryKey(id), updated);
      void queryClient.invalidateQueries({ queryKey: ["subscriptions"] });
    },
  });
}
