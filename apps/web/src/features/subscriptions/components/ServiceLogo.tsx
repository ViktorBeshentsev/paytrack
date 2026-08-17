import { useState } from "react";

/**
 * Real-brand logo fetched from Google's keyless favicon-by-domain endpoint.
 * (Clearbit's logo-by-domain endpoint was tried first, but its requests hang
 * indefinitely in this environment — likely blocked by a proxy/DNS filter,
 * since Clearbit is also a data-enrichment company on many blocklists.)
 * Falls back to an initial-letter badge (same treatment as `HeaderAvatar` in
 * `AppShell.tsx`) if the domain is missing or the image fails to load, since
 * this is a third-party network call that can fail or rate-limit.
 */
export function ServiceLogo({
  domain,
  name,
  size = 32,
}: {
  domain?: string;
  name: string;
  size?: number;
}) {
  const [failed, setFailed] = useState(false);

  const showFallback = !domain || failed;

  return (
    <span
      className="flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-muted text-muted-foreground"
      style={{ width: size, height: size }}
    >
      {showFallback ? (
        <span className="text-sm font-medium">{name.charAt(0).toUpperCase()}</span>
      ) : (
        <img
          src={`https://www.google.com/s2/favicons?domain=${domain}&sz=${size * 2}`}
          alt=""
          className="h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      )}
    </span>
  );
}
