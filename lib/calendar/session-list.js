"use strict";
const { expandRecurrence } = require("./expand");
const { formatDate } = require("./format");
const { addDaysIso } = require("./upcoming");

const HORIZON_DAYS = 180;

function inBoth(de, en) {
  return de || en ? { de: de || en, en: en || de } : null;
}

function sessionsOf(def, todayIso) {
  if (def.mode === "dates") {
    const kind = def.id === "montagskurs" ? "dates" : def.type;
    return def.sessions.map((session) => ({ ...session, kind, subtitle: inBoth(session.label) }));
  }
  if (def.mode !== "recurring") return [];
  return expandRecurrence(def.recurrence, { from: todayIso, to: addDaysIso(todayIso, HORIZON_DAYS) }).map((occurrence) => {
    const override = (def.overrides || []).find((item) => item.id === occurrence.date);
    return {
      ...occurrence,
      kind: override ? "featured" : "montagskurs",
      status: def.eventStatus,
      subtitle: inBoth(override?.note_de, override?.note_en),
      teacher: override?.teacher || def.defaultTeacher,
      route: override ? `${def.route}/${override.id}` : def.route,
    };
  });
}

// One entry per session, in the shape partials/upcoming-slider.njk renders.
function toCard(def, session, withoutPage) {
  const venue = session.venue || def.venue;
  const { de = {}, en = {} } = def.locales;
  return {
    kind: session.kind,
    title: inBoth(de.title, en.title) || inBoth(def.id),
    subtitle: session.subtitle || inBoth(de.subtitle, en.subtitle),
    dateLabel: {
      de: formatDate(session.start_local, "de", { weekday: true }),
      en: formatDate(session.start_local, "en", { weekday: true }),
    },
    timeLabel: `${session.start_local.slice(11, 16)}–${session.end_local.slice(11, 16)}`,
    venueName: session.room ? `${venue.name} - ${session.room}` : venue.name,
    teacher: session.teacher || null,
    detailHref: withoutPage.has(def.id) ? null : session.route || def.route,
    postponed: def.eventStatus === "postponed" || session.status === "postponed",
  };
}

function listUpcomingSessions(defs, { nowLocal, withoutPage = new Set() }) {
  return defs
    .filter((def) => def.eventStatus !== "cancelled")
    .flatMap((def) => sessionsOf(def, nowLocal.slice(0, 10))
      .filter((session) => session.status !== "cancelled" && session.end_local > nowLocal)
      .map((session) => ({ def, session })))
    .sort((a, b) => a.session.start_local.localeCompare(b.session.start_local) || a.def.id.localeCompare(b.def.id))
    .map(({ def, session }) => toCard(def, session, withoutPage));
}

module.exports = { listUpcomingSessions };
