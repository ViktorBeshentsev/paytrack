import type { UpcomingRenewal } from "../types";

function formatCurrency(value: number, currency: string): string {
  return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(value);
}

function formatDate(iso: string): string {
  return new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

export function UpcomingRenewalsTable({
  renewals,
  baseCurrency,
}: {
  renewals: UpcomingRenewal[];
  baseCurrency: string;
}) {
  if (renewals.length === 0) {
    return <p className="text-sm text-slate-500">No renewals in this window.</p>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-slate-200 text-slate-500">
            <th className="py-2 pr-4 font-medium">Name</th>
            <th className="py-2 pr-4 font-medium">Category</th>
            <th className="py-2 pr-4 font-medium">Renews</th>
            <th className="py-2 pr-4 text-right font-medium">Price</th>
          </tr>
        </thead>
        <tbody>
          {renewals.map((renewal) => (
            <tr key={renewal.id} className="border-b border-slate-100 last:border-0">
              <td className="py-2 pr-4 font-medium text-slate-900">{renewal.name}</td>
              <td className="py-2 pr-4 capitalize text-slate-600">{renewal.category}</td>
              <td className="py-2 pr-4 text-slate-600">{formatDate(renewal.nextRenewalDate)}</td>
              <td className="py-2 pr-4 text-right tabular-nums text-slate-900">
                {formatCurrency(renewal.price, renewal.currency)}
                {renewal.currency !== baseCurrency && (
                  <span className="ml-1 text-xs text-slate-400">
                    ({formatCurrency(renewal.convertedPrice, baseCurrency)})
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
