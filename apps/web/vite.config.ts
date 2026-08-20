import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";
import { readFileSync } from "node:fs";

// Root package.json's version is auto-bumped on every commit (see
// scripts/bump-version.js + .githooks/pre-commit) and surfaced in the app
// header via this build-time constant.
const rootPkg = JSON.parse(
  readFileSync(path.resolve(import.meta.dirname, "../../package.json"), "utf-8"),
);

// CHANGELOG.json entries are added by hand (deliberately, with ru/uk
// translations included) rather than auto-generated per commit — rendered
// by ChangelogPage via this build-time constant, no fetch, no API endpoint.
const changelog = JSON.parse(
  readFileSync(path.resolve(import.meta.dirname, "../../CHANGELOG.json"), "utf-8"),
);

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  define: {
    __APP_VERSION__: JSON.stringify(rootPkg.version),
    __CHANGELOG__: JSON.stringify(changelog),
  },
  // Only the GitHub Pages deploy workflow sets VITE_BASE_PATH (project
  // sites serve from /<repo>/, not /) — Docker/local builds are unaffected.
  base: process.env.VITE_BASE_PATH ?? "/",
  server: {
    port: 5173,
  },
});
