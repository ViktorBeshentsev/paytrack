import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import { withQueryClient } from "@/test/query-client";
import { useDeletePayment } from "./useDeletePayment";
import { paymentsQueryKey } from "./usePayments";

vi.mock("@/lib/api-client", () => ({
  apiClient: { delete: vi.fn() },
}));

describe("useDeletePayment", () => {
  beforeEach(() => {
    vi.mocked(apiClient.delete).mockReset();
  });

  it("DELETEs the given payment id", async () => {
    vi.mocked(apiClient.delete).mockResolvedValue(undefined);

    const { result } = renderHook(() => useDeletePayment("sub-1"), {
      wrapper: withQueryClient(),
    });

    result.current.mutate("payment-1");

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClient.delete).toHaveBeenCalledWith("/api/payments/payment-1");
  });

  it("invalidates that subscription's payments cache on success", async () => {
    vi.mocked(apiClient.delete).mockResolvedValue(undefined);
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    const { result } = renderHook(() => useDeletePayment("sub-1"), {
      wrapper: withQueryClient(queryClient),
    });

    result.current.mutate("payment-1");

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: paymentsQueryKey("sub-1") });
  });

  it("does not invalidate the cache when the request fails", async () => {
    vi.mocked(apiClient.delete).mockRejectedValue(new Error("boom"));
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    const { result } = renderHook(() => useDeletePayment("sub-1"), {
      wrapper: withQueryClient(queryClient),
    });

    result.current.mutate("payment-1");

    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(invalidateSpy).not.toHaveBeenCalled();
  });
});
