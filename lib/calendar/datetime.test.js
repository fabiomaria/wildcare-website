// lib/calendar/datetime.test.js
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { formatIcsLocal, formatUtcStamp, sequenceFromUpdatedAt, overallSpan, parseLocal } = require("./datetime");

test("formatIcsLocal pads seconds and strips separators (floating, no Z)", () => {
  assert.equal(formatIcsLocal("2026-10-09T19:00"), "20261009T190000");
  assert.equal(formatIcsLocal("2026-10-09T19:00:30"), "20261009T190030");
});

test("parseLocal throws on malformed input", () => {
  assert.throws(() => parseLocal("2026-13-09 19:00"), /invalid local datetime/);
});

test("parseLocal throws on calendar-invalid day (Feb 30)", () => {
  assert.throws(() => parseLocal("2026-02-30T12:00"), /invalid local datetime/);
});

test("parseLocal accepts Feb 29 in a leap year but rejects it in a non-leap year", () => {
  assert.deepEqual(parseLocal("2028-02-29T12:00"), { y: "2028", mo: "02", d: "29", h: "12", mi: "00", s: "00" });
  assert.throws(() => parseLocal("2026-02-29T12:00"), /invalid local datetime/);
});

test("formatUtcStamp renders a UTC basic-format stamp with Z", () => {
  assert.equal(formatUtcStamp("2026-07-26T10:00:00Z"), "20260726T100000Z");
});

test("sequence is minutes since 1970 and fits 32 bits", () => {
  assert.equal(sequenceFromUpdatedAt("2026-07-26T10:05:00Z"), Math.floor(Date.parse("2026-07-26T10:05:00Z") / 60000));
  assert.ok(sequenceFromUpdatedAt("2099-01-01T00:00:00Z") <= 2147483647);
  assert.ok(sequenceFromUpdatedAt("2026-07-26T10:06:00Z") > sequenceFromUpdatedAt("2026-07-26T10:05:00Z"));
});

test("overallSpan returns earliest start and latest end", () => {
  const span = overallSpan([
    { start_local: "2026-10-10T18:30", end_local: "2026-10-10T21:00" },
    { start_local: "2026-10-09T19:00", end_local: "2026-10-09T21:00" },
    { start_local: "2026-10-11T16:00", end_local: "2026-10-11T19:00" },
  ]);
  assert.deepEqual(span, { start: "2026-10-09T19:00", end: "2026-10-11T19:00" });
});
