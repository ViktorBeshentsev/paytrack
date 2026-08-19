import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/lib/api-client";
import { renderWithRouter } from "@/test/render-with-router";
import { SubscriptionNewPage } from "./SubscriptionNewPage";

const navigateMock = vi.fn();

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual<typeof import("react-router-dom")>("react-router-dom");
  return { ...actual, useNavigate: () => navigateMock };
});

vi.mock("@/lib/api-client", () => ({
  apiClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

vi.mock("@/lib/auth-client", () => ({
  useSession: () => ({ data: { user: { name: "Jane Doe", image: null } } }),
  signOut: vi.fn(),
}));

describe("SubscriptionNewPage", () => {
  beforeEach(() => {
    navigateMock.mockReset();
    // The name field's autocomplete debounces a known-services search on
    // every keystroke — resolve it to an empty list so it never errors and
    // never blocks on a pending suggestions fetch.
    vi.mocked(apiClient.get).mockReset().mockResolvedValue([]);
    vi.mocked(apiClient.post).mockReset();
  });

  it("submits the filled-in form to the create endpoint and navigates away", async () => {
    const user = userEvent.setup();
    vi.mocked(apiClient.post).mockResolvedValue({ id: "sub-1" });

    renderWithRouter(<SubscriptionNewPage />);

    await user.type(screen.getByLabelText(/^name$/i), "Gym");
    await user.type(screen.getByLabelText(/price/i), "20");
    await user.click(screen.getByRole("button", { name: "Create" }));

    await waitFor(() => expect(apiClient.post).toHaveBeenCalledTimes(1));
    expect(apiClient.post).toHaveBeenCalledWith(
      "/api/subscriptions",
      expect.objectContaining({ name: "Gym", price: 20 }),
    );

    await waitFor(() => expect(navigateMock).toHaveBeenCalledWith("/subscriptions"));
  });

  it("renders the mutation's error message without navigating away", async () => {
    const user = userEvent.setup();
    vi.mocked(apiClient.post).mockRejectedValue(new Error("Name already in use"));

    renderWithRouter(<SubscriptionNewPage />);

    await user.type(screen.getByLabelText(/^name$/i), "Gym");
    await user.type(screen.getByLabelText(/price/i), "20");
    await user.click(screen.getByRole("button", { name: "Create" }));

    expect(await screen.findByText("Name already in use")).toBeInTheDocument();
    expect(navigateMock).not.toHaveBeenCalled();
  });
});
