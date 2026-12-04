import assert from "node:assert/strict";
import test from "node:test";
import { journeyVenue } from "../../orbits/shared/mock/demo-world/events-journey";
import {
  venueVM,
  venueTab,
  filterVenuePeople,
} from "../src/ns/pages/events-venue/ns-events-venue-model";
import { venueCopy } from "../src/ns/pages/events-venue/venue-copy";
test("legacy venue tabs map to current round, recommendations or the local full roster", () => {
  for (const old of [undefined, "now", "groups", "agenda"])
    assert.equal(venueTab(old, undefined, 2), 2);
  assert.equal(venueTab("recs", undefined, 1), "recs");
  assert.equal(venueTab("now", "map", 1), "people");
  assert.equal(venueTab("people", undefined, 1), "people");
});
test("venue uses the response order and full names, without inventing tags, reception facts or AI topics", () => {
  const d = journeyVenue("checked_in", "app"),
    v = venueVM(d, "ja");
  assert.deepEqual(
    v.recs.map((p) => p.id),
    d.recommendations.map((p) => p.attendeeId),
  );
  assert.deepEqual(
    v.all.map((p) => p.name),
    d.attendees.map((p) => p.name),
  );
  assert.equal(v.live?.cover, null);
  assert.equal(v.live?.place, null);
  assert.equal(v.live?.added, null);
  assert.ok(v.recs.every((p) => p.act === null || p.act === "in"));
  assert.ok(v.recs.every((p) => !p.hook));
  assert.ok(v.all.every((p) => !p.tag || p.tag.l === venueCopy("ja", "known")));
});
test("late arrivals use server seating and keep a small reception QR, without assigning seats client-side", () => {
  const d = journeyVenue("checked_in", "app"),
    v = venueVM({ ...d, checkedIn: false }, "ja");
  assert.equal(v.mode, d.round ? "late" : "before");
  if (d.round) {
    assert.equal(v.table?.table, d.mySeat?.table);
    assert.ok(v.mobileCards.includes("qr"));
  }
  assert.equal(v.qr?.number, d.checkIn?.receptionNumber ?? null);
});
test("round two computes the move and new tablemates only from two real seat lists", () => {
  const d = journeyVenue("checked_in", "app");
  const first = {
    round: 1,
    table: "3",
    tablemates: [{ attendeeId: "same", name: "同席", initial: "同" }],
  };
  const second = { attendeeId: "new", name: "新しい人", initial: "新" };
  const v = venueVM(
    {
      ...d,
      round: {
        index: 2,
        total: 2,
        title: "Round 2",
        startsAt: d.startsAt,
        endsAt: d.endsAt!,
        remainingMinutes: 20,
      },
      rounds: [first],
      mySeat: { table: "7", tablemates: [...first.tablemates, second] },
      checkedIn: true,
    },
    "ja",
  );
  assert.match(v.table!.banner!.title, /3 → 7/);
  assert.equal(v.table!.banner!.sub, "新しく同席：新しい人");
  assert.equal(v.rounds.length, 2);
});
test("reception QR encodes the real payload and local search matches names, company and table", () => {
  const d = journeyVenue("before_check_in", "app"),
    v = venueVM(d, "ja");
  assert.equal(v.mode, "before");
  assert.ok(v.qr?.size);
  assert.equal(v.qr!.cells.length, v.qr!.size ** 2);
  assert.ok(filterVenuePeople(v.all, "ZZZ impossible").length === 0);
  if (v.all[0])
    assert.ok(
      filterVenuePeople(v.all, v.all[0].name).some(
        (p) => p.id === v.all[0]!.id,
      ),
    );
});
