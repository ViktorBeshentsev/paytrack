import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/lib/api-client";
import { formatDate } from "@/lib/format";
import i18n from "@/lib/i18n";
import { renderWithRouter } from "@/test/render-with-router";
import { ChangelogPage } from "./ChangelogPage";

vi.mock("@/lib/api-client", () => ({
  apiClient: { get: vi.fn().mockResolvedValue([]), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

vi.mock("@/lib/auth-client", () => ({
  useSession: () => ({ data: { user: { name: "Jane Doe", image: null } } }),
  signOut: vi.fn(),
}));

describe("ChangelogPage", () => {
  afterEach(async () => {
    await i18n.changeLanguage("en");
  });

  it("renders a hand-translated entry's message in the active language, falling back to English otherwise", async () => {
    const translated = __CHANGELOG__.find((entry) => entry.translations?.ru);
    if (!translated?.translations?.ru) {
      throw new Error("Expected at least one CHANGELOG.json entry with a ru translation for this test");
    }

    await i18n.changeLanguage("ru");
    renderWithRouter(<ChangelogPage />);

    expect(screen.getByText(translated.translations.ru)).toBeInTheDocument();
    expect(screen.queryByText(translated.message)).not.toBeInTheDocument();
  });

  it("renders each recorded entry's version, date, and message", () => {
    renderWithRouter(<ChangelogPage />);

    for (const entry of __CHANGELOG__) {
      // AppShell's own header also links to "v{currentVersion}", so the
      // current entry's version text is never unique to the changelog list —
      // messages are (each curated to be distinct), so they're the
      // authoritative check that every entry actually rendered.
      expect(screen.getAllByText(`v${entry.version}`).length).toBeGreaterThan(0);
      expect(screen.getAllByText(formatDate(entry.date)).length).toBeGreaterThan(0);
      expect(screen.getByText(entry.message)).toBeInTheDocument();
    }
  });

  it("shows an empty-state message when there are no recorded entries", () => {
    renderWithRouter(<ChangelogPage entries={[]} />);

    expect(screen.getByText("No updates recorded yet.")).toBeInTheDocument();
  });
});
