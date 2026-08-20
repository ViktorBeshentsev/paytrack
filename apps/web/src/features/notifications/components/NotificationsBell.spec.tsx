import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/lib/api-client";
import { withQueryClient } from "@/test/query-client";
import { NotificationsBell } from "./NotificationsBell";
import type { Notification } from "../types";

vi.mock("@/lib/api-client", () => ({
  apiClient: { get: vi.fn(), patch: vi.fn() },
}));

function makeNotification(overrides: Partial<Notification> = {}): Notification {
  return {
    id: "notif-1",
    userId: "user-1",
    subscriptionId: "sub-1",
    type: "renewal_upcoming",
    message: "Netflix renews soon",
    metadata: null,
    readAt: null,
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

function renderBell() {
  const Wrapper = withQueryClient();
  return render(<NotificationsBell />, { wrapper: Wrapper });
}

describe("NotificationsBell unread badge", () => {
  beforeEach(() => {
    vi.mocked(apiClient.get).mockReset();
  });

  it("shows no badge when there are no unread notifications", async () => {
    vi.mocked(apiClient.get).mockResolvedValue([
      makeNotification({ id: "1", readAt: new Date().toISOString() }),
    ]);

    renderBell();

    await waitFor(() => expect(apiClient.get).toHaveBeenCalled());
    await waitFor(() => expect(screen.queryByLabelText(/notifications/i)).toBeInTheDocument());

    expect(screen.queryByText(/^\d+$/)).not.toBeInTheDocument();
    expect(screen.queryByText("9+")).not.toBeInTheDocument();
  });

  it("shows the exact unread count when 9 or fewer are unread", async () => {
    vi.mocked(apiClient.get).mockResolvedValue([
      makeNotification({ id: "1", readAt: null }),
      makeNotification({ id: "2", readAt: null }),
      makeNotification({ id: "3", readAt: new Date().toISOString() }),
    ]);

    renderBell();

    expect(await screen.findByText("2")).toBeInTheDocument();
  });

  it('caps the badge at "9+" once unread count exceeds 9', async () => {
    const notifications = Array.from({ length: 12 }, (_, i) =>
      makeNotification({ id: `n${i}`, readAt: null }),
    );
    vi.mocked(apiClient.get).mockResolvedValue(notifications);

    renderBell();

    expect(await screen.findByText("9+")).toBeInTheDocument();
    expect(screen.queryByText("12")).not.toBeInTheDocument();
  });
});
