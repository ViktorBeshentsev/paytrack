import type { ComponentProps } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/lib/api-client";
import { withQueryClient } from "@/test/query-client";
import { LogPaymentDialog } from "./LogPaymentDialog";

vi.mock("@/lib/api-client", () => ({
  apiClient: { post: vi.fn() },
}));

/** "YYYY-MM-DD" for today, matching the component's own `todayIsoDate()`. */
function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function renderDialog(props: Partial<ComponentProps<typeof LogPaymentDialog>> = {}) {
  return render(
    <LogPaymentDialog
      open
      subscriptionId="sub-1"
      defaultCurrency="EUR"
      onClose={vi.fn()}
      {...props}
    />,
    { wrapper: withQueryClient() },
  );
}

describe("LogPaymentDialog", () => {
  beforeEach(() => {
    vi.mocked(apiClient.post).mockReset();
  });

  it("renders nothing when closed", () => {
    renderDialog({ open: false });

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("pre-fills currency, paidOn and status with the expected defaults", () => {
    renderDialog({ defaultCurrency: "EUR" });

    expect(screen.getByLabelText(/currency/i)).toHaveValue("EUR");
    expect(screen.getByLabelText(/paid on/i)).toHaveValue(todayIsoDate());
    expect(screen.getByLabelText(/status/i)).toHaveValue("paid");
  });

  it("submits valid data to the log-payment endpoint and closes the dialog on success", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    vi.mocked(apiClient.post).mockResolvedValue({
      id: "pay-1",
      amount: "9.99",
      currency: "EUR",
      paidOn: todayIsoDate(),
      paymentStatus: "paid",
    });

    renderDialog({ onClose });

    await user.type(screen.getByLabelText(/amount/i), "9.99");
    await user.click(screen.getByRole("button", { name: /log payment/i }));

    await waitFor(() =>
      expect(apiClient.post).toHaveBeenCalledWith("/api/subscriptions/sub-1/payments", {
        amount: 9.99,
        currency: "EUR",
        paidOn: todayIsoDate(),
        paymentStatus: "paid",
        notes: "",
      }),
    );
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it("does not submit and shows a validation error when amount is missing", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    renderDialog({ onClose });

    await user.click(screen.getByRole("button", { name: /log payment/i }));

    expect(await screen.findByText("Amount must be greater than 0")).toBeInTheDocument();
    expect(apiClient.post).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("shows a mutation error message without closing the dialog when the request fails", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    vi.mocked(apiClient.post).mockRejectedValue(new Error("Something went wrong"));

    renderDialog({ onClose });

    await user.type(screen.getByLabelText(/amount/i), "9.99");
    await user.click(screen.getByRole("button", { name: /log payment/i }));

    expect(await screen.findByText("Something went wrong")).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });
});
