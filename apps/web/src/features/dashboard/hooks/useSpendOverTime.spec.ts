import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/lib/api-client";
import { withQueryClient } from "@/test/query-client";
import { useSpendOverTime } from "./useSpendOverTime";

vi.mock("@/lib/api-client", () => ({
  apiClient: { get: vi.fn() },
}));

describe("useSpendOverTime", () => {
  beforeEach(() => {
    vi.mocked(apiClient.get).mockReset();
  });

  it("defaults to a 12-month period when none is given", async () => {
    vi.mocked(apiClient.get).mockResolvedValue([]);

    const { result } = renderHook(() => useSpendOverTime(), { wrapper: withQueryClient() });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClient.get).toHaveBeenCalledWith("/api/dashboard/spend-over-time", { months: 12 });
  });

  it("requests the given period instead of the default (backs the dashboard's period selector)", async () => {
    vi.mocked(apiClient.get).mockResolvedValue([]);

    const { result } = renderHook(() => useSpendOverTime(3), { wrapper: withQueryClient() });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClient.get).toHaveBeenCalledWith("/api/dashboard/spend-over-time", { months: 3 });
  });

  it("caches distinct periods separately (different months -> a fresh fetch, not the stale cached result)", async () => {
    vi.mocked(apiClient.get)
      .mockResolvedValueOnce([{ month: "2026-01", totalMonthlySpend: 10 }])
      .mockResolvedValueOnce([{ month: "2026-01", totalMonthlySpend: 99 }]);
    const wrapper = withQueryClient();

    const twelveMonths = renderHook(() => useSpendOverTime(12), { wrapper });
    await waitFor(() => expect(twelveMonths.result.current.isSuccess).toBe(true));

    const sixMonths = renderHook(() => useSpendOverTime(6), { wrapper });
    await waitFor(() => expect(sixMonths.result.current.isSuccess).toBe(true));

    expect(apiClient.get).toHaveBeenCalledTimes(2);
    expect(twelveMonths.result.current.data?.[0]?.totalMonthlySpend).toBe(10);
    expect(sixMonths.result.current.data?.[0]?.totalMonthlySpend).toBe(99);
  });
});
