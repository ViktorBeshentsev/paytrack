import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/lib/api-client";
import { withQueryClient } from "@/test/query-client";
import { useProfile } from "./useProfile";
import type { UserProfile } from "../types";

vi.mock("@/lib/api-client", () => ({
  apiClient: { get: vi.fn() },
}));

describe("useProfile", () => {
  beforeEach(() => {
    vi.mocked(apiClient.get).mockReset();
  });

  it("fetches the current user's profile", async () => {
    const profile: UserProfile = {
      name: "Ada",
      email: "ada@example.com",
      image: null,
      createdAt: "2026-01-01T00:00:00.000Z",
      baseCurrency: "USD",
      monthlyBudget: null,
      estimatedTotalSpent: 120,
      activeSubscriptionCount: 2,
    };
    vi.mocked(apiClient.get).mockResolvedValue(profile);

    const { result } = renderHook(() => useProfile(), { wrapper: withQueryClient() });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClient.get).toHaveBeenCalledWith("/api/users/me");
    expect(result.current.data).toEqual(profile);
  });
});
