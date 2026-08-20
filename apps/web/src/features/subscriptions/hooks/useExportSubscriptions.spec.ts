import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/lib/api-client";
import { withQueryClient } from "@/test/query-client";
import { useExportSubscriptions } from "./useExportSubscriptions";

vi.mock("@/lib/api-client", () => ({
  apiClient: { download: vi.fn() },
}));

describe("useExportSubscriptions", () => {
  beforeEach(() => {
    vi.mocked(apiClient.download).mockReset();
  });

  it("downloads the subscriptions export CSV when triggered", async () => {
    vi.mocked(apiClient.download).mockResolvedValue(undefined);

    const { result } = renderHook(() => useExportSubscriptions(), { wrapper: withQueryClient() });
    result.current.mutate();

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClient.download).toHaveBeenCalledWith(
      "/api/subscriptions/export.csv",
      "subscriptions.csv",
    );
  });

  it("surfaces an error state when the download fails", async () => {
    vi.mocked(apiClient.download).mockRejectedValue(new Error("network down"));

    const { result } = renderHook(() => useExportSubscriptions(), { wrapper: withQueryClient() });
    result.current.mutate();

    await waitFor(() => expect(result.current.isError).toBe(true));
  });
});
