/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL: string;
  /** Optional — Sentry error tracking is only initialized when this is set. */
  readonly VITE_SENTRY_DSN?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

/** Injected at build time from the root package.json's version (vite.config.ts). */
declare const __APP_VERSION__: string;

/** Injected at build time from CHANGELOG.json (vite.config.ts). */
declare const __CHANGELOG__: {
  version: string;
  date: string;
  message: string;
  // Optional, hand-translated — new entries land in English only (the
  // auto-changelog hook has no translation step) until manually backfilled
  // here. ChangelogPage falls back to `message` when the active locale has
  // no entry, the same graceful-degradation pattern as the untranslatable
  // server-generated notification text.
  translations?: { ru?: string; uk?: string };
}[];
