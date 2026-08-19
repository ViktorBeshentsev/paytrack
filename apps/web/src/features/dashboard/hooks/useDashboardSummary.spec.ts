import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import { withQueryClient } from "@/test/query-client";
import { useDashboardSummary } from "./useDashboardSummary";

vi.mock("@/lib/api-client", () => ({
  apiClient: { get: vi.fn() },
}));

describe("useDashboardSummary", () => {
  beforeEach(() => {
    vi.mocked(apiClient.get).mockReset();
  });

  it("fetches the dashboard summary with no params", async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ totalMonthlySpend: "0", baseCurrency: "USD" });

    const { result } = renderHook(() => useDashboardSummary(), { wrapper: withQueryClient() });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClient.get).toHaveBeenCalledWith("/api/dashboard/summary");
    expect(apiClient.get).toHaveBeenCalledTimes(1);
  });

  it("stores the result under the ['dashboard', 'summary'] query key", async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ totalMonthlySpend: "0", baseCurrency: "USD" });
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });

    const { result } = renderHook(() => useDashboardSummary(), {
      wrapper: withQueryClient(queryClient),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(queryClient.getQueryData(["dashboard", "summary"])).toEqual({
      totalMonthlySpend: "0",
      baseCurrency: "USD",
    });
  });
});
