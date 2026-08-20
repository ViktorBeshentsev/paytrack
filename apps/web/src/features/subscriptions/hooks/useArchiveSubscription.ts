import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { Subscription } from "../types";
import { apiClient } from "@/lib/api-client";

/**
 * Archiving replaced hard-delete entirely: a subscription with logged
 * payments could never be hard-deleted (the `payment_history` FK is
 * `onDelete: "restrict"`), and archiving sidesteps that friction — it's just
 * a status change, so payment history is untouched either way.
 */
export function useArchiveSubscription() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) =>
      apiClient.patch<Subscription>(`/api/subscriptions/${id}`, { status: "archived" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["subscriptions"] });
    },
  });
}
