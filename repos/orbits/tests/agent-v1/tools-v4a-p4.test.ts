/**
 * v4a P4 — reads that bring what the question needs:
 *   1. find_people, one person found: their newest 2 notes and open to-dos come with it (candidates: still evidence only);
 *   2. list_todos with a window that holds today: today's schedule and the open to-dos due in the next 3 days;
 *   3. list_card_scans: how many contacts were saved from a scan and not reviewed, beside the waiting scans;
 *   4. list_contacts: interactions in the last 90 days against the 90 before, and sorts by that change;
 *   5. list_notes whole_history: page after page in time order as far as one result holds, "read N of M", read on.
 * Made-up records.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { listCardScans } from "../../features/agent-v1/tools/account";
import { findPeople, listContacts } from "../../features/agent-v1/tools/contacts";
import { shapeResult } from "../../features/agent-v1/tools/loop";
import { listNotes, listTodos } from "../../features/agent-v1/tools/records";
import { newToolTurn, type ToolTurn } from "../../features/agent-v1/tools/turn";
import { graphKit, recordAccessOf } from "./graph-kit";
import { A, contact, memo, pagedWorld, schedule, smallWorld, todo } from "./read-kit";

const NOW = "2026-11-15T01:00:00.000Z";

function turnOf(world = smallWorld()): ToolTurn {
  const kit = graphKit((async () => { throw new Error("no model in these tests"); }) as typeof fetch, { now: NOW, records: recordAccessOf(world) });
  return newToolTurn(kit.deps, { actorId: A, locale: "zh", message: "测试", requestId: "agreq_p4", sessionId: "session:a" }, "Asia/Tokyo");
}

const met = (id: string, contactId: string, day: string) => memo(A, id, `和对方见了面（${day}）`, `${day}T03:00:00.000Z`, [contactId], { interaction: { actualContactIds: [contactId], channel: "meeting", direction: "mutual", occurredOn: day, precision: "day" } });

/* ── 1. one person found ─────────────────────────────────────────────── */

test("find_people, one person: the newest 2 notes and the open to-dos come with the summary, and can be cited", async () => {
  const world = smallWorld();
  world.records.push(memo(A, "note:m40", "小林说下周来东京。", "2026-11-14T01:00:00.000Z", ["contact:c17"]));
  const turn = turnOf(world);
  const found = await findPeople(turn, { said: "小林健" });
  assert.equal(found.result, "found");
  const related = found.related as { newest_notes: { ref: string; body: string }[]; open_todo_items: { ref: string }[]; notes: number; note: string };
  assert.deepEqual(related.newest_notes.map((item) => item.ref), ["memo:note:m40", "memo:note:m31"], "newest first, two");
  assert.deepEqual(related.open_todo_items.map((item) => item.ref), ["todo:task:t42"]);
  assert.equal(related.notes, 3);
  assert.match(related.note, /1 older note\(s\).*about_person/u);
  assert.ok(turn.views.has("memo:note:m40") && turn.views.has("todo:task:t42"), "citable as cards");
  assert.ok(!JSON.stringify(found).includes("小林诚"), "another account's records never");
});

test("find_people, several candidates: no notes or to-do lists, only the evidence that tells them apart", async () => {
  const world = smallWorld();
  world.records.push(contact(A, "contact:c18", "小林美咲", { organization: "山手出版" }));
  const result = await findPeople(turnOf(world), { said: "小林" });
  assert.equal(result.result, "candidates");
  assert.ok(!JSON.stringify(result).includes("newest_notes"));
});

/* ── 2. a to-do window that holds today ──────────────────────────────── */

function todayWorld() {
  const world = smallWorld();
  world.records.push(
    schedule(A, "personal:lunch", "和田中午饭", "2026-11-15T03:00:00.000Z"),
    schedule(A, "personal:later", "下周的会", "2026-11-20T03:00:00.000Z"),
    todo(A, "task:today", "交差旅费", { dueAt: "2026-11-15T09:00:00.000Z" }),
    todo(A, "task:soon", "准备季度复盘", { plannedDate: "2026-11-17" }),
    todo(A, "task:far", "年底总结", { plannedDate: "2026-12-20" }),
  );
  return world;
}

test("list_todos for today: today's schedule and the to-dos of the next 3 days the window left out", async () => {
  const turn = turnOf(todayWorld());
  const result = await listTodos(turn, { due_from: "2026-11-15", due_to: "2026-11-15" });
  assert.deepEqual(result.items.map((item) => item.title), ["交差旅费"]);
  assert.deepEqual((result.today_schedule as { title: string }[]).map((item) => item.title), ["和田中午饭"]);
  assert.deepEqual((result.due_within_3_days as { title: string }[]).map((item) => item.title).sort(), ["准备季度复盘", "给小林发修订报价"].sort());
  assert.ok(turn.views.has("schedule:personal:lunch"), "today's items can be cited");
});

test("list_todos: a window without today, a person's to-dos, or a count adds nothing", async () => {
  for (const args of [{ due_from: "2026-11-20", due_to: "2026-11-30" }, { contact: "contact:contact:c17", due_from: "2026-11-15", due_to: "2026-11-15" }, { count_only: true, due_from: "2026-11-15", due_to: "2026-11-15" }, {}]) {
    const result = await listTodos(turnOf(todayWorld()), args);
    assert.equal(result.today_schedule, undefined, JSON.stringify(args));
  }
});

test("list_todos: a week that holds today lists the week's to-dos; nothing due soon is repeated", async () => {
  const result = await listTodos(turnOf(todayWorld()), { due_from: "2026-11-15", due_to: "2026-11-21" });
  assert.equal(result.due_within_3_days, undefined, "the window already covers the next 3 days");
  assert.deepEqual((result.today_schedule as { title: string }[]).map((item) => item.title), ["和田中午饭"]);
});

/* ── 3. card scans ───────────────────────────────────────────────────── */

test("list_card_scans: contacts saved from a scan and not reviewed are counted beside the waiting scans", async () => {
  const world = smallWorld();
  world.records.push(
    contact(A, "contact:k1", "佐藤", { source: { type: "business_card_ocr" }, stage: "captured" }),
    contact(A, "contact:k2", "鈴木", { source: { type: "business_card_ocr" }, stage: "captured" }),
    contact(A, "contact:k3", "高橋", { source: { type: "business_card_ocr" }, stage: "active" }),
  );
  const turn = turnOf(world);
  turn.deps = { ...turn.deps, account: { account: async () => ({}), cardScans: async () => ({ batches: [{ cards: 3, cards_read: [], created: NOW, status: "ready_for_review", waiting_for_review: 3 }], waiting: 3 }), inbox: async () => null, plans: async () => [], profile: async () => null } as never };
  const scans = await listCardScans(turn);
  assert.equal(scans.saved_not_reviewed, 2);
  assert.equal(scans.waiting, 3);
  assert.match(String(scans.note), /give both numbers, apart/u);
  assert.ok(turn.totals.some((item) => item.tool === "list_card_scans.saved_not_reviewed" && item.total === 2));
});

/* ── 4. interaction change ───────────────────────────────────────────── */

test("list_contacts: interactions lately against before, and the sorts by that change", async () => {
  const world = smallWorld();
  world.records.push(
    met("note:i1", "contact:c17", "2026-06-01"), met("note:i2", "contact:c17", "2026-07-01"), met("note:i3", "contact:c17", "2026-08-01"),
    met("note:i4", "contact:c30", "2026-11-01"), met("note:i5", "contact:c30", "2026-10-20"),
  );
  const turn = turnOf(world);
  const dropped = await listContacts(turn, { sort: "interactions_dropped" });
  assert.deepEqual(dropped.items.map((item) => item.name), ["小林健", "田中浩"]);
  assert.equal(dropped.items[0].interactions_last_90_days, 0);
  assert.equal(dropped.items[0].interactions_90_to_180_days_ago, 3);
  const grew = await listContacts(turnOf(world), { sort: "interactions_grew" });
  assert.deepEqual(grew.items.map((item) => item.name), ["田中浩", "小林健"]);
  const most = await listContacts(turnOf(world), { sort: "interactions_most" });
  assert.deepEqual(most.items.map((item) => item.name), ["小林健", "田中浩"]);
  const quiet = await listContacts(turnOf(), {});
  assert.equal(quiet.items[0].interactions_last_90_days, undefined, "no interactions: the fields stay out");
});

/* ── 5. whole history ─────────────────────────────────────────────────── */

test("list_notes whole_history: in time order as far as one result holds, read N of M, then reads on with no gap", async () => {
  const turn = turnOf(pagedWorld(100));
  const first = await listNotes(turn, { contact: "contact:contact:c17", whole_history: true });
  const read = first.items.length;
  assert.ok(read > 15, `more than one page (${read})`);
  assert.equal(first.total, 100);
  assert.equal(first.complete, false);
  assert.equal(first.read_so_far, read);
  assert.match(String(first.note), new RegExp(`Read ${read} of 100 in time order`, "u"));
  assert.equal(first.items[0].body, "第 0 篇", "oldest first");
  assert.ok(shapeResult("list_notes", {}, first).text.length <= 12_000, "fits one result uncut");
  const seen = new Set(first.items.map((item) => item.ref));
  let cursor = first.next_cursor;
  for (let guard = 0; cursor && guard < 10; guard += 1) {
    const next = await listNotes(turn, { contact: "contact:contact:c17", cursor, whole_history: true });
    for (const item of next.items) {
      assert.ok(!seen.has(item.ref), "no note twice");
      seen.add(item.ref);
    }
    cursor = next.next_cursor;
  }
  assert.equal(seen.size, 100, "every note read in the end");
});

test("list_notes whole_history on a short history: one call, complete", async () => {
  const result = await listNotes(turnOf(), { contact: "contact:contact:c17", whole_history: true });
  assert.equal(result.complete, true);
  assert.deepEqual(result.items.map((item) => item.ref), ["memo:note:m32", "memo:note:m31"]);
  assert.equal(result.next_cursor, null);
});
