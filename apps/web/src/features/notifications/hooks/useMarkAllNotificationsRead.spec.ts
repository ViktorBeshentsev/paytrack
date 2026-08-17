import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import { withQueryClient } from "@/test/query-client";
import { useMarkAllNotificationsRead } from "./useMarkAllNotificationsRead";

vi.mock("@/lib/api-client", () => ({
  apiClient: { patch: vi.fn() },
}));

describe("useMarkAllNotificationsRead", () => {
  beforeEach(() => {
    vi.mocked(apiClient.patch).mockReset();
  });

  it("PATCHes the mark-all-as-read endpoint with no id", async () => {
    vi.mocked(apiClient.patch).mockResolvedValue([]);

    const { result } = renderHook(() => useMarkAllNotificationsRead(), {
      wrapper: withQueryClient(),
    });
    result.current.mutate();

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClient.patch).toHaveBeenCalledWith("/api/notifications/read-all");
  });

  it("invalidates the notifications cache on success", async () => {
    vi.mocked(apiClient.patch).mockResolvedValue([]);
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    const { result } = renderHook(() => useMarkAllNotificationsRead(), {
      wrapper: withQueryClient(queryClient),
    });
    result.current.mutate();

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["notifications"] });
  });
});
