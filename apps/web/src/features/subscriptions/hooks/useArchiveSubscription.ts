import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { Subscription } from "../types";
import { apiClient } from "@/lib/api-client";

/**
 * Archiving replaced hard-delete entirely — it's just a status change.
 * Only paused/cancelled subscriptions can be archived (enforced by the
 * backend); the button is hidden for active/trial ones.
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
