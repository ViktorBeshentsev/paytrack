import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderWithRouter } from "@/test/render-with-router";
import { DuplicateSubscriptionsCard } from "./DuplicateSubscriptionsCard";
import type { DuplicateSubscriptionGroup } from "../types";

function makeGroup(overrides: Partial<DuplicateSubscriptionGroup> = {}): DuplicateSubscriptionGroup {
  return {
    knownServiceId: "svc-netflix",
    label: "Netflix",
    category: "entertainment",
    subscriptions: [
      { id: "sub-1", name: "Netflix", price: 15.99, currency: "USD", billingCycle: "monthly" },
      { id: "sub-2", name: "Netflix Premium", price: 22, currency: "USD", billingCycle: "monthly" },
    ],
    ...overrides,
  };
}

describe("DuplicateSubscriptionsCard", () => {
  it("shows a loading state", () => {
    renderWithRouter(<DuplicateSubscriptionsCard groups={[]} isLoading={true} />);

    expect(screen.getByText("Loading...")).toBeInTheDocument();
  });

  it("shows an error state", () => {
    renderWithRouter(<DuplicateSubscriptionsCard groups={[]} isLoading={false} isError={true} />);

    expect(screen.getByText("Failed to load duplicate subscriptions.")).toBeInTheDocument();
  });

  it("renders nothing once loaded successfully with no duplicate groups", () => {
    const { container } = renderWithRouter(
      <DuplicateSubscriptionsCard groups={[]} isLoading={false} isError={false} />,
    );

    expect(container).toBeEmptyDOMElement();
  });

  it("renders each duplicate group with a link to every involved subscription", () => {
    renderWithRouter(
      <DuplicateSubscriptionsCard groups={[makeGroup()]} isLoading={false} isError={false} />,
    );

    expect(screen.getByText("Possible duplicate subscriptions")).toBeInTheDocument();
    expect(screen.getAllByText("Netflix").length).toBeGreaterThan(0);

    const link1 = screen.getByRole("link", { name: "Netflix" });
    expect(link1).toHaveAttribute("href", "/subscriptions/sub-1");
    const link2 = screen.getByRole("link", { name: "Netflix Premium" });
    expect(link2).toHaveAttribute("href", "/subscriptions/sub-2");
  });
});
