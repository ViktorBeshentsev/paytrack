import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/lib/api-client";
import { renderWithRouter } from "@/test/render-with-router";
import { DashboardPage } from "./DashboardPage";

vi.mock("@/lib/api-client", () => ({
  apiClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

vi.mock("@/lib/auth-client", () => ({
  useSession: () => ({ data: { user: { name: "Jane Doe" } } }),
  signOut: vi.fn(),
}));

function mockDashboardApi({
  monthlyBudget,
  totalMonthlySpend,
}: {
  monthlyBudget: number | null;
  totalMonthlySpend: number;
}) {
  vi.mocked(apiClient.get).mockImplementation((path: string) => {
    if (path === "/api/notifications") return Promise.resolve([]);
    if (path === "/api/users/me") {
      return Promise.resolve({
        name: "Jane Doe",
        email: "jane@example.com",
        image: null,
        createdAt: "2025-01-15T00:00:00.000Z",
        baseCurrency: "USD",
        monthlyBudget,
        estimatedTotalSpent: totalMonthlySpend,
        activeSubscriptionCount: 2,
      });
    }
    if (path === "/api/dashboard/summary") {
      return Promise.resolve({
        totalMonthlySpend,
        baseCurrency: "USD",
        activeSubscriptionCount: 2,
      });
    }
    if (
      path === "/api/dashboard/spend-over-time" ||
      path === "/api/dashboard/spend-by-category" ||
      path === "/api/dashboard/spend-by-billing-cycle" ||
      path === "/api/dashboard/upcoming-renewals" ||
      path === "/api/dashboard/duplicate-subscriptions"
    ) {
      return Promise.resolve([]);
    }
    return Promise.reject(new Error(`unexpected path: ${path}`));
  });
}

describe("DashboardPage", () => {
  beforeEach(() => {
    vi.mocked(apiClient.get).mockReset();
  });

  it("shows the over-budget banner when monthly spend has reached the configured budget", async () => {
    mockDashboardApi({ monthlyBudget: 50, totalMonthlySpend: 60 });

    renderWithRouter(<DashboardPage />);

    expect(
      await screen.findByText(/has reached your budget of/),
    ).toBeInTheDocument();
  });

  it("shows the banner when monthly spend exactly equals the budget", async () => {
    mockDashboardApi({ monthlyBudget: 50, totalMonthlySpend: 50 });

    renderWithRouter(<DashboardPage />);

    expect(await screen.findByText(/has reached your budget of/)).toBeInTheDocument();
  });

  it("hides the banner when monthly spend is below the configured budget", async () => {
    mockDashboardApi({ monthlyBudget: 100, totalMonthlySpend: 60 });

    renderWithRouter(<DashboardPage />);

    expect(await screen.findByText("Welcome, Jane Doe")).toBeInTheDocument();
    expect(screen.queryByText(/has reached your budget of/)).not.toBeInTheDocument();
  });

  it("hides the banner when no budget is set", async () => {
    mockDashboardApi({ monthlyBudget: null, totalMonthlySpend: 999 });

    renderWithRouter(<DashboardPage />);

    expect(await screen.findByText("Welcome, Jane Doe")).toBeInTheDocument();
    expect(screen.queryByText(/has reached your budget of/)).not.toBeInTheDocument();
  });
});
