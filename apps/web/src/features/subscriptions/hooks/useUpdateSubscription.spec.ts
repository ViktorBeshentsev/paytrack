import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import type { UpdateSubscriptionInput } from "@paytrack/shared-schemas";
import { apiClient } from "@/lib/api-client";
import { withQueryClient } from "@/test/query-client";
import { useUpdateSubscription } from "./useUpdateSubscription";
import { subscriptionQueryKey } from "./useSubscription";

vi.mock("@/lib/api-client", () => ({
  apiClient: { patch: vi.fn() },
}));

const input: UpdateSubscriptionInput = { price: 19.99 };

describe("useUpdateSubscription", () => {
  beforeEach(() => {
    vi.mocked(apiClient.patch).mockReset();
  });

  it("patches the given subscription id with the input", async () => {
    vi.mocked(apiClient.patch).mockResolvedValue({ id: "sub-1", price: "19.99" });

    const { result } = renderHook(() => useUpdateSubscription("sub-1"), {
      wrapper: withQueryClient(),
    });

    result.current.mutate(input);

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClient.patch).toHaveBeenCalledWith("/api/subscriptions/sub-1", input);
  });

  it("updates the cached detail query and invalidates the list on success", async () => {
    const updated = { id: "sub-1", price: "19.99" };
    vi.mocked(apiClient.patch).mockResolvedValue(updated);
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");
    const setQueryDataSpy = vi.spyOn(queryClient, "setQueryData");

    const { result } = renderHook(() => useUpdateSubscription("sub-1"), {
      wrapper: withQueryClient(queryClient),
    });

    result.current.mutate(input);

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(setQueryDataSpy).toHaveBeenCalledWith(subscriptionQueryKey("sub-1"), updated);
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["subscriptions"] });
  });

  it("does not update the cache or invalidate when the request fails", async () => {
    vi.mocked(apiClient.patch).mockRejectedValue(new Error("boom"));
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");
    const setQueryDataSpy = vi.spyOn(queryClient, "setQueryData");

    const { result } = renderHook(() => useUpdateSubscription("sub-1"), {
      wrapper: withQueryClient(queryClient),
    });

    result.current.mutate(input);

    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(setQueryDataSpy).not.toHaveBeenCalled();
    expect(invalidateSpy).not.toHaveBeenCalled();
  });
});
