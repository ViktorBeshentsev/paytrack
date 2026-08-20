import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/lib/api-client";
import { renderWithRouter } from "@/test/render-with-router";
import { SubscriptionDetailPage } from "./SubscriptionDetailPage";
import type { Subscription } from "../types";
import type { PaymentRecord } from "@/features/payment-history/types";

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
    notes: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

function makePayment(overrides: Partial<PaymentRecord> = {}): PaymentRecord {
  return {
    id: "pay-1",
    subscriptionId: "sub-1",
    userId: "user-1",
    amount: "15.99",
    currency: "USD",
    paidOn: "2026-08-01",
    paymentStatus: "paid",
    notes: null,
    createdAt: "2026-08-01T00:00:00.000Z",
    ...overrides,
  };
}

function mockApiGet({
  subscription,
  payments = [],
}: {
  subscription: Subscription | "loading" | "not-found";
  payments?: PaymentRecord[];
}) {
  vi.mocked(apiClient.get).mockImplementation((path: string) => {
    if (path === "/api/notifications") return Promise.resolve([]);
    if (path === "/api/subscriptions/sub-1") {
      if (subscription === "loading") return new Promise(() => {});
      if (subscription === "not-found") return Promise.reject(new Error("Not found"));
      return Promise.resolve(subscription);
    }
    if (path === "/api/subscriptions/sub-1/payments") return Promise.resolve(payments);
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
    vi.mocked(apiClient.patch).mockReset();
    vi.mocked(apiClient.delete).mockReset().mockResolvedValue(undefined);
    vi.mocked(apiClient.download).mockReset().mockResolvedValue(undefined);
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

  it("opens a confirm dialog on delete, only calling the delete endpoint when confirmed", async () => {
    const user = userEvent.setup();
    mockApiGet({ subscription: makeSubscription() });

    renderDetailPage();
    await screen.findByLabelText(/^name$/i);

    await user.click(screen.getByRole("button", { name: "Delete" }));
    const dialog = screen.getByRole("alertdialog");

    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(apiClient.delete).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Delete" }));
    await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Delete" }));

    await waitFor(() => expect(apiClient.delete).toHaveBeenCalledWith("/api/subscriptions/sub-1"));
    await waitFor(() => expect(navigateMock).toHaveBeenCalledWith("/subscriptions"));
  });

  it("surfaces the delete mutation's error message when the delete fails (e.g. a 409 conflict)", async () => {
    const user = userEvent.setup();
    mockApiGet({ subscription: makeSubscription() });
    vi.mocked(apiClient.delete).mockRejectedValue(
      new Error("Cannot delete a subscription with payment history. Delete its payment history first."),
    );

    renderDetailPage();
    await screen.findByLabelText(/^name$/i);

    await user.click(screen.getByRole("button", { name: "Delete" }));
    await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Delete" }));

    expect(
      await screen.findByText(
        "Cannot delete a subscription with payment history. Delete its payment history first.",
      ),
    ).toBeInTheDocument();
    expect(navigateMock).not.toHaveBeenCalled();
  });

  it("renders the payment history section without crashing the page", async () => {
    mockApiGet({
      subscription: makeSubscription(),
      payments: [makePayment({ amount: "15.99", paymentStatus: "paid" })],
    });

    renderDetailPage();

    expect(await screen.findByText("Payment history")).toBeInTheDocument();
    expect(await screen.findByText("$15.99")).toBeInTheDocument();
    expect(screen.getByText("paid")).toBeInTheDocument();
    expect(screen.getByText("paid")).toHaveClass("bg-success/10", "text-success");
  });

  it("exports payment history as CSV, disabling the button while the download is in flight", async () => {
    const user = userEvent.setup();
    mockApiGet({
      subscription: makeSubscription(),
      payments: [makePayment()],
    });
    let resolveDownload: () => void = () => {};
    vi.mocked(apiClient.download).mockReturnValue(
      new Promise((resolve) => {
        resolveDownload = () => resolve(undefined);
      }),
    );

    renderDetailPage();
    await screen.findByText("Payment history");

    const exportButton = screen.getByRole("button", { name: "Export CSV" });
    await user.click(exportButton);

    expect(apiClient.download).toHaveBeenCalledWith(
      "/api/payment-history/export.csv",
      "payment-history.csv",
    );
    expect(await screen.findByRole("button", { name: "Exporting..." })).toBeDisabled();

    resolveDownload();
    expect(await screen.findByRole("button", { name: "Export CSV" })).not.toBeDisabled();
  });

  it("shows an error message when the payment history CSV export fails", async () => {
    const user = userEvent.setup();
    mockApiGet({ subscription: makeSubscription(), payments: [makePayment()] });
    vi.mocked(apiClient.download).mockRejectedValue(new Error("network down"));

    renderDetailPage();
    await screen.findByText("Payment history");

    await user.click(screen.getByRole("button", { name: "Export CSV" }));

    expect(
      await screen.findByText("Failed to export payment history. Please try again."),
    ).toBeInTheDocument();
  });
});
