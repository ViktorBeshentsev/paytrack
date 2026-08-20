#!/usr/bin/env node
// Appends a CHANGELOG.json entry for the commit that was just made.
// Invoked by .githooks/post-commit, which then amends that entry into the
// same commit — see that file for why this has to happen post-commit
// rather than in a commit-msg hook. Reads the just-created commit's own
// subject line (HEAD, since post-commit runs after the commit exists) and
// the version .githooks/pre-commit already bumped and committed.
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const repoRoot = path.join(__dirname, "..");

const pkg = JSON.parse(fs.readFileSync(path.join(repoRoot, "package.json"), "utf8"));
const subject = execFileSync("git", ["log", "-1", "--pretty=%s"], { cwd: repoRoot, encoding: "utf8" }).trim();

if (!subject) {
  process.exit(0);
}

const changelogPath = path.join(repoRoot, "CHANGELOG.json");
const changelog = fs.existsSync(changelogPath)
  ? JSON.parse(fs.readFileSync(changelogPath, "utf8"))
  : [];

// post-commit re-runs this script once more after its own `--amend` (see
// that file); this run recomputes the same version/message, so replace any
// existing entry for that version instead of accumulating a duplicate.
const withoutCurrentVersion = changelog.filter((entry) => entry.version !== pkg.version);
withoutCurrentVersion.unshift({
  version: pkg.version,
  date: new Date().toISOString().slice(0, 10),
  message: subject,
});

fs.writeFileSync(changelogPath, `${JSON.stringify(withoutCurrentVersion, null, 2)}\n`);
console.log(`Recorded changelog entry for v${pkg.version}`);
