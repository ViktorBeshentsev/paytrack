import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/lib/api-client";
import { renderWithRouter } from "@/test/render-with-router";
import { SubscriptionDetailPage } from "./SubscriptionDetailPage";
import type { Subscription } from "../types";

const navigateMock = vi.fn();

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual<typeof import("react-router-dom")>("react-router-dom");
  return { ...actual, useNavigate: () => navigateMock };
});

vi.mock("@/lib/api-client", () => ({
  apiClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn(), download: vi.fn() },
}));

vi.mock("@/lib/auth-client", () => ({
  useSession: () => ({ data: { user: { name: "Jane Doe", image: null } } }),
  signOut: vi.fn(),
}));

function makeSubscription(overrides: Partial<Subscription> = {}): Subscription {
  return {
    id: "sub-1",
    userId: "user-1",
    name: "Netflix",
    price: "15.99",
    currency: "USD",
    billingCycle: "monthly",
    customIntervalDays: null,
    category: "entertainment",
    nextRenewalDate: "2026-09-01",
    status: "active",
    trialEndDate: null,
    archivedAt: null,
    notes: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

function mockApiGet({
  subscription,
}: {
  subscription: Subscription | "loading" | "not-found";
}) {
  vi.mocked(apiClient.get).mockImplementation((path: string) => {
    if (path === "/api/notifications") return Promise.resolve([]);
    if (path === "/api/subscriptions/sub-1") {
      if (subscription === "loading") return new Promise(() => {});
      if (subscription === "not-found") return Promise.reject(new Error("Not found"));
      return Promise.resolve(subscription);
    }
    return Promise.reject(new Error(`unexpected path: ${path}`));
  });
}

function renderDetailPage() {
  return renderWithRouter(<SubscriptionDetailPage />, {
    initialEntries: ["/subscriptions/sub-1"],
    path: "/subscriptions/:id",
  });
}

describe("SubscriptionDetailPage", () => {
  beforeEach(() => {
    navigateMock.mockReset();
    vi.mocked(apiClient.get).mockReset();
    vi.mocked(apiClient.patch).mockReset().mockResolvedValue(undefined);
  });

  it("shows a loading state while the subscription is being fetched", () => {
    mockApiGet({ subscription: "loading" });

    renderDetailPage();

    expect(screen.getByText("Loading...")).toBeInTheDocument();
  });

  it("shows a not-found state when the subscription fetch fails", async () => {
    mockApiGet({ subscription: "not-found" });

    renderDetailPage();

    expect(await screen.findByText("Subscription not found.")).toBeInTheDocument();
  });

  it("pre-fills the form from the fetched subscription", async () => {
    mockApiGet({ subscription: makeSubscription({ name: "Netflix", price: "15.99" }) });

    renderDetailPage();

    expect(await screen.findByLabelText(/^name$/i)).toHaveValue("Netflix");
    expect(screen.getByLabelText(/price/i)).toHaveValue(15.99);
  });

  it("submits an edit to the update endpoint and navigates away on success", async () => {
    const user = userEvent.setup();
    mockApiGet({ subscription: makeSubscription() });
    vi.mocked(apiClient.patch).mockResolvedValue(makeSubscription({ name: "Netflix Premium" }));

    renderDetailPage();

    await screen.findByLabelText(/^name$/i);
    await user.clear(screen.getByLabelText(/^name$/i));
    await user.type(screen.getByLabelText(/^name$/i), "Netflix Premium");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() =>
      expect(apiClient.patch).toHaveBeenCalledWith(
        "/api/subscriptions/sub-1",
        expect.objectContaining({ name: "Netflix Premium" }),
      ),
    );
    await waitFor(() => expect(navigateMock).toHaveBeenCalledWith("/subscriptions"));
  });

  it("archives a subscription immediately (no confirm dialog) and navigates away on success", async () => {
    const user = userEvent.setup();
    mockApiGet({ subscription: makeSubscription({ status: "paused" }) });

    renderDetailPage();
    await screen.findByLabelText(/^name$/i);

    await user.click(screen.getByRole("button", { name: "Archive" }));

    await waitFor(() =>
      expect(apiClient.patch).toHaveBeenCalledWith("/api/subscriptions/sub-1", { status: "archived" }),
    );
    await waitFor(() => expect(navigateMock).toHaveBeenCalledWith("/subscriptions"));
  });

  it("shows a read-only summary (no editable form) with a Restore button for an already-archived subscription, and restores it to paused", async () => {
    const user = userEvent.setup();
    mockApiGet({
      subscription: makeSubscription({
        status: "archived",
        nextRenewalDate: null,
        notes: "Shared family plan",
      }),
    });

    renderDetailPage();
    await screen.findByText(/Netflix/);

    expect(screen.queryByLabelText(/^name$/i)).not.toBeInTheDocument();
    expect(screen.getByText(/archived and can't be edited/i)).toBeInTheDocument();
    expect(screen.getByText("Shared family plan")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Archive" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Restore" }));

    await waitFor(() =>
      expect(apiClient.patch).toHaveBeenCalledWith("/api/subscriptions/sub-1", { status: "paused" }),
    );
    await waitFor(() => expect(navigateMock).toHaveBeenCalledWith("/subscriptions"));
  });

  it("shows neither Archive nor Restore for an active subscription", async () => {
    mockApiGet({ subscription: makeSubscription({ status: "active" }) });

    renderDetailPage();
    await screen.findByLabelText(/^name$/i);

    expect(screen.queryByRole("button", { name: "Archive" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Restore" })).not.toBeInTheDocument();
  });

  it("surfaces the archive mutation's error message when it fails", async () => {
    const user = userEvent.setup();
    mockApiGet({ subscription: makeSubscription({ status: "paused" }) });
    vi.mocked(apiClient.patch).mockRejectedValue(new Error("network down"));

    renderDetailPage();
    await screen.findByLabelText(/^name$/i);

    await user.click(screen.getByRole("button", { name: "Archive" }));

    expect(await screen.findByText("network down")).toBeInTheDocument();
    expect(navigateMock).not.toHaveBeenCalled();
  });
});
