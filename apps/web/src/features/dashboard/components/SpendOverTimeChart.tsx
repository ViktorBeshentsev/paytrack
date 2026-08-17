import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { SpendOverTimePoint } from "../types";

const SERIES_COLOR = "#2a78d6"; // dataviz palette categorical slot 1 (blue)
const GRID_COLOR = "#e1e0d9";
const AXIS_COLOR = "#c3c2b7";
const MUTED_TEXT = "#898781";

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
    <div className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm">
      <div className="font-medium text-slate-900">{formatMonth(point.month)}</div>
      <div className="text-slate-600">{formatCurrency(point.totalMonthlySpend, currency)}</div>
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
  if (data.length === 0) {
    return <p className="text-sm text-slate-500">No spend data yet.</p>;
  }

  return (
    <ResponsiveContainer width="100%" height={260}>
      <AreaChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="spendOverTimeFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={SERIES_COLOR} stopOpacity={0.1} />
            <stop offset="100%" stopColor={SERIES_COLOR} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke={GRID_COLOR} strokeDasharray="0" vertical={false} />
        <XAxis
          dataKey="month"
          tickFormatter={formatMonth}
          stroke={AXIS_COLOR}
          tick={{ fill: MUTED_TEXT, fontSize: 12 }}
          tickLine={false}
        />
        <YAxis
          tickFormatter={(value: number) => formatCurrency(value, currency)}
          stroke={AXIS_COLOR}
          tick={{ fill: MUTED_TEXT, fontSize: 12 }}
          tickLine={false}
          width={72}
        />
        <Tooltip content={<ChartTooltip currency={currency} />} />
        <Area
          type="monotone"
          dataKey="totalMonthlySpend"
          stroke={SERIES_COLOR}
          strokeWidth={2}
          fill="url(#spendOverTimeFill)"
          dot={false}
          activeDot={{ r: 4, fill: SERIES_COLOR, stroke: "#fcfcfb", strokeWidth: 2 }}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
