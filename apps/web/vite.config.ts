import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";
import { readFileSync } from "node:fs";

// Root package.json's version is auto-bumped on every commit (see
// scripts/bump-version.js + .githooks/pre-commit) and surfaced in the app
// footer via this build-time constant.
const rootPkg = JSON.parse(
  readFileSync(path.resolve(import.meta.dirname, "../../package.json"), "utf-8"),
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
  },
  server: {
    port: 5173,
  },
});
