import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/lib/api-client";
import { renderWithRouter } from "@/test/render-with-router";
import { SettingsPage } from "./SettingsPage";

vi.mock("@/lib/api-client", () => ({
  apiClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

vi.mock("@/lib/auth-client", () => ({
  useSession: () => ({ data: { user: { name: "Jane Doe", image: null, baseCurrency: "EUR" } } }),
  signOut: vi.fn(),
}));

describe("SettingsPage", () => {
  beforeEach(() => {
    vi.mocked(apiClient.get).mockReset().mockResolvedValue([]);
    vi.mocked(apiClient.patch).mockReset();
  });

  it("defaults the currency select to the session's baseCurrency", () => {
    renderWithRouter(<SettingsPage />);

    expect(screen.getByRole("combobox", { name: "Base currency" })).toHaveValue("EUR");
  });

  it("submits the selected currency to the mutation and shows a saved confirmation", async () => {
    const user = userEvent.setup();
    vi.mocked(apiClient.patch).mockResolvedValue({ id: "user-1", baseCurrency: "GBP" });

    renderWithRouter(<SettingsPage />);

    await user.selectOptions(screen.getByRole("combobox", { name: "Base currency" }), "GBP");
    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(apiClient.patch).toHaveBeenCalledWith("/api/users/me", { baseCurrency: "GBP" }),
    );
    expect(await screen.findByText("Saved.")).toBeInTheDocument();
  });

  it("clears the saved confirmation when the currency is changed again", async () => {
    const user = userEvent.setup();
    vi.mocked(apiClient.patch).mockResolvedValue({ id: "user-1", baseCurrency: "GBP" });

    renderWithRouter(<SettingsPage />);

    await user.selectOptions(screen.getByRole("combobox", { name: "Base currency" }), "GBP");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Saved.")).toBeInTheDocument();

    await user.selectOptions(screen.getByRole("combobox", { name: "Base currency" }), "USD");

    expect(screen.queryByText("Saved.")).not.toBeInTheDocument();
  });

  it("disables the submit button and shows a pending label while the mutation is in flight", async () => {
    const user = userEvent.setup();
    let resolvePatch: (value: { id: string; baseCurrency: string }) => void = () => {};
    vi.mocked(apiClient.patch).mockReturnValue(
      new Promise((resolve) => {
        resolvePatch = resolve;
      }),
    );

    renderWithRouter(<SettingsPage />);

    await user.click(screen.getByRole("button", { name: "Save" }));

    const button = screen.getByRole("button", { name: "Saving..." });
    expect(button).toBeDisabled();

    resolvePatch({ id: "user-1", baseCurrency: "EUR" });
    await waitFor(() => expect(screen.getByRole("button", { name: "Save" })).not.toBeDisabled());
  });

  it("shows a failure message when the mutation errors", async () => {
    const user = userEvent.setup();
    vi.mocked(apiClient.patch).mockRejectedValue(new Error("network down"));

    renderWithRouter(<SettingsPage />);

    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Failed to save. Please try again.")).toBeInTheDocument();
  });

  describe("monthly budget", () => {
    it("defaults the budget field to the session's monthlyBudget", () => {
      renderWithRouter(<SettingsPage />);

      expect(screen.getByLabelText("Monthly budget")).toHaveValue(null);
    });

    it("submits a positive budget and shows a saved confirmation", async () => {
      const user = userEvent.setup();
      vi.mocked(apiClient.patch).mockResolvedValue({ id: "user-1", monthlyBudget: 150 });

      renderWithRouter(<SettingsPage />);

      await user.type(screen.getByLabelText("Monthly budget"), "150");
      await user.click(screen.getByRole("button", { name: "Save budget" }));

      await waitFor(() =>
        expect(apiClient.patch).toHaveBeenCalledWith("/api/users/me", { monthlyBudget: 150 }),
      );
      expect(await screen.findByText("Saved.")).toBeInTheDocument();
    });

    it("submits null when the budget field is cleared", async () => {
      const user = userEvent.setup();
      vi.mocked(apiClient.patch).mockResolvedValue({ id: "user-1", monthlyBudget: null });

      renderWithRouter(<SettingsPage />);

      await user.type(screen.getByLabelText("Monthly budget"), "150");
      await user.clear(screen.getByLabelText("Monthly budget"));
      await user.click(screen.getByRole("button", { name: "Save budget" }));

      await waitFor(() =>
        expect(apiClient.patch).toHaveBeenCalledWith("/api/users/me", { monthlyBudget: null }),
      );
      expect(await screen.findByText("Saved.")).toBeInTheDocument();
    });

    it("shows a validation error instead of submitting when the budget is not positive", async () => {
      const user = userEvent.setup();

      renderWithRouter(<SettingsPage />);

      await user.type(screen.getByLabelText("Monthly budget"), "-5");
      await user.click(screen.getByRole("button", { name: "Save budget" }));

      expect(await screen.findByText(/expected number to be ?>0|greater than 0/i)).toBeInTheDocument();
      expect(apiClient.patch).not.toHaveBeenCalled();
    });

    it("shows a failure message when the budget mutation errors", async () => {
      const user = userEvent.setup();
      vi.mocked(apiClient.patch).mockRejectedValue(new Error("network down"));

      renderWithRouter(<SettingsPage />);

      await user.type(screen.getByLabelText("Monthly budget"), "150");
      await user.click(screen.getByRole("button", { name: "Save budget" }));

      expect(await screen.findByText("Failed to save. Please try again.")).toBeInTheDocument();
    });
  });
});
