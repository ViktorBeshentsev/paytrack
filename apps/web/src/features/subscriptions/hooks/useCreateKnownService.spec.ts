import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/lib/api-client";
import { withQueryClient } from "@/test/query-client";
import { useCreateKnownService } from "./useCreateKnownService";

vi.mock("@/lib/api-client", () => ({
  apiClient: { post: vi.fn() },
}));

describe("useCreateKnownService", () => {
  beforeEach(() => {
    vi.mocked(apiClient.post).mockReset();
  });

  it("posts the name and category to create a known service", async () => {
    vi.mocked(apiClient.post).mockResolvedValue({
      id: "1",
      name: "Gym",
      domain: null,
      category: "fitness",
    });

    const { result } = renderHook(() => useCreateKnownService(), {
      wrapper: withQueryClient(),
    });

    result.current.mutate({ name: "Gym", category: "fitness" });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClient.post).toHaveBeenCalledWith("/api/known-services", {
      name: "Gym",
      category: "fitness",
    });
  });
});
