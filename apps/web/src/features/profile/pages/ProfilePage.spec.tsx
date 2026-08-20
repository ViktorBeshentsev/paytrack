import { screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/lib/api-client";
import { renderWithRouter } from "@/test/render-with-router";
import { ProfilePage } from "./ProfilePage";
import type { UserProfile } from "../types";

vi.mock("@/lib/api-client", () => ({
  apiClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

vi.mock("@/lib/auth-client", () => ({
  useSession: () => ({ data: { user: { name: "Jane Doe", image: null } } }),
  signOut: vi.fn(),
}));

function makeProfile(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    name: "Jane Doe",
    email: "jane@example.com",
    image: null,
    createdAt: "2025-01-15T00:00:00.000Z",
    baseCurrency: "USD",
    monthlyBudget: null,
    estimatedTotalSpent: 123.4,
    activeSubscriptionCount: 4,
    ...overrides,
  };
}

function mockApiGet(profile: UserProfile | "loading" | "error") {
  vi.mocked(apiClient.get).mockImplementation((path: string) => {
    if (path === "/api/notifications") return Promise.resolve([]);
    if (path === "/api/users/me") {
      if (profile === "loading") return new Promise(() => {});
      if (profile === "error") return Promise.reject(new Error("network down"));
      return Promise.resolve(profile);
    }
    return Promise.reject(new Error(`unexpected path: ${path}`));
  });
}

describe("ProfilePage", () => {
  beforeEach(() => {
    vi.mocked(apiClient.get).mockReset();
  });

  it("shows a loading state while the profile is being fetched", () => {
    mockApiGet("loading");

    renderWithRouter(<ProfilePage />);

    expect(screen.getByText("Loading...")).toBeInTheDocument();
  });

  it("shows an error state when the profile fetch fails", async () => {
    mockApiGet("error");

    renderWithRouter(<ProfilePage />);

    expect(await screen.findByText("Failed to load profile. Please try refreshing.")).toBeInTheDocument();
  });

  it("renders the profile's name, email, joined date, active subscription count and estimated total spend", async () => {
    mockApiGet(
      makeProfile({
        name: "Jane Doe",
        email: "jane@example.com",
        createdAt: "2025-01-15T00:00:00.000Z",
        activeSubscriptionCount: 4,
        estimatedTotalSpent: 123.4,
        baseCurrency: "USD",
      }),
    );

    renderWithRouter(<ProfilePage />);

    expect(await screen.findByText("Jane Doe")).toBeInTheDocument();
    expect(screen.getByText("jane@example.com")).toBeInTheDocument();
    expect(screen.getByText("January 15, 2025")).toBeInTheDocument();
    expect(screen.getByText("4")).toBeInTheDocument();
    expect(
      screen.getByText(new Intl.NumberFormat(undefined, { style: "currency", currency: "USD" }).format(123.4)),
    ).toBeInTheDocument();

    await waitFor(() => expect(apiClient.get).toHaveBeenCalledWith("/api/users/me"));
  });
});
