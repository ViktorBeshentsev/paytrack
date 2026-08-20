import { useMutation } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";

/**
 * Downloads all of the current user's payment history as a CSV file. The
 * server scopes the export to `@CurrentUser()` and sets the filename via
 * `Content-Disposition` — `payment-history.csv` here is just the fallback
 * if that header is ever missing.
 */
export function useExportPaymentHistory() {
  return useMutation({
    mutationFn: () => apiClient.download("/api/payment-history/export.csv", "payment-history.csv"),
  });
}
