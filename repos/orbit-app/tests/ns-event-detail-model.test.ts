import assert from "node:assert/strict";
import test from "node:test";
import {
  journeyOverview,
  journeyPrep,
} from "../../orbits/shared/mock/demo-world/events-journey";
import {
  eventDetailCopy,
  eventFamilyName,
  eventNamesMasked,
  eventPersonRow,
  eventPersonDetail,
  eventRouteParam,
} from "../src/ns/pages/event-detail/ns-event-detail-model";
import { eventDetailVM } from "../src/ns/pages/event-detail/ns-event-detail-live-model";
import { eventPrepVM } from "../src/ns/pages/event-detail/ns-event-prep-model";
const cp = (
  key: Parameters<typeof eventDetailCopy>[1],
  p?: Record<string, string | number>,
) => eventDetailCopy("ja", key, p);
test("only the family name appears before the one-hour reveal, including names without spaces", () => {
  assert.equal(eventFamilyName("陳 思遠"), "陳 ●●");
  assert.equal(eventFamilyName("陳思遠"), "陳 ●●");
  const start = "2026-12-06T18:30:00+09:00",
    pub = Date.parse(start) - 3_600_000;
  assert.equal(eventNamesMasked(start, pub - 1), true);
  assert.equal(eventNamesMasked(start, pub), false);
  const p = {
    attendeeId: "a",
    name: "陳思遠",
    initial: "陳",
    known: false,
    planFit: true,
    wanted: false,
  };
  assert.equal(eventPersonRow(p, start, pub - 1).name, "陳 ●●");
  assert.equal(
    eventPersonRow({ ...p, known: true }, start, pub - 1).name,
    "陳思遠",
  );
});
test("the same Tokyo day opens venue mode only for confirmed people, and the end closes it", () => {
  const source = journeyOverview("many", "app"),
    start = "2026-12-06T18:30:00+09:00",
    end = "2026-12-06T21:30:00+09:00";
  for (const status of [
    "registered",
    "attended",
    "pending_review",
    "waitlisted",
    "none",
  ] as const) {
    const d = {
      ...source,
      startsAt: start,
      endsAt: end,
      registration: { ...source.registration, status },
    };
    const vm = eventDetailVM(
      d,
      null,
      "ja",
      Date.parse("2026-12-06T00:01:00+09:00"),
    );
    assert.equal(
      vm.state,
      status === "registered" || status === "attended"
        ? "today"
        : status === "none"
          ? "open"
          : "going",
    );
    assert.equal(
      vm.mine?.venueMode ?? false,
      status === "registered" || status === "attended",
    );
    assert.equal(eventDetailVM(d, null, "ja", Date.parse(end)).state, "ended");
  }
});
test("absent backend facts produce no composition, seat number, met KPI or inferred encounters", () => {
  const d = journeyOverview("many", "app"),
    vm = eventDetailVM(
      { ...d, registration: { ...d.registration, status: "registered" } },
      null,
      "ja",
      Date.parse(d.startsAt) - 86_400_000,
    );
  assert.equal(vm.ppl?.mix, null);
  assert.equal(vm.ppl?.say, null);
  assert.equal(vm.mine?.report, false);
  assert.ok(vm.mine?.timeline?.items.every((x) => !("seat" in x)));
  const ended = eventDetailVM(
    { ...d, registration: { ...d.registration, status: "attended" } },
    null,
    "ja",
    Date.parse(d.endsAt ?? d.startsAt) + 1,
  );
  assert.deepEqual(ended.kpisM, []);
  assert.deepEqual(ended.ended?.met, []);
  assert.equal(ended.ended?.checkInNo, null);
});
test("contact details stay after the event even when the attendee already has a contact id", () => {
  const d = journeyOverview("many", "app"),
    p = eventPersonRow(d.attendees[0]!, d.startsAt, 0);
  const profile = {
    attendeeId: p.id,
    participantId: p.id,
    name: p.name,
    initial: p.initial,
    answers: [],
    together: { sharedRounds: [], recommended: false },
    exchange: "none" as const,
    canRequestExchange: false,
    contactId: "contact",
  };
  assert.equal(
    eventPersonDetail(p, profile, d, cp, 0).contact?.contactId,
    undefined,
  );
  assert.equal(
    eventPersonDetail(p, profile, d, cp, Date.parse(d.endsAt ?? d.startsAt) + 1)
      .contact?.contactId,
    "contact",
  );
});
test("route arrays retain the first existing parameter", () => {
  assert.equal(eventRouteParam(["event", "other"]), "event");
  assert.equal(eventRouteParam(undefined), "");
});

test("preparation uses server time, the actual agenda, and no fabricated seat data", () => {
  const source = journeyPrep(),
    start = "2026-12-06T18:30:00+09:00",
    now = Date.parse(start) - 27 * 3_600_000;
  const vm = eventPrepVM(
    {
      ...source,
      startsAt: start,
      now: new Date(now).toISOString(),
      agenda: [
        { at: "19:45", title: "Round 1" },
        { at: "20:25", title: "Round 2" },
      ],
      seatHint: null,
    },
    now,
    8,
    "ja",
    cp,
  );
  assert.deepEqual(vm.until, { big: 1, unit: "dh", rest: 3 });
  assert.equal(vm.publish, "12/6 17:30");
  assert.equal(vm.rounds[0]?.value, "19:45–20:25");
  assert.equal(vm.hint, null);
});

test("available organizer history and the existing attendee fallback are retained without inventing goal matches", () => {
  const source = journeyOverview("many", "app"),
    now = Date.parse(source.startsAt) - 86_400_000;
  const d = {
    ...source,
    organizer: { ...source.organizer, myAttendance: 2 },
    attendees: source.attendees.map((p) => ({ ...p, planFit: false })),
    registration: { ...source.registration, status: "registered" as const },
  };
  const vm = eventDetailVM(d, null, "ja", now);
  assert.equal(vm.host.mine, 2);
  assert.equal(vm.ppl?.picks.length, Math.min(3, d.attendees.length));
  assert.ok(vm.ppl?.picks.every((p) => p.tag?.k !== "goal"));
  assert.equal(
    eventDetailVM({ ...d, signedOut: true }, null, "ja", now).host.mine,
    null,
  );
  const rows = ["people", "topic", "budget", "travel"].map((kind) => ({
    kind: kind as "people" | "topic" | "budget" | "travel",
    key: kind,
    glyph: "",
    main: kind,
    basis: null,
  }));
  assert.deepEqual(
    eventDetailVM(
      {
        ...d,
        registration: { ...d.registration, status: "none" },
        hasPlan: true,
      },
      null,
      "ja",
      now,
      rows,
    ).rel.map((r) => r.main),
    ["people", "topic", "budget"],
  );
});

test("zero registrations without a known capacity keeps the actual deadline time", () => {
  const source = journeyOverview("many", "app");
  const data = {
    ...source,
    startsAt: "2099-12-06T18:30:00+09:00",
    endsAt: "2099-12-06T21:30:00+09:00",
    registrationClosesAt: "2099-12-06T18:30:00+09:00",
    capacity: null,
    attendeeCounts: { ...source.attendeeCounts, all: 0 },
    registration: { ...source.registration, status: "none" as const },
  };
  const vm = eventDetailVM(
    data,
    null,
    "ja",
    Date.parse("2099-12-05T12:00:00+09:00"),
  );
  const deadline = vm.kpisM?.find((k) => k.k === "deadline");
  assert.ok(deadline?.k === "deadline" && deadline.tail.includes("18:30"));
});
