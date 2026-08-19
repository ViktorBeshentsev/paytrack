import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import { withQueryClient } from "@/test/query-client";
import { useDeleteSubscription } from "./useDeleteSubscription";

vi.mock("@/lib/api-client", () => ({
  apiClient: { delete: vi.fn() },
}));

describe("useDeleteSubscription", () => {
  beforeEach(() => {
    vi.mocked(apiClient.delete).mockReset();
  });

  it("DELETEs the given subscription id", async () => {
    vi.mocked(apiClient.delete).mockResolvedValue(undefined);

    const { result } = renderHook(() => useDeleteSubscription(), {
      wrapper: withQueryClient(),
    });

    result.current.mutate("sub-1");

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClient.delete).toHaveBeenCalledWith("/api/subscriptions/sub-1");
  });

  it("invalidates the subscriptions cache on success", async () => {
    vi.mocked(apiClient.delete).mockResolvedValue(undefined);
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    const { result } = renderHook(() => useDeleteSubscription(), {
      wrapper: withQueryClient(queryClient),
    });

    result.current.mutate("sub-1");

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["subscriptions"] });
  });

  it("does not invalidate the cache when the request fails", async () => {
    vi.mocked(apiClient.delete).mockRejectedValue(new Error("boom"));
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    const { result } = renderHook(() => useDeleteSubscription(), {
      wrapper: withQueryClient(queryClient),
    });

    result.current.mutate("sub-1");

    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(invalidateSpy).not.toHaveBeenCalled();
  });
});
