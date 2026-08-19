import { vi } from "vitest";

/**
 * Shared jsdom shims for testing Recharts components (see the three
 * `apps/web/src/features/dashboard/components/Spend*Chart.spec.tsx` specs).
 *
 * `useTheme()` reads `window.matchMedia` on mount as a fallback for when no
 * theme is stored yet — jsdom has no implementation at all, so any chart
 * test needs this stubbed even when a theme is already in `localStorage`.
 */
export function mockMatchMedia() {
  vi.stubGlobal(
    "matchMedia",
    vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
}

function rect(width: number, height: number): DOMRect {
  return { width, height, top: 0, left: 0, bottom: 0, right: 0, x: 0, y: 0, toJSON: () => {} } as DOMRect;
}

/**
 * Recharts' `ResponsiveContainer` reads the container's real
 * `getBoundingClientRect()` on mount to size its first render — jsdom
 * returns an all-zero rect by default, which would keep the chart at 0x0
 * and render nothing. Stub a fixed non-zero size so it renders.
 *
 * Axis tick labels are measured via the same API against a hidden
 * `#recharts_measurement_span` — give that one a size proportional to its
 * text instead of the fixed container size, or every label measures as
 * 400px wide and Recharts collapses/drops overlapping axis ticks.
 */
export function mockChartContainerSize() {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (
    this: HTMLElement,
  ) {
    if (this.id === "recharts_measurement_span") {
      return rect((this.textContent ?? "").length * 6, 14);
    }
    return rect(400, 300);
  });
}
