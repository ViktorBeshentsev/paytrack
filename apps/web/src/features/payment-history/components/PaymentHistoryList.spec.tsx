import type { ComponentProps } from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/lib/api-client";
import { withQueryClient } from "@/test/query-client";
import { PaymentHistoryList } from "./PaymentHistoryList";
import type { PaymentRecord } from "../types";

vi.mock("@/lib/api-client", () => ({
  apiClient: { delete: vi.fn() },
}));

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

function renderList(props: Partial<ComponentProps<typeof PaymentHistoryList>> = {}) {
  return render(
    <PaymentHistoryList
      subscriptionId="sub-1"
      payments={[]}
      isLoading={false}
      isError={false}
      {...props}
    />,
    { wrapper: withQueryClient() },
  );
}

describe("PaymentHistoryList", () => {
  beforeEach(() => {
    vi.mocked(apiClient.delete).mockReset().mockResolvedValue(undefined);
  });

  it("shows a loading state", () => {
    renderList({ isLoading: true });

    expect(screen.getByText("Loading...")).toBeInTheDocument();
  });

  it("shows an error state when not loading and isError is true", () => {
    renderList({ isLoading: false, isError: true });

    expect(screen.getByText("Failed to load payment history.")).toBeInTheDocument();
  });

  it("shows an empty state when there are no payments and no error", () => {
    renderList({ payments: [], isLoading: false, isError: false });

    expect(screen.getByText("No payments logged yet.")).toBeInTheDocument();
  });

  it("renders one row per payment with formatted amount, date, status badge and notes", () => {
    renderList({
      payments: [
        makePayment({
          id: "pay-1",
          amount: "15.99",
          currency: "USD",
          paidOn: "2026-08-01",
          paymentStatus: "paid",
          notes: "Annual discount applied",
        }),
        makePayment({
          id: "pay-2",
          amount: "9.5",
          currency: "EUR",
          paidOn: "2026-07-01",
          paymentStatus: "failed",
          notes: null,
        }),
      ],
    });

    expect(screen.getByText("$15.99")).toBeInTheDocument();
    expect(screen.getByText("Aug 1, 2026")).toBeInTheDocument();
    expect(screen.getByText("paid")).toBeInTheDocument();
    // "paid" reads as a positive/success outcome, not the brand-blue "info"
    // styling `variant="default"` implied before this was fixed.
    expect(screen.getByText("paid")).toHaveClass("bg-success/10", "text-success");
    expect(screen.getByText("Annual discount applied")).toBeInTheDocument();

    expect(screen.getByText(/9[.,]50/)).toBeInTheDocument();
    expect(screen.getByText("Jul 1, 2026")).toBeInTheDocument();
    expect(screen.getByText("failed")).toBeInTheDocument();
    expect(screen.getByText("failed")).toHaveClass("bg-destructive/10", "text-destructive");
  });

  it("opens a confirm dialog on delete, only calling the delete endpoint when confirmed", async () => {
    const user = userEvent.setup();
    renderList({ payments: [makePayment({ id: "pay-1" })] });

    await user.click(screen.getByRole("button", { name: "Delete payment" }));
    const dialog = screen.getByRole("alertdialog");
    expect(dialog).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(apiClient.delete).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Delete payment" }));
    await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Delete" }));

    await waitFor(() => expect(apiClient.delete).toHaveBeenCalledWith("/api/payments/pay-1"));
  });
});
