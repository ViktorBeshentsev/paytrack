import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mockChartContainerSize, mockMatchMedia } from "@/test/chart-dom-mocks";
import { SpendOverTimeChart } from "./SpendOverTimeChart";
import type { SpendOverTimePoint } from "../types";

const DATA: SpendOverTimePoint[] = [
  { month: "2026-01", totalMonthlySpend: 10 },
  { month: "2026-02", totalMonthlySpend: 20 },
  { month: "2026-03", totalMonthlySpend: 15 },
];

describe("SpendOverTimeChart", () => {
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
    const { container } = render(<SpendOverTimeChart data={[]} currency="USD" />);

    expect(screen.getByText("No spend data yet.")).toBeInTheDocument();
    expect(container.querySelector(".recharts-wrapper")).not.toBeInTheDocument();
  });

  it("renders the trend area and one x-axis tick per data point without the empty-state fallback", async () => {
    const { container } = render(<SpendOverTimeChart data={DATA} currency="USD" />);

    expect(screen.queryByText("No spend data yet.")).not.toBeInTheDocument();
    expect(container.querySelector(".recharts-wrapper")).toBeInTheDocument();

    await waitFor(() => {
      expect(container.querySelector(".recharts-area-curve")).toBeInTheDocument();
    });
    expect(container.querySelectorAll(".recharts-xAxis .recharts-cartesian-axis-tick")).toHaveLength(
      DATA.length,
    );
  });

  it("uses a different series color between the light and dark themes", async () => {
    // theme.ts now reads localStorage once into module-level singleton state
    // at import time (so every useTheme() caller stays in sync — see that
    // file's own comment), so comparing two themes in one test needs a
    // genuinely fresh module graph per scenario, not just a localStorage
    // mutation between renders of the same already-imported component.
    localStorage.setItem("paytrack-theme", "light");
    vi.resetModules();
    const { SpendOverTimeChart: LightChart } = await import("./SpendOverTimeChart");
    const { container: lightContainer } = render(<LightChart data={DATA} currency="USD" />);
    await waitFor(() => {
      expect(lightContainer.querySelector(".recharts-area-curve")).toBeInTheDocument();
    });
    const lightStroke = lightContainer.querySelector(".recharts-area-curve")?.getAttribute("stroke");
    expect(lightStroke).toBe("#3730a3");

    localStorage.setItem("paytrack-theme", "dark");
    vi.resetModules();
    const { SpendOverTimeChart: DarkChart } = await import("./SpendOverTimeChart");
    const { container: darkContainer } = render(<DarkChart data={DATA} currency="USD" />);
    await waitFor(() => {
      expect(darkContainer.querySelector(".recharts-area-curve")).toBeInTheDocument();
    });
    const darkStroke = darkContainer.querySelector(".recharts-area-curve")?.getAttribute("stroke");
    expect(darkStroke).toBe("#818cf8");

    expect(lightStroke).not.toBe(darkStroke);
  });
});
