import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { Subscription } from "../types";
import { apiClient } from "@/lib/api-client";

/**
 * Restores an archived subscription back to "paused" — not "active" — so it
 * doesn't silently resume counting as active spend; the user re-activates it
 * explicitly (via Edit) if they want it billing again.
 */
export function useRestoreSubscription() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) =>
      apiClient.patch<Subscription>(`/api/subscriptions/${id}`, { status: "paused" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["subscriptions"] });
    },
  });
}
