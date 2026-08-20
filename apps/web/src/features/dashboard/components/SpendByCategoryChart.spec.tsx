import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mockChartContainerSize, mockMatchMedia } from "@/test/chart-dom-mocks";
import { SpendByCategoryChart } from "./SpendByCategoryChart";
import type { SpendByCategoryEntry } from "../types";

const DATA: SpendByCategoryEntry[] = [
  { category: "streaming", totalSpend: 45 },
  { category: "software", totalSpend: 20 },
  { category: "fitness", totalSpend: 10 },
];

describe("SpendByCategoryChart", () => {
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
    const { container } = render(<SpendByCategoryChart data={[]} currency="USD" />);

    expect(screen.getByText("No active subscriptions yet.")).toBeInTheDocument();
    expect(container.querySelector(".recharts-wrapper")).not.toBeInTheDocument();
  });

  it("renders a bar per category without the empty-state fallback", () => {
    const { container } = render(<SpendByCategoryChart data={DATA} currency="USD" />);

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
    const { SpendByCategoryChart: LightChart } = await import("./SpendByCategoryChart");
    const { container: lightContainer } = render(<LightChart data={DATA} currency="USD" />);
    await waitFor(() => {
      expect(lightContainer.querySelectorAll(".recharts-bar-rectangle path").length).toBeGreaterThan(0);
    });
    const lightFill = lightContainer.querySelector(".recharts-bar-rectangle path")?.getAttribute("fill");
    expect(lightFill).toBe("#312e81");

    localStorage.setItem("paytrack-theme", "dark");
    vi.resetModules();
    const { SpendByCategoryChart: DarkChart } = await import("./SpendByCategoryChart");
    const { container: darkContainer } = render(<DarkChart data={DATA} currency="USD" />);
    await waitFor(() => {
      expect(darkContainer.querySelectorAll(".recharts-bar-rectangle path").length).toBeGreaterThan(0);
    });
    const darkFill = darkContainer.querySelector(".recharts-bar-rectangle path")?.getAttribute("fill");
    expect(darkFill).toBe("#c7d2fe");

    expect(lightFill).not.toBe(darkFill);
  });
});
