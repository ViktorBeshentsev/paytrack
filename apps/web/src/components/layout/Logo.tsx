/**
 * Paytrack's mark: a rounded-square badge with a "P" monogram, in the same
 * flat-color-badge convention as most SaaS app icons (Stripe, Linear,
 * Notion, etc.) — reads clearly at both the 24px header size and the 16px
 * browser-tab favicon size, unlike a thin line icon. Fixed brand indigo
 * (matches `index.css`'s `--primary` / the dashboard charts' `SERIES_COLOR`
 * ramp) rather than `currentColor`, so the mark stays consistent across
 * light/dark instead of blending into whatever text color surrounds it.
 */
export function Logo({ size = 24, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="9" fill="#3730a3" />
      <path
        d="M12 7h7.5c3.6 0 6 2.3 6 5.7s-2.4 5.7-6 5.7H16v6.6h-4V7Zm4 3.2v5h3.3c1.8 0 2.9-1 2.9-2.5s-1.1-2.5-2.9-2.5H16Z"
        fill="white"
      />
    </svg>
  );
}
