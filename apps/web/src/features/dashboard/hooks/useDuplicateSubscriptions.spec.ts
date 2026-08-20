import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/lib/api-client";
import { withQueryClient } from "@/test/query-client";
import { useDuplicateSubscriptions } from "./useDuplicateSubscriptions";

vi.mock("@/lib/api-client", () => ({
  apiClient: { get: vi.fn() },
}));

describe("useDuplicateSubscriptions", () => {
  beforeEach(() => {
    vi.mocked(apiClient.get).mockReset();
  });

  it("fetches duplicate subscription groups", async () => {
    const groups = [
      {
        knownServiceId: "svc-1",
        label: "Netflix",
        category: "streaming",
        subscriptions: [
          { id: "sub-1", name: "Netflix", price: 15.99, currency: "USD", billingCycle: "monthly" },
          { id: "sub-2", name: "Netflix Premium", price: 22, currency: "USD", billingCycle: "monthly" },
        ],
      },
    ];
    vi.mocked(apiClient.get).mockResolvedValue(groups);

    const { result } = renderHook(() => useDuplicateSubscriptions(), {
      wrapper: withQueryClient(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClient.get).toHaveBeenCalledWith("/api/dashboard/duplicate-subscriptions");
    expect(result.current.data).toEqual(groups);
  });
});
