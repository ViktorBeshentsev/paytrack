import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/lib/api-client";
import i18n from "@/lib/i18n";
import { withQueryClient } from "@/test/query-client";
import { LanguageSwitcher } from "./LanguageSwitcher";

vi.mock("@/lib/api-client", () => ({
  apiClient: { patch: vi.fn() },
}));

function renderSwitcher() {
  return render(<LanguageSwitcher />, { wrapper: withQueryClient() });
}

describe("LanguageSwitcher", () => {
  beforeEach(() => {
    vi.mocked(apiClient.patch).mockReset();
  });

  afterEach(async () => {
    // Restore the default test language so other suites aren't affected by
    // a language change made in one of these tests.
    await i18n.changeLanguage("en");
  });

  it("lists exactly the three supported languages, each labeled in itself", () => {
    renderSwitcher();

    const options = screen.getAllByRole("option");
    expect(options).toHaveLength(3);
    expect(options.map((option) => option.textContent)).toEqual([
      "English",
      "Русский",
      "Українська",
    ]);
  });

  it("defaults the select to the active i18next language", async () => {
    await i18n.changeLanguage("uk");

    renderSwitcher();

    expect(screen.getByRole("combobox")).toHaveValue("uk");
  });

  it("submits the selected language to the mutation", async () => {
    vi.mocked(apiClient.patch).mockResolvedValue({ id: "user-1", language: "ru" });
    const user = userEvent.setup();

    renderSwitcher();

    await user.selectOptions(screen.getByRole("combobox"), "Русский");

    await waitFor(() =>
      expect(apiClient.patch).toHaveBeenCalledWith("/api/users/me", { language: "ru" }),
    );
  });

  it("switches the active i18next language once the mutation succeeds, updating the select itself", async () => {
    vi.mocked(apiClient.patch).mockResolvedValue({ id: "user-1", language: "ru" });
    const user = userEvent.setup();

    renderSwitcher();

    await user.selectOptions(screen.getByRole("combobox"), "Русский");

    await waitFor(() => expect(screen.getByRole("combobox")).toHaveValue("ru"));
  });
});
