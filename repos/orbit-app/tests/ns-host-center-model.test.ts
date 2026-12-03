import assert from "node:assert/strict";
import test from "node:test";
import response from "./fixtures/host/center-many.json";
import { hostCenterResponseSchema } from "../src/api/schema/host-events";
import { centerPath, centerViewData, mergeCenterRows, parseCenterFilter } from "../src/ns/pages/host-center/ns-host-center-model";

const data = hostCenterResponseSchema.parse(response);
const now = Date.parse("2026-10-07T10:00:00Z");

test("the route honors valid filter params and uses existing server-side search and pagination", () => {
  assert.equal(parseCenterFilter(["live", "ended"]), "live");
  assert.equal(parseCenterFilter("invalid"), "all");
  assert.equal(centerPath("live", " 東京 & Co ", 2), "/api/host/center?filter=live&q=%E6%9D%B1%E4%BA%AC%20%26%20Co&page=2");
});

test("filtered empty results remain a list while a first-time organizer gets the guide", () => {
  const empty = {
    ...data, events: [], todo: [], kpi: null,
    summary: { eventCount: 0, appliedThisMonth: 0, activeCount: 0 },
    filterCounts: { all: 0, upcoming: 0, live: 0, ended: 0, inactive: 0 },
  };
  assert.equal(centerViewData(empty, [], null, "", now).state, "empty");
  assert.equal(centerViewData(empty, [], null, "東京", now).state, "list");
  assert.equal(centerViewData(data, [], null, "", now).state, "list");
});

test("live data keeps console and check-in links and omits unavailable covers", () => {
  const vm = centerViewData(data, data.events, null, "", now);
  const row = vm.rows.find((row) => row.checkIn);
  assert.ok(row);
  assert.equal(row.cover, null);
  assert.equal(row.href, `/events/${encodeURIComponent(row.id)}/operations`);
  assert.equal(row.checkInHref, `${row.href}/check-in`);
  assert.equal(vm.org, null);
  assert.ok(vm.todo.every((todo) => !todo.href.startsWith("/app/")));
});

test("further pages append each event once and expose whether another page exists", () => {
  const rows = mergeCenterRows(data.events.slice(0, 2), data.events.slice(1));
  assert.deepEqual(rows.map((row) => row.eventId), data.events.map((row) => row.eventId));
  assert.equal(centerViewData({ ...data, page: 1, pageCount: 2 }, rows, null, "", now).more, true);
  assert.equal(centerViewData({ ...data, page: 2, pageCount: 2 }, rows, null, "", now).more, false);
});
