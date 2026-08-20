import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { UpcomingRenewalsTable } from "./UpcomingRenewalsTable";
import type { UpcomingRenewal } from "../types";

function makeRenewal(overrides: Partial<UpcomingRenewal> = {}): UpcomingRenewal {
  return {
    id: "sub-1",
    name: "Netflix",
    price: 15.99,
    currency: "USD",
    convertedPrice: 15.99,
    billingCycle: "monthly",
    nextRenewalDate: "2026-09-01",
    category: "entertainment",
    ...overrides,
  };
}

describe("UpcomingRenewalsTable", () => {
  it("shows an empty-state message when there are no renewals in the window", () => {
    render(<UpcomingRenewalsTable renewals={[]} baseCurrency="USD" />);

    expect(screen.getByText("No renewals in this window.")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("renders a table row per renewal without a converted-price hint when the currency matches the base currency", () => {
    render(
      <UpcomingRenewalsTable
        renewals={[makeRenewal({ currency: "USD", price: 15.99, convertedPrice: 15.99 })]}
        baseCurrency="USD"
      />,
    );

    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.getByText("Netflix")).toBeInTheDocument();
    // No parenthesized converted-price hint when currencies already match.
    expect(screen.queryByText(/\(/)).not.toBeInTheDocument();
  });

  it("shows the converted price alongside the original when the renewal's currency differs from the base currency", () => {
    render(
      <UpcomingRenewalsTable
        renewals={[
          makeRenewal({ currency: "EUR", price: 10, convertedPrice: 11, name: "Spotify" }),
        ]}
        baseCurrency="USD"
      />,
    );

    expect(screen.getByText("Spotify")).toBeInTheDocument();
    // Original price + converted-price hint in parentheses both rendered.
    expect(screen.getByText(/\(\$?11(\.00)?\)/)).toBeInTheDocument();
  });

  it("omits the converted-price hint when the currency has no available FX rate", () => {
    render(
      <UpcomingRenewalsTable
        renewals={[
          makeRenewal({ currency: "UAH", price: 100, convertedPrice: null, name: "Kyivstar" }),
        ]}
        baseCurrency="USD"
      />,
    );

    expect(screen.getByText("Kyivstar")).toBeInTheDocument();
    expect(screen.queryByText(/\(/)).not.toBeInTheDocument();
  });
});
