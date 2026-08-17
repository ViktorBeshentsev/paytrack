import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/lib/api-client";
import { authClient } from "@/lib/auth-client";
import { withQueryClient } from "@/test/query-client";
import { useUpdateAvatar } from "./useUpdateAvatar";

vi.mock("@/lib/api-client", () => ({
  apiClient: { patch: vi.fn() },
}));

vi.mock("@/lib/auth-client", () => ({
  authClient: { $store: { notify: vi.fn() } },
}));

describe("useUpdateAvatar", () => {
  beforeEach(() => {
    vi.mocked(apiClient.patch).mockReset();
    vi.mocked(authClient.$store.notify).mockReset();
  });

  it("sends the data URI to PATCH /api/users/me and refreshes the session on success", async () => {
    vi.mocked(apiClient.patch).mockResolvedValue({});

    const { result } = renderHook(() => useUpdateAvatar(), { wrapper: withQueryClient() });
    result.current.mutate("data:image/png;base64,abc");

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClient.patch).toHaveBeenCalledWith("/api/users/me", {
      image: "data:image/png;base64,abc",
    });
    // The reactive session store (used by useSession()) is only updated by
    // flipping $sessionSignal — a plain authClient.getSession() call does
    // NOT write into it, so this is the actual mechanism that must fire.
    expect(authClient.$store.notify).toHaveBeenCalledWith("$sessionSignal");
  });

  it("sends null to remove the avatar", async () => {
    vi.mocked(apiClient.patch).mockResolvedValue({});

    const { result } = renderHook(() => useUpdateAvatar(), { wrapper: withQueryClient() });
    result.current.mutate(null);

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(apiClient.patch).toHaveBeenCalledWith("/api/users/me", { image: null });
  });
});
