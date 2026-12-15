"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { listUpcomingSessions } = require("./session-list");

const NOW = "2026-12-15T12:00";
const VENUE = { name: "Das Andere Theater" };

function session(start, end, extra = {}) {
  return { id: start, label: null, start_local: start, end_local: end, status: "scheduled", venue: VENUE, room: null, teacher: null, ...extra };
}

function definition(extra = {}) {
  return {
    id: "lab", route: "/lab", type: "workshop", mode: "dates", eventStatus: "scheduled", venue: VENUE,
    locales: { de: { title: "Labor" }, en: { title: "Lab" } },
    sessions: [session("2026-12-18T10:00", "2026-12-18T12:00")],
    ...extra,
  };
}

const CLASS = definition({
  id: "montagskurs", route: "/montagskurs", type: "montagskurs",
  locales: { de: { title: "Montagskurs — Contact Improvisation in Graz" } },
  sessions: [
    session("2027-01-11T17:30", "2027-01-11T19:00"),
    session("2026-12-21T17:30", "2026-12-21T19:00", { room: "2 Stock" }),
  ],
});

const list = (defs, withoutPage = new Set()) => listUpcomingSessions(defs, { nowLocal: NOW, withoutPage });

test("each session is one card, sorted by start", () => {
  const cards = list([CLASS]);
  assert.deepEqual(cards.map((card) => card.dateLabel.de), ["Montag, 21. Dezember 2026", "Montag, 11. Jänner 2027"]);
  assert.deepEqual(cards[0], {
    kind: "dates",
    title: { de: "Montagskurs — Contact Improvisation in Graz", en: "Montagskurs — Contact Improvisation in Graz" },
    subtitle: null,
    dateLabel: { de: "Montag, 21. Dezember 2026", en: "Monday, 21 December 2026" },
    timeLabel: "17:30–19:00",
    venueName: "Das Andere Theater - 2 Stock",
    teacher: null,
    detailHref: "/montagskurs",
    postponed: false,
  });
});

test("sessions of different offers are sorted together by start", () => {
  assert.deepEqual(list([CLASS, definition()]).map((s) => s.detailHref), ["/lab", "/montagskurs", "/montagskurs"]);
});

test("ended and cancelled sessions are left out; one in progress stays", () => {
  const sessions = [
    session("2026-12-15T09:00", "2026-12-15T11:00"),
    session("2026-12-15T10:00", "2026-12-15T12:00"),
    session("2026-12-15T11:00", "2026-12-15T13:00"),
    session("2026-12-16T11:00", "2026-12-16T13:00", { status: "cancelled" }),
  ];
  assert.deepEqual(list([definition({ sessions })]).map((s) => s.timeLabel), ["11:00–13:00"]);
});

test("a cancelled offer is left out even if its sessions say scheduled", () => {
  assert.deepEqual(list([definition({ eventStatus: "cancelled" })]), []);
});

test("more than six sessions are all returned", () => {
  const sessions = Array.from({ length: 9 }, (_, i) => session(`2026-12-2${i}T10:00`, `2026-12-2${i}T12:00`));
  assert.equal(list([definition({ sessions })]).length, 9);
});

test("a postponed session or offer is listed and marked", () => {
  const sessions = [
    session("2026-12-18T10:00", "2026-12-18T12:00", { status: "postponed" }),
    session("2026-12-19T10:00", "2026-12-19T12:00"),
  ];
  assert.deepEqual(list([definition({ sessions })]).map((s) => s.postponed), [true, false]);
  assert.deepEqual(list([definition({ sessions, eventStatus: "postponed" })]).map((s) => s.postponed), [true, true]);
});

test("an id in withoutPage gives detailHref: null", () => {
  assert.equal(list([definition()], new Set(["lab"]))[0].detailHref, null);
  assert.equal(list([definition()])[0].detailHref, "/lab");
});

test("a title in one language is used for both", () => {
  assert.deepEqual(list([definition({ locales: { en: { title: "Lab" } } })])[0].title, { de: "Lab", en: "Lab" });
  assert.deepEqual(list([definition({ locales: { de: { title: "Labor" } } })])[0].title, { de: "Labor", en: "Labor" });
});

test("a session label replaces the offer's subtitle; room and teacher are kept", () => {
  const locales = { de: { title: "Labor", subtitle: "Untertitel" } };
  const sessions = [
    session("2026-12-18T10:00", "2026-12-18T12:00", { label: "Open jam", venue: { name: "Spektral" }, room: "1A", teacher: "Verena" }),
    session("2026-12-19T10:00", "2026-12-19T12:00"),
  ];
  const [labelled, plain] = list([definition({ locales, sessions })]);
  assert.deepEqual(labelled.subtitle, { de: "Open jam", en: "Open jam" });
  assert.equal(labelled.venueName, "Spektral - 1A");
  assert.equal(labelled.teacher, "Verena");
  assert.deepEqual(plain.subtitle, { de: "Untertitel", en: "Untertitel" });
});

test("a recurring class is expanded for 180 days, without excluded dates", () => {
  const recurring = definition({
    id: "montagskurs", route: "/montagskurs", mode: "recurring", sessions: undefined, defaultTeacher: "Verena",
    recurrence: { weekday: "monday", start_time: "17:30", end_time: "19:00", anchor: "2026-01-05", except: ["2026-12-28"] },
    overrides: [{ id: "2027-01-04", teacher: "Guest", status: "scheduled", note_de: "Sonderabend", note_en: "" }],
  });
  const cards = list([recurring]);
  // 25 Mondays from 21 December to 13 June (day 180), minus the excluded one.
  assert.equal(cards.length, 24);
  assert.deepEqual(cards.slice(0, 2).map((c) => [c.kind, c.teacher, c.detailHref]), [
    ["montagskurs", "Verena", "/montagskurs"],
    ["featured", "Guest", "/montagskurs/2027-01-04"],
  ]);
  assert.deepEqual(cards[1].subtitle, { de: "Sonderabend", en: "Sonderabend" });
});

test("no sessions gives []", () => {
  assert.deepEqual(list([]), []);
});
