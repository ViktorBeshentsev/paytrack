import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useTheme } from "@/lib/theme";
import type { SpendOverTimePoint } from "../types";

const SERIES_COLOR = "#2a78d6"; // dataviz palette categorical slot 1 (blue), light
const SERIES_COLOR_DARK = "#3987e5"; // categorical slot 1, dark step
const GRID_COLOR = "#e1e0d9";
const GRID_COLOR_DARK = "#3a3a3f";
const AXIS_COLOR = "#c3c2b7";
const AXIS_COLOR_DARK = "#4a4a52";
const MUTED_TEXT = "#898781"; // mode-invariant per dataviz palette.md
const CHART_SURFACE = "#fcfcfb"; // activeDot ring, light chart surface
const CHART_SURFACE_DARK = "#1a1a19"; // activeDot ring, dark chart surface

function formatMonth(month: string): string {
  const [year, m] = month.split("-");
  const date = new Date(Number(year), Number(m) - 1, 1);
  return date.toLocaleDateString(undefined, { month: "short", year: "2-digit" });
}

function formatCurrency(value: number, currency: string): string {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(value);
}

interface TooltipPayloadItem {
  value: number;
  payload: SpendOverTimePoint;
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
  const point = payload[0]!.payload;
  return (
    <div className="rounded-md border border-border bg-card px-3 py-2 text-sm shadow-sm">
      <div className="font-medium text-foreground">{formatMonth(point.month)}</div>
      <div className="text-muted-foreground">{formatCurrency(point.totalMonthlySpend, currency)}</div>
    </div>
  );
}

/**
 * Single-series trend-over-time chart (dataviz: "trend over time" -> line/area
 * for a single series, 1 categorical hue, no legend needed for one series).
 * Note: for the MVP there's no historical price tracking, so every point
 * projects the *current* active subscriptions' monthly-equivalent cost — see
 * the API-side comment in `dashboard.service.ts`.
 */
export function SpendOverTimeChart({
  data,
  currency,
}: {
  data: SpendOverTimePoint[];
  currency: string;
}) {
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const seriesColor = isDark ? SERIES_COLOR_DARK : SERIES_COLOR;
  const gridColor = isDark ? GRID_COLOR_DARK : GRID_COLOR;
  const axisColor = isDark ? AXIS_COLOR_DARK : AXIS_COLOR;
  const chartSurface = isDark ? CHART_SURFACE_DARK : CHART_SURFACE;

  if (data.length === 0) {
    return <p className="text-sm text-muted-foreground">No spend data yet.</p>;
  }

  return (
    <ResponsiveContainer width="100%" height={260}>
      <AreaChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="spendOverTimeFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={seriesColor} stopOpacity={0.1} />
            <stop offset="100%" stopColor={seriesColor} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke={gridColor} strokeDasharray="0" vertical={false} />
        <XAxis
          dataKey="month"
          tickFormatter={formatMonth}
          stroke={axisColor}
          tick={{ fill: MUTED_TEXT, fontSize: 12 }}
          tickLine={false}
        />
        <YAxis
          tickFormatter={(value: number) => formatCurrency(value, currency)}
          stroke={axisColor}
          tick={{ fill: MUTED_TEXT, fontSize: 12 }}
          tickLine={false}
          width={72}
        />
        <Tooltip content={<ChartTooltip currency={currency} />} />
        <Area
          type="monotone"
          dataKey="totalMonthlySpend"
          stroke={seriesColor}
          strokeWidth={2}
          fill="url(#spendOverTimeFill)"
          dot={false}
          activeDot={{ r: 4, fill: seriesColor, stroke: chartSurface, strokeWidth: 2 }}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
