import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { apiClient } from "@/lib/api-client";
import { formatDate } from "@/lib/format";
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
