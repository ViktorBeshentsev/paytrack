import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { CreateSubscriptionInput } from "@paytrack/shared-schemas";
import { apiClient } from "@/lib/api-client";
import type { Subscription } from "../types";

export function useCreateSubscription() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateSubscriptionInput) =>
      apiClient.post<Subscription>("/api/subscriptions", input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["subscriptions"] });
    },
  });
}
