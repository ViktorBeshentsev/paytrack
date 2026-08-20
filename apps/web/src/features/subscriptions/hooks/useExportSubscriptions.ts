import { useMutation } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";

/**
 * Downloads all of the current user's subscriptions as a CSV file. The
 * server scopes the export to `@CurrentUser()` and sets the filename via
 * `Content-Disposition` — `subscriptions.csv` here is just the fallback if
 * that header is ever missing.
 */
export function useExportSubscriptions() {
  return useMutation({
    mutationFn: () => apiClient.download("/api/subscriptions/export.csv", "subscriptions.csv"),
  });
}
