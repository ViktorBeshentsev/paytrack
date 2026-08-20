import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import { withQueryClient } from "@/test/query-client";
import { useUpdateMonthlyBudget } from "./useUpdateMonthlyBudget";

vi.mock("@/lib/api-client", () => ({
  apiClient: { patch: vi.fn() },
}));

describe("useUpdateMonthlyBudget", () => {
  beforeEach(() => {
    vi.mocked(apiClient.patch).mockReset();
  });

  it("patches the user's monthly budget", async () => {
    vi.mocked(apiClient.patch).mockResolvedValue({ id: "user-1", monthlyBudget: 100 });

    const { result } = renderHook(() => useUpdateMonthlyBudget(), {
      wrapper: withQueryClient(),
    });

    result.current.mutate(100);

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClient.patch).toHaveBeenCalledWith("/api/users/me", { monthlyBudget: 100 });
  });

  it("supports clearing the budget by passing null", async () => {
    vi.mocked(apiClient.patch).mockResolvedValue({ id: "user-1", monthlyBudget: null });

    const { result } = renderHook(() => useUpdateMonthlyBudget(), {
      wrapper: withQueryClient(),
    });

    result.current.mutate(null);

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClient.patch).toHaveBeenCalledWith("/api/users/me", { monthlyBudget: null });
  });

  it("invalidates the profile and dashboard caches on success", async () => {
    vi.mocked(apiClient.patch).mockResolvedValue({ id: "user-1", monthlyBudget: 100 });
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    const { result } = renderHook(() => useUpdateMonthlyBudget(), {
      wrapper: withQueryClient(queryClient),
    });

    result.current.mutate(100);

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["profile"] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["dashboard"] });
  });

  it("does not invalidate the cache when the request fails", async () => {
    vi.mocked(apiClient.patch).mockRejectedValue(new Error("boom"));
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    const { result } = renderHook(() => useUpdateMonthlyBudget(), {
      wrapper: withQueryClient(queryClient),
    });

    result.current.mutate(100);

    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(invalidateSpy).not.toHaveBeenCalled();
  });
});
