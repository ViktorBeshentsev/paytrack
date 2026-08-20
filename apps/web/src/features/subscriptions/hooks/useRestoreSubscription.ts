import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { Subscription } from "../types";
import { apiClient } from "@/lib/api-client";

/** Restores an archived subscription back to "active". */
export function useRestoreSubscription() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) =>
      apiClient.patch<Subscription>(`/api/subscriptions/${id}`, { status: "active" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["subscriptions"] });
    },
  });
}
