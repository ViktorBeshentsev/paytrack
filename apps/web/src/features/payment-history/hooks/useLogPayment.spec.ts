import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import type { CreatePaymentInput } from "@paytrack/shared-schemas";
import { apiClient } from "@/lib/api-client";
import { withQueryClient } from "@/test/query-client";
import { useLogPayment } from "./useLogPayment";
import { paymentsQueryKey } from "./usePayments";

vi.mock("@/lib/api-client", () => ({
  apiClient: { post: vi.fn() },
}));

const input: CreatePaymentInput = {
  amount: 9.99,
  currency: "USD",
  paidOn: "2026-08-01",
  paymentStatus: "paid",
};

describe("useLogPayment", () => {
  beforeEach(() => {
    vi.mocked(apiClient.post).mockReset();
  });

  it("posts the payment for the given subscription id", async () => {
    vi.mocked(apiClient.post).mockResolvedValue({ id: "payment-1", ...input });

    const { result } = renderHook(() => useLogPayment("sub-1"), { wrapper: withQueryClient() });

    result.current.mutate(input);

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClient.post).toHaveBeenCalledWith("/api/subscriptions/sub-1/payments", input);
  });

  it("invalidates that subscription's payments cache on success", async () => {
    vi.mocked(apiClient.post).mockResolvedValue({ id: "payment-1", ...input });
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    const { result } = renderHook(() => useLogPayment("sub-1"), {
      wrapper: withQueryClient(queryClient),
    });

    result.current.mutate(input);

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: paymentsQueryKey("sub-1") });
  });

  it("does not invalidate the cache when the request fails", async () => {
    vi.mocked(apiClient.post).mockRejectedValue(new Error("boom"));
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    const { result } = renderHook(() => useLogPayment("sub-1"), {
      wrapper: withQueryClient(queryClient),
    });

    result.current.mutate(input);

    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(invalidateSpy).not.toHaveBeenCalled();
  });
});
