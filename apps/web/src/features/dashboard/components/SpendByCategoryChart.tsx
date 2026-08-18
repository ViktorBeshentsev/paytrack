import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useTheme } from "@/lib/theme";
import type { SpendByCategoryEntry } from "../types";

// Sequential single-hue ramp (dataviz: "compare magnitude" -> sequential,
// one hue, more-is-darker) rather than a categorical color per bar, since
// the categories aren't the subject here — the spend magnitude is.
// Light: highest magnitude = darkest/most saturated step, receding to the
// near-white light surface for the lowest. Dark: the sequential ramp's
// anchor flips (dataviz color-formula.md) — highest magnitude takes the
// brightest step for legibility on the dark card, lowest recedes toward
// (but stays a step lighter than) the dark surface so it doesn't vanish.
const HUE_STEPS = ["#1c5cab", "#256abf", "#2a78d6", "#3987e5", "#5598e7", "#86b6ef", "#9ec5f4", "#b7d3f6"];
const HUE_STEPS_DARK = ["#9ec5f4", "#86b6ef", "#6da7ec", "#5598e7", "#3987e5", "#2a78d6", "#256abf", "#1c5cab"];
const GRID_COLOR = "#e1e0d9";
const GRID_COLOR_DARK = "#3a3a3f";
const AXIS_COLOR = "#c3c2b7";
const AXIS_COLOR_DARK = "#4a4a52";
const MUTED_TEXT = "#898781"; // mode-invariant per dataviz palette.md
const CURSOR_FILL = "#f0efec";
const CURSOR_FILL_DARK = "#383835";

function formatCurrency(value: number, currency: string): string {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(value);
}

interface TooltipPayloadItem {
  payload: SpendByCategoryEntry;
}

function ChartTooltip({
  active,
  payload,
  currency,
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  currency: string;
}) {
  if (!active || !payload?.length) return null;
  const entry = payload[0]!.payload;
  return (
    <div className="rounded-md border border-border bg-card px-3 py-2 text-sm shadow-sm">
      <div className="font-medium capitalize text-foreground">{entry.category}</div>
      <div className="text-muted-foreground">{formatCurrency(entry.totalSpend, currency)}</div>
    </div>
  );
}

/**
 * Categorical comparison of projected spend by category over the selected
 * period. Data arrives pre-sorted descending by the API; a single
 * sequential hue (darkest = highest spend) reinforces the magnitude
 * ordering rather than treating categories as distinct identities.
 */
export function SpendByCategoryChart({
  data,
  currency,
}: {
  data: SpendByCategoryEntry[];
  currency: string;
}) {
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const hueSteps = isDark ? HUE_STEPS_DARK : HUE_STEPS;
  const gridColor = isDark ? GRID_COLOR_DARK : GRID_COLOR;
  const axisColor = isDark ? AXIS_COLOR_DARK : AXIS_COLOR;
  const cursorFill = isDark ? CURSOR_FILL_DARK : CURSOR_FILL;

  if (data.length === 0) {
    return <p className="text-sm text-muted-foreground">No active subscriptions yet.</p>;
  }

  // Size the reserved category-label column to the longest actual label
  // instead of a worst-case fixed width — Recharts right-aligns the tick
  // text against the axis, so unused width there renders as blank space
  // to the left of the label rather than usable plot width.
  const longestLabelLength = Math.max(...data.map((entry) => entry.category.length));
  const yAxisWidth = Math.min(140, Math.max(60, longestLabelLength * 7 + 20));

  return (
    <ResponsiveContainer width="100%" height={Math.max(180, data.length * 40)}>
      <BarChart data={data} layout="vertical" margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
        <CartesianGrid stroke={gridColor} horizontal={false} />
        <XAxis
          type="number"
          tickFormatter={(value: number) => formatCurrency(value, currency)}
          stroke={axisColor}
          tick={{ fill: MUTED_TEXT, fontSize: 12 }}
          tickLine={false}
        />
        <YAxis
          type="category"
          dataKey="category"
          stroke={axisColor}
          tick={{ fill: MUTED_TEXT, fontSize: 12 }}
          tickLine={false}
          width={yAxisWidth}
          className="capitalize"
        />
        <Tooltip content={<ChartTooltip currency={currency} />} cursor={{ fill: cursorFill }} />
        <Bar dataKey="totalSpend" radius={[0, 4, 4, 0]} maxBarSize={24}>
          {data.map((entry, index) => (
            <Cell key={entry.category} fill={hueSteps[Math.min(index, hueSteps.length - 1)]} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
