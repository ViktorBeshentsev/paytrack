import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/lib/api-client";
import { withQueryClient } from "@/test/query-client";
import { AvatarUploader } from "./AvatarUploader";

vi.mock("@/lib/api-client", () => ({
  apiClient: { patch: vi.fn() },
}));

vi.mock("@/lib/auth-client", () => ({
  authClient: { $store: { notify: vi.fn() } },
}));

function renderUploader(props: Partial<{ image: string | null; name: string }> = {}) {
  const Wrapper = withQueryClient();
  return render(
    <AvatarUploader image={props.image ?? null} name={props.name ?? "Ada"} />,
    { wrapper: Wrapper },
  );
}

describe("AvatarUploader", () => {
  beforeEach(() => {
    vi.mocked(apiClient.patch).mockReset().mockResolvedValue({});
  });

  it("shows initials when there is no image", () => {
    renderUploader({ image: null, name: "Ada" });
    expect(screen.getByText("A")).toBeInTheDocument();
  });

  it("uploads a selected image file as a data URI", async () => {
    const user = userEvent.setup();
    renderUploader();

    const file = new File(["fake-image-bytes"], "avatar.png", { type: "image/png" });
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    await user.upload(input, file);

    await waitFor(() => expect(apiClient.patch).toHaveBeenCalledTimes(1));
    const [path, body] = vi.mocked(apiClient.patch).mock.calls[0]!;
    expect(path).toBe("/api/users/me");
    expect((body as { image: string }).image).toMatch(/^data:/);
  });

  it("rejects an oversized file without calling the API", async () => {
    const user = userEvent.setup();
    renderUploader();

    // Data URIs are ~33% larger than the raw bytes; base64-encoding
    // ~1.6MB of 'a' bytes comfortably exceeds the 2,000,000-char cap.
    const oversized = new File([new Uint8Array(1_600_000)], "big.png", { type: "image/png" });
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    await user.upload(input, oversized);

    await waitFor(() =>
      expect(screen.getByText(/too large/i)).toBeInTheDocument(),
    );
    expect(apiClient.patch).not.toHaveBeenCalled();
  });

  it("removes the avatar", async () => {
    const user = userEvent.setup();
    renderUploader({ image: "data:image/png;base64,abc" });

    await user.click(screen.getByRole("button", { name: /remove/i }));

    await waitFor(() =>
      expect(apiClient.patch).toHaveBeenCalledWith("/api/users/me", { image: null }),
    );
  });
});
