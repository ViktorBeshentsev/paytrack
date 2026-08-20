import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import { withQueryClient } from "@/test/query-client";
import { useArchiveSubscription } from "./useArchiveSubscription";

vi.mock("@/lib/api-client", () => ({
  apiClient: { patch: vi.fn() },
}));

describe("useArchiveSubscription", () => {
  beforeEach(() => {
    vi.mocked(apiClient.patch).mockReset();
  });

  it("patches the subscription's status to archived", async () => {
    vi.mocked(apiClient.patch).mockResolvedValue({ id: "sub-1", status: "archived" });

    const { result } = renderHook(() => useArchiveSubscription(), {
      wrapper: withQueryClient(),
    });

    result.current.mutate("sub-1");

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClient.patch).toHaveBeenCalledWith("/api/subscriptions/sub-1", {
      status: "archived",
    });
  });

  it("invalidates the subscriptions list cache on success", async () => {
    vi.mocked(apiClient.patch).mockResolvedValue({ id: "sub-1", status: "archived" });
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    const { result } = renderHook(() => useArchiveSubscription(), {
      wrapper: withQueryClient(queryClient),
    });

    result.current.mutate("sub-1");

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["subscriptions"] });
  });
});
