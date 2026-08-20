import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useTranslation } from "react-i18next";
import { useTheme } from "@/lib/theme";
import { formatCurrency } from "@/lib/format";
import i18n from "@/lib/i18n";
import type { SpendOverTimePoint } from "../types";

const SERIES_COLOR = "#2a78d6"; // dataviz palette categorical slot 1 (blue), light
const SERIES_COLOR_DARK = "#3987e5"; // categorical slot 1, dark step
// Neutrals below are re-derived from the app's actual design tokens in
// index.css (not an independent chart-only palette), so charts track the
// same cool-slate ramp as the surrounding Card/CardTitle/CardDescription.
const GRID_COLOR = "#e2e8f0"; // --border, light
const GRID_COLOR_DARK = "#46464d"; // --border, dark
const AXIS_COLOR = "#cbd5e1"; // --input, light
const AXIS_COLOR_DARK = "#4a4a52"; // --input, dark
const MUTED_TEXT = "#64748b"; // --muted-foreground, light
const MUTED_TEXT_DARK = "#a1a1aa"; // --muted-foreground, dark
const CHART_SURFACE = "#ffffff"; // --card, light — activeDot ring
const CHART_SURFACE_DARK = "#1c1c20"; // --card, dark — activeDot ring

function formatMonth(month: string): string {
  const [year, m] = month.split("-");
  const date = new Date(Number(year), Number(m) - 1, 1);
  return date.toLocaleDateString(i18n.language, { month: "short", year: "2-digit" });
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
  const { t } = useTranslation("dashboard");
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const seriesColor = isDark ? SERIES_COLOR_DARK : SERIES_COLOR;
  const gridColor = isDark ? GRID_COLOR_DARK : GRID_COLOR;
  const axisColor = isDark ? AXIS_COLOR_DARK : AXIS_COLOR;
  const mutedText = isDark ? MUTED_TEXT_DARK : MUTED_TEXT;
  const chartSurface = isDark ? CHART_SURFACE_DARK : CHART_SURFACE;

  if (data.length === 0) {
    return <p className="text-sm text-muted-foreground">{t("noSpendData")}</p>;
  }

  // Fixed pixel widths assumed a short "$260.00" style; locale-aware
  // formatting can be considerably longer ("260,00 USD" in ru/uk — the
  // currency code trails the number instead of a single leading symbol),
  // which clipped the widest tick's leading digits against a hardcoded
  // width. Size to the actual longest formatted label instead, same
  // technique already used for SpendByCategoryChart's category-label axis.
  const maxValue = Math.max(...data.map((point) => point.totalMonthlySpend));
  const longestValueLabelLength = formatCurrency(maxValue, currency).length;
  const yAxisWidth = Math.min(120, Math.max(72, longestValueLabelLength * 7 + 16));

  return (
    <ResponsiveContainer width="100%" height={260}>
      <AreaChart data={data} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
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
          tick={{ fill: mutedText, fontSize: 12 }}
          tickLine={false}
        />
        <YAxis
          tickFormatter={(value: number) => formatCurrency(value, currency)}
          stroke={axisColor}
          tick={{ fill: mutedText, fontSize: 12 }}
          tickLine={false}
          width={yAxisWidth}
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
