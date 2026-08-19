#!/usr/bin/env node
// Bumps the root package.json's patch version. Invoked by .githooks/pre-commit
// so every commit carries an incremented version, displayed in the web app's
// footer (apps/web/vite.config.ts injects it at build time).
const fs = require("node:fs");
const path = require("node:path");

const pkgPath = path.join(__dirname, "..", "package.json");
const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));

const parts = pkg.version.split(".").map(Number);
if (parts.length !== 3 || parts.some(Number.isNaN)) {
  throw new Error(`Unexpected version format in package.json: "${pkg.version}"`);
}
parts[2] += 1;
pkg.version = parts.join(".");

fs.writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);
console.log(`Bumped root package.json version to ${pkg.version}`);
