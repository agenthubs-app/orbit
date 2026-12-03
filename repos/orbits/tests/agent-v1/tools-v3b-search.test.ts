/**
 * v3b (2) — search_records reads only what matches. Per kind the match is made in the query: the account's own events
 * (registrations matched on the event's words in the registration query, private events on title / venue, «我去过»
 * notes on their own note or an event matched here); the public catalog only when events are asked for by kind or the
 * user's message is about events — then as a count plus the first three matches. A store that cannot match in the
 * query falls back to listing, and the trace says so. The Postgres queries: words become strpos clauses; the catalog
 * total is an aggregate and no row is read when it is zero. Made-up records; zh / ja / en words.
 */
import assert from "node:assert/strict";
import test from "node:test";

import type { CanonicalEventRecord } from "../../features/events/core/contract";
import { searchRecords } from "../../features/agent-v1/tools/combined";
import { newToolTurn, type ToolTurn } from "../../features/agent-v1/tools/turn";
import type { MemoryRecord } from "../../features/agent-v1/domains/source";
import { captureTrace, graphKit, recordAccessOf } from "./graph-kit";
import { A, contact, memo, platformEvent, WORKSPACE } from "./read-kit";

const NOW = "2026-11-15T01:00:00.000Z";

function privateEvent(id: string, title: string, startsAt: string, venue: string): MemoryRecord {
  return { collection: "private_events", id, payload: { accountId: A, createdAt: NOW, id, startsAt, title, updatedAt: NOW, venue, version: 1 }, userId: A, workspaceId: WORKSPACE };
}

function attendance(id: string, eventRef: { kind: "platform" | "private"; id: string }, attendedOn: string, selfNote?: string): MemoryRecord {
  return { collection: "event_attendance_notes", id, payload: { accountId: A, attendedOn, createdAt: NOW, eventRef, id, updatedAt: NOW, version: 1, ...(selfNote ? { selfNote } : {}) }, searchText: selfNote ?? "", userId: A, workspaceId: WORKSPACE };
}

interface Calls {
  listEvents: number;
  searchEvents: { words: readonly string[]; limit: number }[];
  registered: unknown[];
  byIds: string[][];
}

function turnOf(message: string, options: { withSearch?: boolean } = {}): { turn: ToolTurn; calls: Calls; reads: string[] } {
  const events: CanonicalEventRecord[] = [
    platformEvent("event:p1", "青石物流 年度沙龙", "2026-11-20T09:00:00.000Z", "横浜"),
    platformEvent("event:p2", "Harbor design meetup", "2026-11-21T09:00:00.000Z", "Shibuya"),
    platformEvent("event:p3", "倉庫見学ツアー", "2026-11-22T01:00:00.000Z", "川崎"),
  ];
  const records: MemoryRecord[] = [
    contact(A, "contact:z01", "周岚", { organization: "青石物流" }),
    memo(A, "note:z11", "青石物流的样品价格要降一点。", "2026-11-06T02:00:00.000Z", ["contact:z01"]),
    privateEvent("private_event:v1", "青石物流 内部复盘", "2026-11-18T01:00:00.000Z", "大阪"),
    privateEvent("private_event:v2", "牙科复诊", "2026-11-19T01:00:00.000Z", "梅田"),
    attendance("attendance:n1", { id: "private_event:v1", kind: "private" }, "2026-11-10"),
    attendance("attendance:n2", { id: "event:p3", kind: "platform" }, "2026-11-01", "見学で青石物流の人に会った"),
    attendance("attendance:n3", { id: "event:p2", kind: "platform" }, "2026-10-20", "nice talks"),
  ];
  const base = recordAccessOf({ events, records });
  const calls: Calls = { byIds: [], listEvents: 0, registered: [], searchEvents: [] };
  const matches = (event: CanonicalEventRecord, words: readonly string[]) => words.every((word) => [event.title, event.venue, event.description].join(" ").toLocaleLowerCase().includes(word.toLocaleLowerCase()));
  const access = {
    ...base,
    attendance: { list: async () => { throw new Error("search_records must not list every attendance note"); } } as never,
    eventsByIds: async (ids: readonly string[]) => {
      calls.byIds.push([...ids]);
      return events.filter((event) => ids.includes(event.eventId));
    },
    listEvents: async () => {
      calls.listEvents += 1;
      return events;
    },
    privateEvents: { get: async () => null, list: async () => { throw new Error("search_records must not list every private event"); } } as never,
    // a store that matches in the query: only the registrations whose event holds the words
    registeredEventIds: async (_actor: string, filter?: { words?: readonly string[] }) => {
      calls.registered.push(filter);
      return ["event:p1", "event:p2"].filter((id) => matches(events.find((event) => event.eventId === id)!, filter?.words ?? []));
    },
    ...(options.withSearch === false ? {} : {
      searchEvents: async (input: { words: readonly string[]; limit: number }) => {
        calls.searchEvents.push({ limit: input.limit, words: input.words });
        const found = events.filter((event) => matches(event, input.words));
        return { events: found.slice(0, input.limit), total: found.length };
      },
    }),
  };
  const kit = graphKit((async () => { throw new Error("no model in these tests"); }) as typeof fetch, { now: NOW, records: access as never });
  const turn = newToolTurn(kit.deps, { actorId: A, locale: "zh", message, requestId: "agreq_v3b_search", sessionId: "session:a" }, "Asia/Tokyo");
  return { calls, reads: base.source.reads, turn };
}

test("zh: a question not about events — own records only; the catalog is neither listed nor searched", async () => {
  const { calls, turn } = turnOf("青石物流的价格谈到哪了？");
  const trace = captureTrace();
  try {
    const result = await searchRecords(turn, { text: "青石物流" });
    assert.equal(calls.listEvents, 0);
    assert.equal(calls.searchEvents.length, 0);
    assert.deepEqual(calls.registered, [{ words: ["青石物流"] }], "the registration query gets the words");
    const events = result.events as { total: number; catalog_upcoming?: number; catalog?: string };
    assert.equal(events.catalog_upcoming, undefined);
    assert.match(String(events.catalog), /not searched/u);
    const searched = trace.events.find((event) => event.type === "tools.search_records") as { catalog: string; read: Record<string, number> };
    assert.equal(searched.catalog, "skipped");
    assert.equal(searched.read.events, events.total);
  } finally {
    trace.restore();
  }
});

test("own events: only the matching registration, private event and «我去过» notes are read", async () => {
  const { calls, reads, turn } = turnOf("青石物流的情况");
  const result = await searchRecords(turn, { kinds: ["events"], text: "青石物流" });
  const first = (result.events as { first: { ref: string }[] }).first.map((item) => item.ref);
  assert.ok(first.includes("event:event:p1"), "the registered event that holds the words");
  assert.ok(first.includes("event:private_event:v1"), "the private event that holds the words");
  assert.ok(first.includes("event:attendance:n1"), "the note about a matched private event");
  assert.ok(first.includes("event:attendance:n2"), "the note whose own words match");
  assert.ok(!reads.includes("private_event:v2") && !reads.includes("attendance:n3"), "nothing that does not match is read");
  assert.ok(!calls.byIds.flat().includes("event:p2"), "the other registration's event is never read");
});

test("ja / en: the catalog is searched when the message is about events — a count plus the first three", async () => {
  const ja = turnOf("川崎のイベントある？");
  const result = await searchRecords(ja.turn, { text: "川崎" });
  assert.equal(ja.calls.listEvents, 0, "matched in the query, never listed");
  assert.deepEqual(ja.calls.searchEvents, [{ limit: 3, words: ["川崎"] }]);
  assert.equal((result.events as { catalog_upcoming: number }).catalog_upcoming, 1);
  const en = turnOf("Anything on design?");
  await searchRecords(en.turn, { kinds: ["events"], text: "design" });
  assert.equal(en.calls.searchEvents.length, 1, "kinds events asks for the catalog too");
});

test("a store that cannot match the catalog in the query falls back to listing it, and the trace says so", async () => {
  const { calls, turn } = turnOf("有什么活动", { withSearch: false });
  const trace = captureTrace();
  try {
    const result = await searchRecords(turn, { text: "Harbor" });
    assert.equal(calls.listEvents, 1);
    assert.equal((result.events as { catalog_upcoming: number }).catalog_upcoming, 1);
    assert.equal((trace.events.find((event) => event.type === "tools.search_records") as { catalog: string }).catalog, "listed");
  } finally {
    trace.restore();
  }
});

test("Postgres: the registration query matches every word in SQL; the catalog search counts first and reads nothing when the count is zero", async () => {
  const seen: { text: string; values: unknown[] }[] = [];
  const client = (rows: Record<string, unknown>[]) => ({ query: async (text: string, values: unknown[] = []) => { seen.push({ text, values }); return { rowCount: rows.length, rows }; } });
  const { createPostgresCanonicalRegistrationMethods } = await import("../../features/events/event-operations/storage/canonical-registration-repository");
  await createPostgresCanonicalRegistrationMethods({ client: client([]), workspaceId: "workspace:test" } as never).listPublishedCanonicalRegistrationStatusesForUser!(A, { words: ["price", "降价"] });
  assert.equal((seen[0].text.match(/strpos\(lower\(concat_ws\(' ', published_event\.title, published_event\.venue, published_event\.description\)\), lower\(\$\d+\)\) > 0/gu) ?? []).length, 2);
  assert.deepEqual(seen[0].values.slice(2), ["price", "降价"]);
  seen.length = 0;
  const { createPostgresEventCoreRepository } = await import("../../features/events/core/storage/postgres-repository");
  const empty = await createPostgresEventCoreRepository({ client: client([{ total: 0 }]) as never, workspaceId: "workspace:test" }).searchVisibleEvents!({ actorId: A, excludeIds: [], limit: 3, startsFrom: NOW, words: ["降价"] });
  assert.deepEqual(empty, { events: [], total: 0 });
  assert.equal(seen.length, 1, "only the count ran");
  assert.match(seen[0].text, /^select count\(\*\)::int as total from event_ops_events/u);
  assert.match(seen[0].text, /lifecycle_state_v2 = 'published' or organizer_actor_id = \$2/u);
  assert.match(seen[0].text, /strpos\(lower\(concat_ws\(' ', title, venue, description\)\), lower\(\$5\)\) > 0/u);
});
