import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import { withQueryClient } from "@/test/query-client";
import { useUpdateBaseCurrency } from "./useUpdateBaseCurrency";

vi.mock("@/lib/api-client", () => ({
  apiClient: { patch: vi.fn() },
}));

describe("useUpdateBaseCurrency", () => {
  beforeEach(() => {
    vi.mocked(apiClient.patch).mockReset();
  });

  it("patches the user's base currency", async () => {
    vi.mocked(apiClient.patch).mockResolvedValue({ id: "user-1", baseCurrency: "EUR" });

    const { result } = renderHook(() => useUpdateBaseCurrency(), {
      wrapper: withQueryClient(),
    });

    result.current.mutate("EUR");

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClient.patch).toHaveBeenCalledWith("/api/users/me", { baseCurrency: "EUR" });
  });

  it("invalidates the dashboard cache on success (every dashboard endpoint re-reads baseCurrency)", async () => {
    vi.mocked(apiClient.patch).mockResolvedValue({ id: "user-1", baseCurrency: "EUR" });
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    const { result } = renderHook(() => useUpdateBaseCurrency(), {
      wrapper: withQueryClient(queryClient),
    });

    result.current.mutate("EUR");

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["dashboard"] });
  });

  it("does not invalidate the cache when the request fails", async () => {
    vi.mocked(apiClient.patch).mockRejectedValue(new Error("boom"));
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    const { result } = renderHook(() => useUpdateBaseCurrency(), {
      wrapper: withQueryClient(queryClient),
    });

    result.current.mutate("EUR");

    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(invalidateSpy).not.toHaveBeenCalled();
  });
});
