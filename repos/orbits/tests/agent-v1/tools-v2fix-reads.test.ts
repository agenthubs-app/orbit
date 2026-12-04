/**
 * v2 fix — reads no wider than needed:
 * - find_people: a single found person's `related` summary counts by aggregates; v4a (P4) it also reads that person's
 *   newest 2 notes and open to-dos — narrow reads of that person's records only;
 *   candidates (two or more) get one narrow read of the newest note title and the soonest open to-do each;
 * - search_events / list_my_events with in_ids read only those events;
 * - agenda reads only the window asked for (the `from` day alone when `to` is not given);
 * - the Postgres source: `count` with `newest` returns no record id; `heads` returns the id and the named fields only;
 *   the registration query takes a window.
 * People and places are made up (zh / ja).
 */
import assert from "node:assert/strict";
import test from "node:test";

import { createMemoryRecordSource, createPostgresRecordSource } from "../../features/agent-v1/domains/source";
import { createMemoryContactQuery } from "../../features/agent-v1/tools/contact-query";
import { agenda } from "../../features/agent-v1/tools/combined";
import { findPeople } from "../../features/agent-v1/tools/contacts";
import { listMyEvents, searchEvents } from "../../features/agent-v1/tools/events";
import { newToolTurn, type ToolTurn } from "../../features/agent-v1/tools/turn";
import type { RegisteredEventFilter } from "../../features/agent-v1/graph/deps";
import { graphKit, recordAccessOf } from "./graph-kit";
import { A, contact, memo, platformEvent, schedule, smallWorld, todo } from "./read-kit";

const NOW = "2026-11-15T01:00:00.000Z";

function world() {
  const base = smallWorld();
  base.records.push(
    contact(A, "contact:y01", "王静", { organization: "青石资本" }),
    contact(A, "contact:y02", "汪静", { organization: "白鹭设计" }),
    memo(A, "note:y11", "王静说青石三期在募资。", "2026-11-09T03:00:00.000Z", ["contact:y01"], { title: "三期募资" }),
    memo(A, "note:y12", "王静早些时候的笔记。", "2026-10-01T03:00:00.000Z", ["contact:y01"], { title: "旧笔记" }),
    memo(A, "note:y21", "汪静改了 logo 稿。", "2026-11-08T03:00:00.000Z", ["contact:y02"], { title: "logo 稿" }),
    memo(A, "note:y31", "周会上提到小林健要换部门。", "2026-11-13T03:00:00.000Z", [], { title: "周会记录" }),
    todo(A, "task:y41", "把募资材料发给王静", { plannedDate: "2026-11-20", relatedContactId: "contact:y01" }),
    todo(A, "task:y42", "约王静喝咖啡", { plannedDate: "2026-11-25", relatedContactIds: ["contact:y01"] }),
    schedule(A, "personal:y51", "和田中吃饭", "2026-11-17T10:00:00.000Z"),
    schedule(A, "personal:y52", "下周的牙医", "2026-11-24T02:00:00.000Z"),
    todo(A, "task:y61", "今天交周报", { dueAt: "2026-11-15T09:00:00.000Z" }),
    todo(A, "task:y62", "下周交合同", { dueAt: "2026-11-23T09:00:00.000Z" }),
  );
  base.events.push(platformEvent("event:e201", "冬季路演", "2026-11-15T06:00:00.000Z", "渋谷"), platformEvent("event:e202", "年末交流会", "2026-12-10T10:00:00.000Z", "梅田"));
  return base;
}

interface Calls {
  listEvents: number;
  eventsByIds: (readonly string[])[];
  registered: (RegisteredEventFilter | undefined)[];
  privateList: number;
  privateGet: string[];
  attendanceList: number;
}

function turnOf(message = "测试") {
  const base = world();
  const records = recordAccessOf(base);
  const calls: Calls = { attendanceList: 0, eventsByIds: [], listEvents: 0, privateGet: [], privateList: 0, registered: [] };
  const registeredAll = ["event:e103", "event:e201", "event:e202"];
  const access = {
    ...records,
    attendance: { list: async () => { calls.attendanceList += 1; return []; } } as never,
    // the contact store (SQL aggregates in the product) over its own copy, so `reads` holds only the functions' own reads
    contactQuery: createMemoryContactQuery(createMemoryRecordSource(base.records)),
    eventsByIds: async (ids: readonly string[]) => { calls.eventsByIds.push(ids); return base.events.filter((event) => ids.includes(event.eventId)); },
    listEvents: async () => { calls.listEvents += 1; return base.events; },
    privateEvents: {
      get: async (_actorId: string, id: string) => { calls.privateGet.push(id); return id === "private_event:p1" ? { allDay: false, id, startsAt: "2026-11-15T05:00:00.000Z", title: "私人聚餐", updatedAt: NOW, version: 1 } : null; },
      list: async () => { calls.privateList += 1; return [{ allDay: false, id: "private_event:p1", startsAt: "2026-11-15T05:00:00.000Z", title: "私人聚餐", updatedAt: NOW, version: 1 }]; },
    } as never,
    // the product's query keeps only the window's or the named events; this stub does the same
    registeredEventIds: async (_actorId: string, filter?: RegisteredEventFilter) => {
      calls.registered.push(filter);
      if (filter?.ids) return registeredAll.filter((id) => filter.ids!.includes(id));
      const starts = (id: string) => base.events.find((event) => event.eventId === id)?.startsAt ?? "";
      return registeredAll.filter((id) => (!filter?.from || starts(id) >= filter.from) && (!filter?.to || starts(id) < filter.to));
    },
  };
  const kit = graphKit((async () => { throw new Error("no model in these tests"); }) as typeof fetch, { now: NOW, records: access });
  const turn: ToolTurn = newToolTurn(kit.deps, { actorId: A, locale: "zh", message, requestId: "agreq_v2fix", sessionId: "session:a" }, "Asia/Tokyo");
  return { calls, reads: records.source.reads, turn };
}

const notesRead = (reads: readonly string[]) => [...new Set(reads.filter((id) => id.startsWith("note:")))].sort();

test("find_people, one person found: counts by aggregates, plus (v4a) only that person's newest 2 notes and open to-dos", async () => {
  const { reads, turn } = turnOf("小林今天又来电话了");
  const found = await findPeople(turn, { said: "小林" });
  assert.equal(found.result, "found");
  assert.deepEqual(notesRead(reads), ["note:m31", "note:m32", "note:y31"], "at most 2 linked and 2 naming notes, all about 小林健");
  assert.deepEqual(((found.related as Record<string, unknown>).newest_notes as { ref: string }[]).map((item) => item.ref), ["memo:note:y31", "memo:note:m31"]);
  assert.deepEqual(((found.related as Record<string, unknown>).open_todo_items as { ref: string }[]).map((item) => item.ref), ["todo:task:t42"]);
  const related = found.related as Record<string, unknown>;
  // m31 and m32 are linked; y31 names 小林健 without being linked
  assert.equal(related.notes, 3);
  assert.match(String(related.newest_note_written), /^2026-11-13/u);
  assert.equal(related.open_todos, 1);
  assert.deepEqual(related.next_todo, { ref: "todo:task:t42", title: "给小林发修订报价" });
  assert.equal((found.person as Record<string, unknown>).evidence, undefined, "a single person carries no candidate evidence");
  assert.ok(turn.totals.some((item) => item.tool === "related.notes" && item.total === 3));
});

test("find_people, one person found: the open to-do count is exact over both link fields, the soonest is named", async () => {
  const { reads, turn } = turnOf();
  const found = await findPeople(turn, { context: "青石资本", said: "王静" });
  assert.equal(found.result, "found");
  const related = found.related as Record<string, unknown>;
  assert.equal(related.open_todos, 2);
  assert.deepEqual(related.next_todo, { ref: "todo:task:y41", title: "把募资材料发给王静" });
  assert.equal(related.notes, 2);
  assert.ok(notesRead(reads).length <= 4, "narrow reads only");
});

test("find_people, two or more candidates: one narrow read of the newest note and the soonest open to-do per candidate", async () => {
  const { reads, turn } = turnOf();
  const result = await findPeople(turn, { said: "Wang Jing" });
  assert.equal(result.result, "candidates");
  const candidates = result.candidates as { name: string; evidence: Record<string, unknown> }[];
  const wang = candidates.find((item) => item.name === "王静")!;
  assert.match(String(wang.evidence.newest_note), /2026-11-09.*三期募资/u);
  assert.equal(wang.evidence.open_todo, "把募资材料发给王静");
  assert.equal(wang.evidence.notes, 2);
  // only the newest note of each candidate (y11, y21) — not the older y12
  assert.deepEqual(notesRead(reads), ["note:y11", "note:y21"]);
});

test("search_events with in_ids reads only those events, never the catalog", async () => {
  const { calls, turn } = turnOf();
  const one = await searchEvents(turn, { in_ids: ["event:event:e202"] });
  assert.deepEqual(one.items.map((item) => item.title), ["年末交流会"]);
  assert.equal(calls.listEvents, 0);
  assert.ok(calls.eventsByIds.every((ids) => ids.every((id) => id.includes("e202"))));
  await searchEvents(turn, { text: "路演" });
  assert.equal(calls.listEvents, 1, "without in_ids the catalog is searched as before");
});

test("list_my_events with in_ids reads only those: the registrations of those ids, private events by id, no attendance list", async () => {
  const { calls, turn } = turnOf();
  const mine = await listMyEvents(turn, { in_ids: ["event:event:e103"] });
  assert.deepEqual(mine.items.map((item) => item.title), ["SaaS 定价研讨会"]);
  assert.ok(calls.registered[0]?.ids?.includes("event:e103"));
  assert.deepEqual(calls.eventsByIds, [["event:e103"]]);
  assert.equal(calls.privateList, 0);
  assert.equal(calls.attendanceList, 0);
  const own = await listMyEvents(turn, { in_ids: ["event:private_event:p1"] });
  assert.deepEqual(own.items.map((item) => item.title), ["私人聚餐"]);
  assert.deepEqual(calls.privateGet, ["private_event:p1"]);
  assert.equal(calls.privateList, 0);
  assert.equal(calls.registered.length, 2, "the registration lookup is by ids only (none here is a platform id)");
});

test("agenda reads only the window asked for: 'today' is today, not a week", async () => {
  const { calls, reads, turn } = turnOf();
  const today = await agenda(turn, { from: "2026-11-15" });
  const titles = (today.days as { items: { title: string }[] }[]).flatMap((day) => day.items.map((item) => item.title));
  assert.ok(titles.includes("冬季路演") && titles.includes("今天交周报"), titles.join(", "));
  assert.ok(!titles.includes("和田中吃饭") && !titles.includes("下周交合同"));
  // the registrations are asked for the day's window only; the events read are the day's
  assert.deepEqual(calls.registered[0], { from: "2026-11-14T15:00:00.000Z", to: "2026-11-15T15:00:00.000Z" });
  assert.deepEqual(calls.eventsByIds, [["event:e201"]]);
  for (const id of ["personal:y51", "personal:y52", "task:y62", "task:y42"]) assert.ok(!reads.includes(id), `${id} is outside the day and not read`);
  const none = await agenda(turnOf().turn, {});
  assert.match(JSON.stringify(none.window), /2026-11-15.*2026-11-15/u, "no from / to: today alone");
  const week = await agenda(turnOf().turn, { from: "2026-11-15", to: "2026-11-21" });
  assert.ok((week.days as unknown[]).length > 1, "a window asked for is read whole");
});

/* ── the Postgres source and the registration query (SQL shape; no database) ── */

function capture(rows: Record<string, unknown>[] = []) {
  const seen: { text: string; values: unknown[] }[] = [];
  const client = { query: async (text: string, values: unknown[] = []) => { seen.push({ text, values }); return { rowCount: rows.length, rows }; } };
  return { client, seen };
}

const SCOPE = { accountId: A, workspaceId: "workspace:test" };
const NOTE_SPEC = { collection: "notes", contains: [{ path: ["note", "contactIds"], value: "contact:c17" }], order: { direction: "desc" as const, paths: [["note", "createdAt"]] } };

test("Postgres count with newest: an aggregate — no record id, no payload; heads: the id and the named fields, no payload", async () => {
  const counted = capture([{ newest: "2026-11-12T09:30:00.000Z", total: 2, withheld: 0 }]);
  const result = await createPostgresRecordSource(counted.client as never).count(SCOPE, NOTE_SPEC, { newest: [["note", "createdAt"]] });
  assert.deepEqual(result, { newest: "2026-11-12T09:30:00.000Z", total: 2, withheld: 0 });
  assert.match(counted.seen[0].text, /max\(coalesce\(\(payload #>> '\{note,createdAt\}'\), null\)\) filter/u);
  assert.doesNotMatch(counted.seen[0].text.split("from")[0], /record_id,|payload,|select record_id/u);
  const heads = capture([{ collection_name: "notes", field_title: "报价初稿", field_written: "2026-11-12T09:30:00.000Z", record_id: "note:m31", sort_key: "2026-11-12", user_id: A }]);
  const rows = await createPostgresRecordSource(heads.client as never).heads(SCOPE, NOTE_SPEC, { title: ["note", "title"], written: ["note", "createdAt"] }, 1);
  assert.deepEqual(rows, [{ collection: "notes", fields: { title: "报价初稿", written: "2026-11-12T09:30:00.000Z" }, id: "note:m31", userId: A }]);
  const select = heads.seen[0].text.split("from orbit_records")[0];
  assert.match(select, /select record_id, collection_name, user_id/u, "the id comes back: the read is traced");
  assert.doesNotMatch(select, /\bpayload\b(?! #>>)/u, "no whole payload");
  await assert.rejects(createPostgresRecordSource(heads.client as never).heads(SCOPE, NOTE_SPEC, { "title; drop": ["note", "title"] }, 1));
});

test("Postgres spec: lacks and anyText", async () => {
  const counted = capture([{ total: 1, withheld: 0 }]);
  await createPostgresRecordSource(counted.client as never).count(SCOPE, { anyText: ["小林健", "Ken"], collection: "notes", lacks: [{ path: ["note", "contactIds"], value: "contact:c17" }], order: NOTE_SPEC.order });
  const { text, values } = counted.seen[0];
  assert.match(text, /not \(coalesce\(payload #> '\{note,contactIds\}', '\[\]'::jsonb\) \? \$\d+\)/u);
  assert.match(text, /strpos\(lower\(coalesce\(search_text, ''\)\), \$\d+\) > 0 or .* or strpos\(lower\(coalesce\(search_text, ''\)\), \$\d+\) > 0/u);
  assert.ok(values.includes("小林健") && values.includes("ken") && values.includes("contact:c17"));
});

test("the registration query takes a window (and is unchanged without one)", async () => {
  const { createPostgresCanonicalRegistrationMethods } = await import("../../features/events/event-operations/storage/canonical-registration-repository");
  const plain = capture();
  await createPostgresCanonicalRegistrationMethods({ client: plain.client, workspaceId: "workspace:test" } as never).listPublishedCanonicalRegistrationStatusesForUser!(A);
  assert.doesNotMatch(plain.seen[0].text, /starts_at >=/u);
  assert.equal(plain.seen[0].values.length, 2);
  const windowed = capture();
  await createPostgresCanonicalRegistrationMethods({ client: windowed.client, workspaceId: "workspace:test" } as never).listPublishedCanonicalRegistrationStatusesForUser!(A, { from: "2026-11-14T15:00:00.000Z", to: "2026-11-15T15:00:00.000Z" });
  assert.match(windowed.seen[0].text, /published_event\.starts_at >= \$3::timestamptz\s+and published_event\.starts_at < \$4::timestamptz/u);
  assert.deepEqual(windowed.seen[0].values.slice(2), ["2026-11-14T15:00:00.000Z", "2026-11-15T15:00:00.000Z"]);
});
