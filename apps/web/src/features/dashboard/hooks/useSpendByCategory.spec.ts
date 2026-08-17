import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/lib/api-client";
import { withQueryClient } from "@/test/query-client";
import { useSpendByCategory } from "./useSpendByCategory";

vi.mock("@/lib/api-client", () => ({
  apiClient: { get: vi.fn() },
}));

describe("useSpendByCategory", () => {
  beforeEach(() => {
    vi.mocked(apiClient.get).mockReset();
  });

  it("defaults to a 12-month period when none is given", async () => {
    vi.mocked(apiClient.get).mockResolvedValue([]);

    const { result } = renderHook(() => useSpendByCategory(), { wrapper: withQueryClient() });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClient.get).toHaveBeenCalledWith("/api/dashboard/spend-by-category", { months: 12 });
  });

  it("requests the given period instead of the default (backs the dashboard's period selector)", async () => {
    vi.mocked(apiClient.get).mockResolvedValue([]);

    const { result } = renderHook(() => useSpendByCategory(9), { wrapper: withQueryClient() });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClient.get).toHaveBeenCalledWith("/api/dashboard/spend-by-category", { months: 9 });
  });

  it("caches distinct periods separately (different months -> a fresh fetch, not the stale cached result)", async () => {
    vi.mocked(apiClient.get)
      .mockResolvedValueOnce([{ category: "entertainment", totalSpend: 120 }])
      .mockResolvedValueOnce([{ category: "entertainment", totalSpend: 30 }]);
    const wrapper = withQueryClient();

    const twelveMonths = renderHook(() => useSpendByCategory(12), { wrapper });
    await waitFor(() => expect(twelveMonths.result.current.isSuccess).toBe(true));

    const threeMonths = renderHook(() => useSpendByCategory(3), { wrapper });
    await waitFor(() => expect(threeMonths.result.current.isSuccess).toBe(true));

    expect(apiClient.get).toHaveBeenCalledTimes(2);
    expect(twelveMonths.result.current.data?.[0]?.totalSpend).toBe(120);
    expect(threeMonths.result.current.data?.[0]?.totalSpend).toBe(30);
  });
});
