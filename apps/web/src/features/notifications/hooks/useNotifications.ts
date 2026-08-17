import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import type { Notification } from "../types";

/**
 * Polls every 60s per the plan (no WebSocket for MVP) so the bell's unread
 * count and list stay reasonably fresh without extra infrastructure.
 */
export function useNotifications(unreadOnly = false) {
  return useQuery({
    queryKey: ["notifications", { unreadOnly }] as const,
    queryFn: () =>
      apiClient.get<Notification[]>("/api/notifications", { unreadOnly: unreadOnly || undefined }),
    refetchInterval: 60_000,
  });
}
