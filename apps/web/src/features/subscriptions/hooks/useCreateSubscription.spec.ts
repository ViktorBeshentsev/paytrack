import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import type { CreateSubscriptionInput } from "@paytrack/shared-schemas";
import { apiClient } from "@/lib/api-client";
import { withQueryClient } from "@/test/query-client";
import { useCreateSubscription } from "./useCreateSubscription";

vi.mock("@/lib/api-client", () => ({
  apiClient: { post: vi.fn() },
}));

const input: CreateSubscriptionInput = {
  name: "Netflix",
  price: 15.99,
  currency: "USD",
  billingCycle: "monthly",
  category: "entertainment",
  nextRenewalDate: "2026-09-01",
  status: "active",
};

describe("useCreateSubscription", () => {
  beforeEach(() => {
    vi.mocked(apiClient.post).mockReset();
  });

  it("posts the input to create a subscription", async () => {
    vi.mocked(apiClient.post).mockResolvedValue({ id: "sub-1", ...input });

    const { result } = renderHook(() => useCreateSubscription(), {
      wrapper: withQueryClient(),
    });

    result.current.mutate(input);

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClient.post).toHaveBeenCalledWith("/api/subscriptions", input);
  });

  it("invalidates the subscriptions cache on success", async () => {
    vi.mocked(apiClient.post).mockResolvedValue({ id: "sub-1", ...input });
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    const { result } = renderHook(() => useCreateSubscription(), {
      wrapper: withQueryClient(queryClient),
    });

    result.current.mutate(input);

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["subscriptions"] });
  });

  it("does not invalidate the cache when the request fails", async () => {
    vi.mocked(apiClient.post).mockRejectedValue(new Error("boom"));
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    const { result } = renderHook(() => useCreateSubscription(), {
      wrapper: withQueryClient(queryClient),
    });

    result.current.mutate(input);

    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(invalidateSpy).not.toHaveBeenCalled();
  });
});
