/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

/** Injected at build time from the root package.json's version (vite.config.ts). */
declare const __APP_VERSION__: string;
