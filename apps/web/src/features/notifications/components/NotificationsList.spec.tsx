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

  it("enables 'mark all as read' when at least one notification is unread", () => {
    renderList({
      notifications: [makeNotification({ readAt: null })],
      isLoading: false,
    });

    expect(screen.getByRole("button", { name: /mark all as read/i })).toBeEnabled();
  });
});
