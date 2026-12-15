"use strict";
const { escapeText, assemble } = require("./text");
const { formatIcsLocal, formatUtcStamp, sequenceFromUpdatedAt } = require("./datetime");
const { rruleString, exdateLocals, firstOccurrenceLocal } = require("./expand");

const ORIGIN = "https://wildcare.space";
const PRODID = "-//Wild Care//Calendar//EN";
const ICS_STATUS = { scheduled: "CONFIRMED", cancelled: "CANCELLED", postponed: "TENTATIVE", rescheduled: "TENTATIVE", moved_online: "CONFIRMED" };

const TZID = "Europe/Vienna";
const VTIMEZONE = [
  "BEGIN:VTIMEZONE",
  `TZID:${TZID}`,
  "BEGIN:DAYLIGHT",
  "DTSTART:19700329T020000",
  "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU",
  "TZOFFSETFROM:+0100",
  "TZOFFSETTO:+0200",
  "TZNAME:CEST",
  "END:DAYLIGHT",
  "BEGIN:STANDARD",
  "DTSTART:19701025T030000",
  "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU",
  "TZOFFSETFROM:+0200",
  "TZOFFSETTO:+0100",
  "TZNAME:CET",
  "END:STANDARD",
  "END:VTIMEZONE",
];

function localTimeLine(property, ...locals) {
  return `${property};TZID=${TZID}:${locals.map(formatIcsLocal).join(",")}`;
}

function venueSummaryLine(v) {
  return `${v.name}, ${v.street}, ${v.postal_code} ${v.city}`;
}

function descriptionFor(def, locale, teacher) {
  const l = def.locales[locale] || {};
  const parts = [];
  if (l.summary) parts.push(l.summary);
  if (teacher) parts.push(`Leitung / Teacher: ${teacher}`);
  if (def.registrationUrl) parts.push(`Anmeldung / Registration: ${def.registrationUrl}`);
  return parts.join("\n");
}

function eventVevents(def) {
  const stamp = formatUtcStamp(def.updatedAt);
  const seq = sequenceFromUpdatedAt(def.updatedAt);
  const title = (def.locales[def.primaryLocale] || {}).title || def.id;
  return def.sessions.map((s) => {
    const description = descriptionFor(def, def.primaryLocale, s.teacher);
    const lines = [
      "BEGIN:VEVENT",
      `UID:${s.uid}`,
      `DTSTAMP:${stamp}`,
      localTimeLine("DTSTART", s.start_local),
      localTimeLine("DTEND", s.end_local),
      `SUMMARY:${escapeText(title)}`,
      `LOCATION:${escapeText(`${venueSummaryLine(s.venue || def.venue)}${s.room ? ` - ${s.room}` : ""}`)}`,
    ];
    if (description) lines.push(`DESCRIPTION:${escapeText(description)}`);
    lines.push(`URL:${ORIGIN}${def.route}`);
    lines.push(`STATUS:${ICS_STATUS[s.status] || "CONFIRMED"}`);
    lines.push(`SEQUENCE:${seq}`);
    lines.push(`LAST-MODIFIED:${stamp}`);
    lines.push("END:VEVENT");
    return lines;
  });
}

function buildCalendar(vevents, { name } = {}) {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", `PRODID:${PRODID}`, "CALSCALE:GREGORIAN", "METHOD:PUBLISH"];
  if (name) lines.push(`X-WR-CALNAME:${escapeText(name)}`);
  lines.push(...VTIMEZONE);
  for (const block of vevents) lines.push(...block);
  lines.push("END:VCALENDAR");
  return assemble(lines);
}

function perEventCalendar(def) {
  return buildCalendar(eventVevents(def));
}

function recurringVevents(def) {
  const stamp = formatUtcStamp(def.updatedAt);
  const seq = sequenceFromUpdatedAt(def.updatedAt);
  const title = (def.locales[def.primaryLocale] || {}).title || def.id;
  const location = venueSummaryLine(def.venue);
  const uid = `${def.id}@wildcare.space`;
  const first = firstOccurrenceLocal(def.recurrence);

  const series = [
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${stamp}`,
    localTimeLine("DTSTART", first.start_local),
    localTimeLine("DTEND", first.end_local),
    `RRULE:${rruleString(def.recurrence)}`,
  ];
  const exdates = exdateLocals(def.recurrence);
  if (exdates.length) series.push(localTimeLine("EXDATE", ...exdates));
  const seriesTitle = def.defaultTeacher ? `${title} — ${def.defaultTeacher}` : title;
  series.push(`SUMMARY:${escapeText(seriesTitle)}`);
  series.push(`LOCATION:${escapeText(location)}`);
  series.push(`URL:${ORIGIN}${def.route}`);
  series.push(`STATUS:${ICS_STATUS[def.eventStatus] || "CONFIRMED"}`);
  series.push(`SEQUENCE:${seq}`);
  series.push(`LAST-MODIFIED:${stamp}`);
  series.push("END:VEVENT");

  const blocks = [series];
  for (const f of def.featured || []) {
    const summary = f.teacher ? `${title} — ${f.teacher}` : title;
    blocks.push([
      "BEGIN:VEVENT",
      `UID:${uid}`,
      localTimeLine("RECURRENCE-ID", f.start_local),
      `DTSTAMP:${stamp}`,
      localTimeLine("DTSTART", f.start_local),
      localTimeLine("DTEND", f.end_local),
      `SUMMARY:${escapeText(summary)}`,
      `LOCATION:${escapeText(location)}`,
      `URL:${ORIGIN}${def.route}/${f.id}`,
      `STATUS:CONFIRMED`,
      `SEQUENCE:${seq}`,
      `LAST-MODIFIED:${stamp}`,
      "END:VEVENT",
    ]);
  }
  return blocks;
}

function masterFeed(defs) {
  const vevents = [];
  for (const def of defs) {
    if (def.mode === "recurring") vevents.push(...recurringVevents(def));
    else vevents.push(...eventVevents(def));
  }
  return buildCalendar(vevents, { name: "Wild Care" });
}

module.exports = { venueSummaryLine, eventVevents, buildCalendar, perEventCalendar, recurringVevents, masterFeed };
