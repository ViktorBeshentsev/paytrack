import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/lib/api-client";
import { withQueryClient } from "@/test/query-client";
import { paymentsQueryKey, usePayments } from "./usePayments";

vi.mock("@/lib/api-client", () => ({
  apiClient: { get: vi.fn() },
}));

describe("paymentsQueryKey", () => {
  it("builds a key scoped to the given subscription id", () => {
    expect(paymentsQueryKey("sub-1")).toEqual(["payments", "sub-1"]);
  });
});

describe("usePayments", () => {
  beforeEach(() => {
    vi.mocked(apiClient.get).mockReset();
  });

  it("fetches the payment history for the given subscription id", async () => {
    vi.mocked(apiClient.get).mockResolvedValue([]);

    const { result } = renderHook(() => usePayments("sub-1"), { wrapper: withQueryClient() });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClient.get).toHaveBeenCalledWith("/api/subscriptions/sub-1/payments");
  });

  it("does not fetch when subscriptionId is undefined", () => {
    const { result } = renderHook(() => usePayments(undefined), { wrapper: withQueryClient() });

    expect(result.current.fetchStatus).toBe("idle");
    expect(result.current.isPending).toBe(true);
    expect(apiClient.get).not.toHaveBeenCalled();
  });
});
