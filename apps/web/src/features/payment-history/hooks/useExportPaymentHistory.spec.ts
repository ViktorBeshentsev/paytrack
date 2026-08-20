import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/lib/api-client";
import { withQueryClient } from "@/test/query-client";
import { useExportPaymentHistory } from "./useExportPaymentHistory";

vi.mock("@/lib/api-client", () => ({
  apiClient: { download: vi.fn() },
}));

describe("useExportPaymentHistory", () => {
  beforeEach(() => {
    vi.mocked(apiClient.download).mockReset();
  });

  it("downloads the payment history export CSV when triggered", async () => {
    vi.mocked(apiClient.download).mockResolvedValue(undefined);

    const { result } = renderHook(() => useExportPaymentHistory(), { wrapper: withQueryClient() });
    result.current.mutate();

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClient.download).toHaveBeenCalledWith(
      "/api/payment-history/export.csv",
      "payment-history.csv",
    );
  });

  it("surfaces an error state when the download fails", async () => {
    vi.mocked(apiClient.download).mockRejectedValue(new Error("network down"));

    const { result } = renderHook(() => useExportPaymentHistory(), { wrapper: withQueryClient() });
    result.current.mutate();

    await waitFor(() => expect(result.current.isError).toBe(true));
  });
});
