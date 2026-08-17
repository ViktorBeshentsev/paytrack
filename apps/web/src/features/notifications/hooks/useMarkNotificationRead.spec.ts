import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import { withQueryClient } from "@/test/query-client";
import { useMarkNotificationRead } from "./useMarkNotificationRead";

vi.mock("@/lib/api-client", () => ({
  apiClient: { patch: vi.fn() },
}));

describe("useMarkNotificationRead", () => {
  beforeEach(() => {
    vi.mocked(apiClient.patch).mockReset();
  });

  it("PATCHes the given notification id", async () => {
    vi.mocked(apiClient.patch).mockResolvedValue({});

    const { result } = renderHook(() => useMarkNotificationRead(), {
      wrapper: withQueryClient(),
    });
    result.current.mutate("notif-1");

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClient.patch).toHaveBeenCalledWith("/api/notifications/notif-1/read");
  });

  it("invalidates the notifications cache on success so the bell/list refetch", async () => {
    vi.mocked(apiClient.patch).mockResolvedValue({});
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    const { result } = renderHook(() => useMarkNotificationRead(), {
      wrapper: withQueryClient(queryClient),
    });
    result.current.mutate("notif-1");

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["notifications"] });
  });

  it("does not invalidate the cache when the request fails", async () => {
    vi.mocked(apiClient.patch).mockRejectedValue(new Error("boom"));
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    const { result } = renderHook(() => useMarkNotificationRead(), {
      wrapper: withQueryClient(queryClient),
    });
    result.current.mutate("notif-1");

    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(invalidateSpy).not.toHaveBeenCalled();
  });
});
