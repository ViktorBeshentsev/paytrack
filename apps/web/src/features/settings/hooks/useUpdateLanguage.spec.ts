import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import i18n from "@/lib/i18n";
import { withQueryClient } from "@/test/query-client";
import { useUpdateLanguage } from "./useUpdateLanguage";

vi.mock("@/lib/api-client", () => ({
  apiClient: { patch: vi.fn() },
}));

describe("useUpdateLanguage", () => {
  beforeEach(() => {
    vi.mocked(apiClient.patch).mockReset();
  });

  it("patches the user's language", async () => {
    vi.mocked(apiClient.patch).mockResolvedValue({ id: "user-1", language: "ru" });

    const { result } = renderHook(() => useUpdateLanguage(), {
      wrapper: withQueryClient(),
    });

    result.current.mutate("ru");

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClient.patch).toHaveBeenCalledWith("/api/users/me", { language: "ru" });
  });

  it("switches the active i18next language immediately on success", async () => {
    vi.mocked(apiClient.patch).mockResolvedValue({ id: "user-1", language: "uk" });
    const changeLanguageSpy = vi.spyOn(i18n, "changeLanguage");

    const { result } = renderHook(() => useUpdateLanguage(), {
      wrapper: withQueryClient(),
    });

    result.current.mutate("uk");

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(changeLanguageSpy).toHaveBeenCalledWith("uk");
  });

  it("invalidates the profile cache on success", async () => {
    vi.mocked(apiClient.patch).mockResolvedValue({ id: "user-1", language: "ru" });
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

    const { result } = renderHook(() => useUpdateLanguage(), {
      wrapper: withQueryClient(queryClient),
    });

    result.current.mutate("ru");

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["profile"] });
  });

  it("does not invalidate the cache or change language when the request fails", async () => {
    vi.mocked(apiClient.patch).mockRejectedValue(new Error("boom"));
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");
    const changeLanguageSpy = vi.spyOn(i18n, "changeLanguage");

    const { result } = renderHook(() => useUpdateLanguage(), {
      wrapper: withQueryClient(queryClient),
    });

    result.current.mutate("ru");

    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(invalidateSpy).not.toHaveBeenCalled();
    expect(changeLanguageSpy).not.toHaveBeenCalled();
  });
});
