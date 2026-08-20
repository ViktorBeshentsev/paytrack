import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/lib/api-client";
import { renderWithRouter } from "@/test/render-with-router";
import { SubscriptionsListPage } from "./SubscriptionsListPage";
import type { Subscription } from "../types";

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

function mockApiGet(subscriptions: Subscription[] | "loading" | "error") {
  // The page issues two independent GET /api/subscriptions calls (the
  // status-filtered main list, and an always-on `{ status: "archived" }`
  // fetch for the separate archived table) — filter by the `status` param so
  // each query sees only the rows it actually asked for.
  vi.mocked(apiClient.get).mockImplementation(
    (path: string, params?: { status?: string; category?: string }) => {
      if (path === "/api/notifications") return Promise.resolve([]);
      if (path === "/api/subscriptions") {
        if (subscriptions === "loading") return new Promise(() => {});
        if (subscriptions === "error") return Promise.reject(new Error("network down"));
        const filtered = params?.status
          ? subscriptions.filter((s) => s.status === params.status)
          : subscriptions;
        return Promise.resolve(filtered);
      }
      return Promise.reject(new Error(`unexpected path: ${path}`));
    },
  );
}

describe("SubscriptionsListPage", () => {
  beforeEach(() => {
    vi.mocked(apiClient.get).mockReset();
    vi.mocked(apiClient.patch).mockReset().mockResolvedValue(undefined);
    vi.mocked(apiClient.download).mockReset().mockResolvedValue(undefined);
  });

  it("shows a loading state while subscriptions are being fetched", () => {
    mockApiGet("loading");

    renderWithRouter(<SubscriptionsListPage />);

    expect(screen.getByText("Loading...")).toBeInTheDocument();
  });

  it("shows an error state when the fetch fails", async () => {
    mockApiGet("error");

    renderWithRouter(<SubscriptionsListPage />);

    expect(await screen.findByText("Failed to load subscriptions.")).toBeInTheDocument();
  });

  it("shows an empty state with a call to action when there are no subscriptions", async () => {
    mockApiGet([]);

    renderWithRouter(<SubscriptionsListPage />);

    expect(await screen.findByText(/No subscriptions yet\./)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add your first one" })).toHaveAttribute(
      "href",
      "/subscriptions/new",
    );
  });

  it("renders one row per subscription with formatted price, cycle, date and status, including the trial ends-date treatment", async () => {
    mockApiGet([
      makeSubscription({
        id: "sub-1",
        name: "Netflix",
        price: "15.99",
        currency: "USD",
        billingCycle: "monthly",
        nextRenewalDate: "2026-09-01",
        status: "active",
      }),
      makeSubscription({
        id: "sub-2",
        name: "Notion",
        price: "8",
        currency: "USD",
        billingCycle: "yearly",
        nextRenewalDate: "2026-10-15",
        status: "trial",
        trialEndDate: "2026-09-10",
      }),
    ]);

    renderWithRouter(<SubscriptionsListPage />);

    await screen.findByText("Netflix");
    const table = within(screen.getByRole("table"));
    expect(table.getByText("$15.99")).toBeInTheDocument();
    expect(table.getByText("monthly")).toBeInTheDocument();
    expect(table.getByText("Active")).toBeInTheDocument();

    expect(table.getByText("Notion")).toBeInTheDocument();
    expect(table.getByText("$8.00")).toBeInTheDocument();
    expect(table.getByText(/Trial · ends/)).toBeInTheDocument();
  });

  it("refetches with the selected status filter when the filter changes", async () => {
    const user = userEvent.setup();
    mockApiGet([makeSubscription()]);

    renderWithRouter(<SubscriptionsListPage />);
    await screen.findByText("Netflix");

    await user.selectOptions(screen.getByRole("combobox", { name: "Filter by status" }), "cancelled");

    await waitFor(() =>
      expect(apiClient.get).toHaveBeenCalledWith("/api/subscriptions", {
        status: "cancelled",
        category: undefined,
      }),
    );
  });

  it("archives a subscription immediately (no confirm dialog, since it's reversible via restore)", async () => {
    const user = userEvent.setup();
    mockApiGet([makeSubscription({ id: "sub-1", name: "Netflix", status: "paused" })]);

    renderWithRouter(<SubscriptionsListPage />);
    await screen.findByText("Netflix");

    await user.click(screen.getByRole("button", { name: "Archive" }));

    await waitFor(() =>
      expect(apiClient.patch).toHaveBeenCalledWith("/api/subscriptions/sub-1", { status: "archived" }),
    );
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("shows a Restore button (not Archive) for an already-archived subscription, and restores it to paused", async () => {
    const user = userEvent.setup();
    mockApiGet([makeSubscription({ id: "sub-1", name: "Netflix", status: "archived" })]);

    renderWithRouter(<SubscriptionsListPage />);
    await screen.findByText("Netflix");

    expect(screen.queryByRole("button", { name: "Archive" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Restore" }));

    await waitFor(() =>
      expect(apiClient.patch).toHaveBeenCalledWith("/api/subscriptions/sub-1", { status: "paused" }),
    );
  });

  it("shows neither Archive nor Restore for an active or trial subscription", async () => {
    mockApiGet([
      makeSubscription({ id: "sub-1", name: "Netflix", status: "active" }),
      makeSubscription({ id: "sub-2", name: "Notion", status: "trial", trialEndDate: "2026-09-10" }),
    ]);

    renderWithRouter(<SubscriptionsListPage />);
    await screen.findByText("Netflix");

    expect(screen.queryByRole("button", { name: "Archive" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Restore" })).not.toBeInTheDocument();
  });

  it("no longer offers 'Archived' as a status filter option", async () => {
    mockApiGet([makeSubscription()]);

    renderWithRouter(<SubscriptionsListPage />);
    await screen.findByText("Netflix");

    expect(
      within(screen.getByRole("combobox", { name: "Filter by status" })).queryByRole("option", {
        name: "Archived",
      }),
    ).not.toBeInTheDocument();
  });

  it("shows archived subscriptions in their own 'Archived subscriptions' table, excluded from the main table, with only a Restore action (no Edit)", async () => {
    mockApiGet([
      makeSubscription({ id: "sub-1", name: "Netflix", status: "active" }),
      makeSubscription({ id: "sub-2", name: "Old Service", status: "archived" }),
    ]);

    renderWithRouter(<SubscriptionsListPage />);
    await screen.findByText("Netflix");
    await screen.findByText("Old Service");

    expect(screen.getByText("Archived subscriptions")).toBeInTheDocument();
    const tables = screen.getAllByRole("table");
    expect(tables).toHaveLength(2);
    expect(within(tables[0]!).queryByText("Old Service")).not.toBeInTheDocument();
    const archivedTable = within(tables[1]!);
    expect(archivedTable.getByText("Old Service")).toBeInTheDocument();
    expect(archivedTable.queryByRole("link", { name: "Edit" })).not.toBeInTheDocument();
    expect(archivedTable.getByRole("button", { name: "Restore" })).toBeInTheDocument();
  });

  it("shows an 'Archive date' column (not 'Next renewal') on the archived table, using archivedAt", async () => {
    mockApiGet([
      makeSubscription({
        id: "sub-1",
        name: "Old Service",
        status: "archived",
        nextRenewalDate: null,
        archivedAt: "2026-08-15T00:00:00.000Z",
      }),
    ]);

    renderWithRouter(<SubscriptionsListPage />);
    await screen.findByText("Old Service");

    const archivedTable = within(screen.getAllByRole("table")[0]!);
    expect(archivedTable.getByText("Archive date")).toBeInTheDocument();
    expect(archivedTable.queryByText("Next renewal")).not.toBeInTheDocument();
    expect(archivedTable.getByText(/Aug 15, 2026/)).toBeInTheDocument();
  });

  it("shows a placeholder dash for the archive date when archivedAt is somehow missing", async () => {
    mockApiGet([
      makeSubscription({
        id: "sub-1",
        name: "Old Service",
        status: "archived",
        nextRenewalDate: null,
        archivedAt: null,
      }),
    ]);

    renderWithRouter(<SubscriptionsListPage />);
    await screen.findByText("Old Service");

    const archivedTable = within(screen.getAllByRole("table")[0]!);
    expect(archivedTable.getByText("—")).toBeInTheDocument();
  });

  it("surfaces the archive mutation's error message when it fails", async () => {
    const user = userEvent.setup();
    mockApiGet([makeSubscription({ id: "sub-1", name: "Netflix", status: "paused" })]);
    vi.mocked(apiClient.patch).mockRejectedValue(new Error("network down"));

    renderWithRouter(<SubscriptionsListPage />);
    await screen.findByText("Netflix");

    await user.click(screen.getByRole("button", { name: "Archive" }));

    expect(await screen.findByText("network down")).toBeInTheDocument();
  });

  it("renders a success-variant status badge for active/trial and a neutral one for paused/cancelled/archived", async () => {
    mockApiGet([
      makeSubscription({ id: "sub-1", name: "Netflix", status: "active" }),
      makeSubscription({ id: "sub-2", name: "Notion", status: "trial", trialEndDate: "2026-09-10" }),
      makeSubscription({ id: "sub-3", name: "Spotify", status: "paused" }),
      makeSubscription({ id: "sub-4", name: "Hulu", status: "cancelled" }),
      makeSubscription({ id: "sub-5", name: "Disney+", status: "archived" }),
    ]);

    renderWithRouter(<SubscriptionsListPage />);
    await screen.findByText("Netflix");

    // Archived rows render in their own table now, and the filter dropdown
    // also has an "Active" <option>, so scope to each table specifically.
    const [mainTable, archivedTable] = screen.getAllByRole("table").map((t) => within(t));
    expect(mainTable!.getByText("Active")).toHaveClass("bg-success/10", "text-success");
    expect(mainTable!.getByText(/Trial · ends/)).toHaveClass("bg-success/10", "text-success");
    expect(mainTable!.getByText("Paused")).toHaveClass("border", "text-foreground");
    expect(mainTable!.getByText("Cancelled")).toHaveClass("border", "text-foreground");
    expect(archivedTable!.getByText("Archived")).toHaveClass("border", "text-foreground");
  });

  it("exports subscriptions as CSV, disabling the button while the download is in flight", async () => {
    const user = userEvent.setup();
    mockApiGet([makeSubscription()]);
    let resolveDownload: () => void = () => {};
    vi.mocked(apiClient.download).mockReturnValue(
      new Promise((resolve) => {
        resolveDownload = () => resolve(undefined);
      }),
    );

    renderWithRouter(<SubscriptionsListPage />);
    await screen.findByText("Netflix");

    const exportButton = screen.getByRole("button", { name: "Export CSV" });
    await user.click(exportButton);

    expect(apiClient.download).toHaveBeenCalledWith(
      "/api/subscriptions/export.csv",
      "subscriptions.csv",
    );
    expect(await screen.findByRole("button", { name: "Exporting..." })).toBeDisabled();

    resolveDownload();
    expect(await screen.findByRole("button", { name: "Export CSV" })).not.toBeDisabled();
  });

  it("shows an error message when the CSV export fails", async () => {
    const user = userEvent.setup();
    mockApiGet([makeSubscription()]);
    vi.mocked(apiClient.download).mockRejectedValue(new Error("network down"));

    renderWithRouter(<SubscriptionsListPage />);
    await screen.findByText("Netflix");

    await user.click(screen.getByRole("button", { name: "Export CSV" }));

    expect(
      await screen.findByText("Failed to export subscriptions. Please try again."),
    ).toBeInTheDocument();
  });
});
