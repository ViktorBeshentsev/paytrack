import type { ComponentProps } from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { withQueryClient } from "@/test/query-client";
import { NotificationsList } from "./NotificationsList";
import type { Notification } from "../types";

vi.mock("@/lib/api-client", () => ({
  apiClient: { get: vi.fn().mockResolvedValue([]), patch: vi.fn().mockResolvedValue({}) },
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

function renderList(props: Partial<ComponentProps<typeof NotificationsList>> = {}) {
  const Wrapper = withQueryClient();
  return render(
    <NotificationsList notifications={[]} isLoading={false} isError={false} {...props} />,
    { wrapper: Wrapper },
  );
}

describe("NotificationsList", () => {
  it("shows a loading state", () => {
    renderList({ isLoading: true });

    expect(screen.getByText("Loading...")).toBeInTheDocument();
  });

  it("shows an error state when not loading and isError is true", () => {
    renderList({ isLoading: false, isError: true });

    expect(screen.getByText("Failed to load notifications.")).toBeInTheDocument();
  });

  it("prefers the loading state over the error state", () => {
    renderList({ isLoading: true, isError: true });

    expect(screen.getByText("Loading...")).toBeInTheDocument();
    expect(screen.queryByText("Failed to load notifications.")).not.toBeInTheDocument();
  });

  it("shows an empty state when there are no notifications and no error", () => {
    renderList({ notifications: [], isLoading: false, isError: false });

    expect(screen.getByText(/all caught up/i)).toBeInTheDocument();
  });

  it("renders each notification and disables the 'mark all as read' action when none are unread", () => {
    renderList({
      notifications: [makeNotification({ readAt: new Date().toISOString() })],
      isLoading: false,
    });

    expect(screen.getByText("Netflix renews soon")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /mark all as read/i })).toBeDisabled();
  });

  it("falls back to the raw English message when metadata is null (rows created before it existed)", () => {
    renderList({
      notifications: [makeNotification({ metadata: null, message: "Legacy message" })],
      isLoading: false,
    });

    expect(screen.getByText("Legacy message")).toBeInTheDocument();
  });

  it("renders a translated sentence from metadata instead of the raw message when present", () => {
    renderList({
      notifications: [
        makeNotification({
          type: "renewal_today",
          message: "Netflix renews today (15.99 USD).",
          metadata: { name: "Netflix", price: 15.99, currency: "USD" },
        }),
      ],
      isLoading: false,
    });

    expect(screen.getByText(/Netflix renews today/)).toBeInTheDocument();
    expect(screen.queryByText("Netflix renews today (15.99 USD).")).not.toBeInTheDocument();
  });

  it("enables 'mark all as read' when at least one notification is unread", () => {
    renderList({
      notifications: [makeNotification({ readAt: null })],
      isLoading: false,
    });

    expect(screen.getByRole("button", { name: /mark all as read/i })).toBeEnabled();
  });
});
