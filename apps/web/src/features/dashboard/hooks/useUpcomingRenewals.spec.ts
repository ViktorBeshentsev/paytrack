import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/lib/api-client";
import { withQueryClient } from "@/test/query-client";
import { useUpcomingRenewals } from "./useUpcomingRenewals";

vi.mock("@/lib/api-client", () => ({
  apiClient: { get: vi.fn() },
}));

describe("useUpcomingRenewals", () => {
  beforeEach(() => {
    vi.mocked(apiClient.get).mockReset();
  });

  it("defaults to a 30-day window when none is given", async () => {
    vi.mocked(apiClient.get).mockResolvedValue([]);

    const { result } = renderHook(() => useUpcomingRenewals(), { wrapper: withQueryClient() });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClient.get).toHaveBeenCalledWith("/api/dashboard/upcoming-renewals", { days: 30 });
  });

  it("requests the given number of days instead of the default", async () => {
    vi.mocked(apiClient.get).mockResolvedValue([]);

    const { result } = renderHook(() => useUpcomingRenewals(7), { wrapper: withQueryClient() });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClient.get).toHaveBeenCalledWith("/api/dashboard/upcoming-renewals", { days: 7 });
  });

  it("caches distinct periods separately (different days -> a fresh fetch, not the stale cached result)", async () => {
    vi.mocked(apiClient.get)
      .mockResolvedValueOnce([{ id: "sub-1", name: "Netflix" }])
      .mockResolvedValueOnce([{ id: "sub-2", name: "Spotify" }]);
    const wrapper = withQueryClient();

    const thirtyDays = renderHook(() => useUpcomingRenewals(30), { wrapper });
    await waitFor(() => expect(thirtyDays.result.current.isSuccess).toBe(true));

    const sevenDays = renderHook(() => useUpcomingRenewals(7), { wrapper });
    await waitFor(() => expect(sevenDays.result.current.isSuccess).toBe(true));

    expect(apiClient.get).toHaveBeenCalledTimes(2);
    expect(thirtyDays.result.current.data?.[0]?.name).toBe("Netflix");
    expect(sevenDays.result.current.data?.[0]?.name).toBe("Spotify");
  });
});
