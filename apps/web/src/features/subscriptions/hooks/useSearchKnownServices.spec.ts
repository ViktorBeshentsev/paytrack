import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/lib/api-client";
import { withQueryClient } from "@/test/query-client";
import { useSearchKnownServices } from "./useSearchKnownServices";

vi.mock("@/lib/api-client", () => ({
  apiClient: { get: vi.fn() },
}));

describe("useSearchKnownServices", () => {
  beforeEach(() => {
    vi.mocked(apiClient.get).mockReset();
  });

  it("does not fetch when the query is empty", () => {
    const { result } = renderHook(() => useSearchKnownServices(""), {
      wrapper: withQueryClient(),
    });

    expect(result.current.fetchStatus).toBe("idle");
    expect(apiClient.get).not.toHaveBeenCalled();
  });

  it("fetches matches for a non-empty query", async () => {
    vi.mocked(apiClient.get).mockResolvedValue([
      { id: "1", name: "Netflix", domain: "netflix.com", category: "entertainment" },
    ]);

    const { result } = renderHook(() => useSearchKnownServices("net"), {
      wrapper: withQueryClient(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClient.get).toHaveBeenCalledWith("/api/known-services", { q: "net" });
    expect(result.current.data).toHaveLength(1);
  });
});
