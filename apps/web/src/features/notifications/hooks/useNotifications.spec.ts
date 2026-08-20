import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/lib/api-client";
import { withQueryClient } from "@/test/query-client";
import { useNotifications } from "./useNotifications";
import type { Notification } from "../types";

vi.mock("@/lib/api-client", () => ({
  apiClient: { get: vi.fn() },
}));

function makeNotification(overrides: Partial<Notification> = {}): Notification {
  return {
    id: "notif-1",
    userId: "user-1",
    subscriptionId: "sub-1",
    type: "renewal_upcoming",
    message: "Netflix renews in 3 days",
    metadata: null,
    readAt: null,
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

describe("useNotifications", () => {
  beforeEach(() => {
    vi.mocked(apiClient.get).mockReset();
  });

  it("fetches all notifications by default (unreadOnly omitted from the request)", async () => {
    vi.mocked(apiClient.get).mockResolvedValue([makeNotification()]);

    const { result } = renderHook(() => useNotifications(), { wrapper: withQueryClient() });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClient.get).toHaveBeenCalledWith("/api/notifications", { unreadOnly: undefined });
    expect(result.current.data).toHaveLength(1);
  });

  it("requests only unread notifications when unreadOnly is true", async () => {
    vi.mocked(apiClient.get).mockResolvedValue([]);

    const { result } = renderHook(() => useNotifications(true), { wrapper: withQueryClient() });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClient.get).toHaveBeenCalledWith("/api/notifications", { unreadOnly: true });
  });

  it("computes distinct query keys for unreadOnly true vs. false so they cache independently", () => {
    // Two calls with different `unreadOnly` values must not collide in the
    // TanStack Query cache — verified indirectly: both fire their own fetch.
    const client = withQueryClient();
    vi.mocked(apiClient.get).mockResolvedValue([]);

    renderHook(() => useNotifications(false), { wrapper: client });
    renderHook(() => useNotifications(true), { wrapper: client });

    expect(apiClient.get).toHaveBeenCalledWith("/api/notifications", { unreadOnly: undefined });
    expect(apiClient.get).toHaveBeenCalledWith("/api/notifications", { unreadOnly: true });
    expect(apiClient.get).toHaveBeenCalledTimes(2);
  });

  it("surfaces a failed fetch as isError", async () => {
    vi.mocked(apiClient.get).mockRejectedValue(new Error("network down"));

    const { result } = renderHook(() => useNotifications(), { wrapper: withQueryClient() });

    await waitFor(() => expect(result.current.isError).toBe(true));
  });
});
