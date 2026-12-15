"use strict";
const { execFileSync } = require("node:child_process");

function gitCommitDate(cwd) {
  return (file) => execFileSync("git", ["log", "-1", "--format=%cI", "--", file], {
    cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"],
  }).trim();
}

// Newest commit date across the files a calendar entry is built from. Without
// git history (new file, no repository, no git) the fallback is used instead.
function lastChanged(files, { cwd, fallback, run = gitCommitDate(cwd) }) {
  const times = files.map((file) => {
    try {
      return Date.parse(run(file));
    } catch {
      return NaN;
    }
  }).filter((time) => !Number.isNaN(time));
  return new Date(times.length ? Math.max(...times) : fallback).toISOString();
}

module.exports = { lastChanged };
