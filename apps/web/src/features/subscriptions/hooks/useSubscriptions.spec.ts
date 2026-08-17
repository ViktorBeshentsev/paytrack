import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/lib/api-client";
import { withQueryClient } from "@/test/query-client";
import { subscriptionsQueryKey, useSubscriptions } from "./useSubscriptions";

vi.mock("@/lib/api-client", () => ({
  apiClient: { get: vi.fn() },
}));

describe("subscriptionsQueryKey", () => {
  it("defaults to an empty filters object when none is given", () => {
    expect(subscriptionsQueryKey()).toEqual(["subscriptions", {}]);
  });

  it("produces distinct keys per filter combination so each filter set caches separately", () => {
    const active = subscriptionsQueryKey({ status: "active" });
    const paused = subscriptionsQueryKey({ status: "paused" });

    expect(active).toEqual(["subscriptions", { status: "active" }]);
    expect(paused).toEqual(["subscriptions", { status: "paused" }]);
    expect(active).not.toEqual(paused);
  });
});

describe("useSubscriptions", () => {
  beforeEach(() => {
    vi.mocked(apiClient.get).mockReset();
  });

  it("fetches with no filters by default", async () => {
    vi.mocked(apiClient.get).mockResolvedValue([]);

    const { result } = renderHook(() => useSubscriptions(), { wrapper: withQueryClient() });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClient.get).toHaveBeenCalledWith("/api/subscriptions", {
      status: undefined,
      category: undefined,
    });
  });

  it("passes the status and category filters through to the request", async () => {
    vi.mocked(apiClient.get).mockResolvedValue([]);

    const { result } = renderHook(
      () => useSubscriptions({ status: "cancelled", category: "entertainment" }),
      { wrapper: withQueryClient() },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClient.get).toHaveBeenCalledWith("/api/subscriptions", {
      status: "cancelled",
      category: "entertainment",
    });
  });
});
