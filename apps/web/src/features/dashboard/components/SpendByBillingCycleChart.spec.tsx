import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mockChartContainerSize, mockMatchMedia } from "@/test/chart-dom-mocks";
import { SpendByBillingCycleChart } from "./SpendByBillingCycleChart";
import type { SpendByBillingCycleEntry } from "../types";

const DATA: SpendByBillingCycleEntry[] = [
  { billingCycle: "monthly", totalSpend: 60 },
  { billingCycle: "yearly", totalSpend: 30 },
  { billingCycle: "weekly", totalSpend: 5 },
];

describe("SpendByBillingCycleChart", () => {
  beforeEach(() => {
    localStorage.clear();
    mockMatchMedia();
    mockChartContainerSize();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("shows the empty-state fallback and no chart when there is no data", () => {
    const { container } = render(<SpendByBillingCycleChart data={[]} currency="USD" />);

    expect(screen.getByText("No active subscriptions yet.")).toBeInTheDocument();
    expect(container.querySelector(".recharts-wrapper")).not.toBeInTheDocument();
  });

  it("renders a bar per billing cycle without the empty-state fallback", () => {
    const { container } = render(<SpendByBillingCycleChart data={DATA} currency="USD" />);

    expect(screen.queryByText("No active subscriptions yet.")).not.toBeInTheDocument();
    expect(container.querySelector(".recharts-wrapper")).toBeInTheDocument();
    expect(container.querySelectorAll(".recharts-bar-rectangle")).toHaveLength(DATA.length);
  });

  it("uses a different first-bar hue between the light and dark themes", async () => {
    // theme.ts now reads localStorage once into module-level singleton state
    // at import time (so every useTheme() caller stays in sync — see that
    // file's own comment), so comparing two themes in one test needs a
    // genuinely fresh module graph per scenario, not just a localStorage
    // mutation between renders of the same already-imported component.
    localStorage.setItem("paytrack-theme", "light");
    vi.resetModules();
    const { SpendByBillingCycleChart: LightChart } = await import("./SpendByBillingCycleChart");
    const { container: lightContainer } = render(<LightChart data={DATA} currency="USD" />);
    await waitFor(() => {
      expect(lightContainer.querySelectorAll(".recharts-bar-rectangle path").length).toBeGreaterThan(0);
    });
    const lightFill = lightContainer.querySelector(".recharts-bar-rectangle path")?.getAttribute("fill");
    expect(lightFill).toBe("#1c5cab");

    localStorage.setItem("paytrack-theme", "dark");
    vi.resetModules();
    const { SpendByBillingCycleChart: DarkChart } = await import("./SpendByBillingCycleChart");
    const { container: darkContainer } = render(<DarkChart data={DATA} currency="USD" />);
    await waitFor(() => {
      expect(darkContainer.querySelectorAll(".recharts-bar-rectangle path").length).toBeGreaterThan(0);
    });
    const darkFill = darkContainer.querySelector(".recharts-bar-rectangle path")?.getAttribute("fill");
    expect(darkFill).toBe("#9ec5f4");

    expect(lightFill).not.toBe(darkFill);
  });
});
