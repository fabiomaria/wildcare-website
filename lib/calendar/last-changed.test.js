"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { lastChanged } = require("./last-changed");

const dates = { "class.yaml": "2026-12-04T18:24:58+01:00", "venue.yaml": "2026-12-15T10:00:00+01:00" };
const run = (f) => dates[f] || "";

test("the newest file wins, so a venue correction counts as a change", () => {
  assert.equal(lastChanged(["class.yaml", "venue.yaml"], { run, fallback: "2026-10-01T12:00" }), "2026-12-15T09:00:00.000Z");
});

test("falls back when no file has a commit", () => {
  assert.equal(lastChanged(["new.yaml"], { run, fallback: "2026-10-01T12:00:00Z" }), "2026-10-01T12:00:00.000Z");
});

test("falls back when git is unavailable", () => {
  assert.equal(lastChanged(["class.yaml"], { run() { throw new Error("no git"); }, fallback: "2026-10-01T12:00:00Z" }), "2026-10-01T12:00:00.000Z");
});

test("by default reads the commit date from the git history in cwd", (t) => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "last-changed-"));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  const fallback = "2026-10-01T12:00:00Z";
  fs.writeFileSync(path.join(cwd, "a.yaml"), "a: 1\n");
  assert.equal(lastChanged(["a.yaml"], { cwd, fallback }), "2026-10-01T12:00:00.000Z");

  const env = { ...process.env, GIT_COMMITTER_DATE: "2026-12-04T18:24:58+01:00" };
  const git = (...args) => execFileSync("git", ["-c", "user.name=Test", "-c", "user.email=test@example.com", "-c", "commit.gpgsign=false", ...args], { cwd, env, stdio: "ignore" });
  git("init");
  git("add", "a.yaml");
  git("commit", "-m", "add");
  assert.equal(lastChanged(["a.yaml"], { cwd, fallback }), "2026-12-04T17:24:58.000Z");
});
