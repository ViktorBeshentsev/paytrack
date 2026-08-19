import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/lib/api-client";
import { withQueryClient } from "@/test/query-client";
import { subscriptionQueryKey, useSubscription } from "./useSubscription";

vi.mock("@/lib/api-client", () => ({
  apiClient: { get: vi.fn() },
}));

describe("subscriptionQueryKey", () => {
  it("builds a detail key scoped to the given id", () => {
    expect(subscriptionQueryKey("sub-1")).toEqual(["subscriptions", "detail", "sub-1"]);
  });
});

describe("useSubscription", () => {
  beforeEach(() => {
    vi.mocked(apiClient.get).mockReset();
  });

  it("fetches the subscription by id when an id is given", async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ id: "sub-1", name: "Netflix" });

    const { result } = renderHook(() => useSubscription("sub-1"), {
      wrapper: withQueryClient(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClient.get).toHaveBeenCalledWith("/api/subscriptions/sub-1");
  });

  it("does not fetch when id is undefined", () => {
    const { result } = renderHook(() => useSubscription(undefined), {
      wrapper: withQueryClient(),
    });

    expect(result.current.fetchStatus).toBe("idle");
    expect(result.current.isPending).toBe(true);
    expect(apiClient.get).not.toHaveBeenCalled();
  });
});
