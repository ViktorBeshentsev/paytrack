#!/usr/bin/env node
// Appends a CHANGELOG.json entry for the commit currently being made.
// Invoked by .githooks/commit-msg (which passes the commit-message file's
// path as argv[2]) — runs after .githooks/pre-commit has already bumped
// package.json's version, so that version is what gets recorded here.
const fs = require("node:fs");
const path = require("node:path");

const repoRoot = path.join(__dirname, "..");
const messageFilePath = process.argv[2];
if (!messageFilePath) {
  throw new Error("append-changelog.js requires the commit-message file path as its argument");
}

const pkg = JSON.parse(fs.readFileSync(path.join(repoRoot, "package.json"), "utf8"));
const subject = fs
  .readFileSync(messageFilePath, "utf8")
  .split("\n")[0]
  .trim();

// Merge/amend commits, or a message body starting with a comment/blank line
// (e.g. an aborted or comment-only message), have nothing meaningful to log.
if (!subject || subject.startsWith("#")) {
  process.exit(0);
}

const changelogPath = path.join(repoRoot, "CHANGELOG.json");
const changelog = fs.existsSync(changelogPath)
  ? JSON.parse(fs.readFileSync(changelogPath, "utf8"))
  : [];

// Re-running commit-msg (e.g. `git commit --amend`) re-bumps to the same
// version pre-commit already produced last time; replace that entry instead
// of accumulating a duplicate for one logical commit.
const withoutCurrentVersion = changelog.filter((entry) => entry.version !== pkg.version);
withoutCurrentVersion.unshift({
  version: pkg.version,
  date: new Date().toISOString().slice(0, 10),
  message: subject,
});

fs.writeFileSync(changelogPath, `${JSON.stringify(withoutCurrentVersion, null, 2)}\n`);
console.log(`Recorded changelog entry for v${pkg.version}`);
