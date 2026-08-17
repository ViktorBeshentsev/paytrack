import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { SpendByCategoryEntry } from "../types";

// Sequential single-hue ramp (dataviz: "compare magnitude" -> sequential,
// one hue, more-is-darker) rather than a categorical color per bar, since
// the categories aren't the subject here — the spend magnitude is.
const HUE_STEPS = ["#1c5cab", "#256abf", "#2a78d6", "#3987e5", "#5598e7", "#86b6ef", "#9ec5f4", "#b7d3f6"];
const GRID_COLOR = "#e1e0d9";
const AXIS_COLOR = "#c3c2b7";
const MUTED_TEXT = "#898781";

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
    <div className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm">
      <div className="font-medium capitalize text-slate-900">{entry.category}</div>
      <div className="text-slate-600">{formatCurrency(entry.totalMonthlySpend, currency)}/mo</div>
    </div>
  );
}

/**
 * Categorical comparison of monthly spend by category. Data arrives
 * pre-sorted descending by the API; a single sequential hue (darkest =
 * highest spend) reinforces the magnitude ordering rather than treating
 * categories as distinct identities.
 */
export function SpendByCategoryChart({
  data,
  currency,
}: {
  data: SpendByCategoryEntry[];
  currency: string;
}) {
  if (data.length === 0) {
    return <p className="text-sm text-slate-500">No active subscriptions yet.</p>;
  }

  return (
    <ResponsiveContainer width="100%" height={Math.max(180, data.length * 40)}>
      <BarChart data={data} layout="vertical" margin={{ top: 8, right: 24, left: 8, bottom: 0 }}>
        <CartesianGrid stroke={GRID_COLOR} horizontal={false} />
        <XAxis
          type="number"
          tickFormatter={(value: number) => formatCurrency(value, currency)}
          stroke={AXIS_COLOR}
          tick={{ fill: MUTED_TEXT, fontSize: 12 }}
          tickLine={false}
        />
        <YAxis
          type="category"
          dataKey="category"
          stroke={AXIS_COLOR}
          tick={{ fill: MUTED_TEXT, fontSize: 12 }}
          tickLine={false}
          width={110}
          className="capitalize"
        />
        <Tooltip content={<ChartTooltip currency={currency} />} cursor={{ fill: "#f0efec" }} />
        <Bar dataKey="totalMonthlySpend" radius={[0, 4, 4, 0]} maxBarSize={24}>
          {data.map((entry, index) => (
            <Cell key={entry.category} fill={HUE_STEPS[Math.min(index, HUE_STEPS.length - 1)]} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
