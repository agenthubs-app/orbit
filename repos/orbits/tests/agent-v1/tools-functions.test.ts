/**
 * Tool-use engine r0: the read and write functions over a memory world of two accounts (scope, exact totals, paging,
 * in_ids, group_by, privacy, recurrences, find_people, proposals validated against the account).
 */
import assert from "node:assert/strict";
import test from "node:test";

import { findPeople, getContact, listContacts } from "../../features/agent-v1/tools/contacts";
import { freeTime, listInteractions, listNotes, listSchedule, listTodos } from "../../features/agent-v1/tools/records";
import { listMyEvents, searchEvents } from "../../features/agent-v1/tools/events";
import { newToolTurn, ToolArgumentError, type ToolTurn } from "../../features/agent-v1/tools/turn";
import { proposeNote, proposeSchedule, proposeTodo } from "../../features/agent-v1/tools/writes";
import { graphKit, recordAccessOf } from "./graph-kit";
import { A, contact, memo, pagedWorld, smallWorld, todo } from "./read-kit";

function turnOf(world = smallWorld(), now = "2026-11-15T01:00:00.000Z"): ToolTurn {
  const kit = graphKit((async () => { throw new Error("no model in these tests"); }) as typeof fetch, { now, records: recordAccessOf(world) });
  const turn = newToolTurn(kit.deps, { actorId: A, locale: "zh", message: "测试", requestId: "agreq_t", sessionId: "session:a" }, "Asia/Tokyo");
  return turn;
}

function richWorld() {
  const world = smallWorld();
  world.records.push(
    contact(A, "contact:c40", "佐藤健一", { createdAt: "2026-11-03T00:00:00.000Z", organization: "北辰软件", role: "工程师", source: { type: "business_card_ocr" }, stage: "captured" }),
    contact(A, "contact:c41", "Emily Chen", { createdAt: "2026-10-01T00:00:00.000Z", organization: "Brightwave" }),
    memo(A, "note:m50", "和小林见面吃饭。", "2026-11-08T03:00:00.000Z", ["contact:c17"], { interaction: { actualContactIds: ["contact:c17"], channel: "meeting", direction: "mutual", occurredOn: "2026-11-08", precision: "day" } }),
    memo(A, "note:m51", "田中来电。", "2026-08-01T03:00:00.000Z", ["contact:c30"], { interaction: { actualContactIds: ["contact:c30"], channel: "phone", direction: "incoming", occurredOn: "2026-08-01", precision: "day" } }),
    todo(A, "task:t43", "约 Emily 喝咖啡", { dueAt: "2026-11-10T09:00:00.000Z", relatedContactId: "contact:c41" }),
  );
  world.records.push({ collection: "relationship_strengths", id: `relationship-strength:${A}:contact:c17`, payload: { contactId: "contact:c17", dormant: false, tier: "core" }, userId: A, workspaceId: "workspace:test" });
  return world;
}

test("list_contacts: the account's contacts only, exact total, contact methods never returned", async () => {
  const turn = turnOf(richWorld());
  const result = await listContacts(turn, {});
  assert.equal(result.total, 4);
  assert.equal(result.complete, true);
  const text = JSON.stringify(result);
  assert.ok(!text.includes("小林诚"), "another account's contact is never listed");
  assert.ok(!text.includes("@example.test") && !text.includes("+81"), "no contact method value");
  assert.ok(result.items.every((item) => item.has_email === true && item.has_phone === true));
  assert.ok(result.items.every((item) => String(item.ref).startsWith("contact:")));
});

test("list_contacts: filters, count_only, group_by, in_ids, tiers and interactions", async () => {
  const turn = turnOf(richWorld());
  const byCompany = await listContacts(turn, { company: "北辰", count_only: true });
  assert.equal(byCompany.total, 2);
  assert.deepEqual(byCompany.items, []);
  const grouped = await listContacts(turn, { count_only: true, group_by: "company" });
  assert.deepEqual((grouped.groups as { key: string; count: number }[])[0], { count: 2, key: "北辰软件" });
  const scans = await listContacts(turn, { source: ["business_card_ocr"], stage: ["captured"] });
  assert.deepEqual(scans.items.map((item) => item.name), ["佐藤健一"]);
  const never = await listContacts(turn, { never_interacted: true, count_only: true });
  assert.equal(never.total, 2);
  const quiet = await listContacts(turn, { no_interaction_since: "2026-08-15" });
  assert.deepEqual(quiet.items.map((item) => item.name).sort(), ["Emily Chen", "佐藤健一", "田中浩"].sort());
  const core = await listContacts(turn, { tier: ["core"] });
  assert.deepEqual(core.items.map((item) => item.name), ["小林健"]);
  const todos = await listContacts(turn, { has_open_todos: true });
  assert.deepEqual(todos.items.map((item) => item.name).sort(), ["Emily Chen", "小林健"].sort());
  const inside = await listContacts(turn, { in_ids: ["contact:contact:c17", "contact:contact:c40", "contact:contact:cb1"] });
  assert.deepEqual(inside.items.map((item) => item.ref).sort(), ["contact:contact:c17", "contact:contact:c40"]);
  const added = await listContacts(turn, { added_from: "2026-11-01", added_to: "2026-11-30", count_only: true });
  assert.equal(added.total, 1);
});

test("list_notes: exact total and paging to the end with next_cursor", async () => {
  const turn = turnOf(pagedWorld(25));
  const first = await listNotes(turn, { contact: "contact:contact:c17", limit: 10 });
  assert.equal(first.total, 25);
  assert.equal(first.items.length, 10);
  assert.equal(first.complete, false);
  const second = await listNotes(turn, { contact: "contact:contact:c17", cursor: first.next_cursor, limit: 10 });
  const third = await listNotes(turn, { contact: "contact:contact:c17", cursor: second.next_cursor, limit: 10 });
  assert.equal(third.items.length, 5);
  assert.equal(third.complete, true);
  const refs = new Set([...first.items, ...second.items, ...third.items].map((item) => item.ref));
  assert.equal(refs.size, 25, "no record twice, none skipped");
  assert.throws(() => JSON.parse("{"));
  await assert.rejects(listNotes(turn, { cursor: "not-a-cursor" }), ToolArgumentError);
});

test("list_interactions and list_todos: dates in the user's zone, overdue, people by name", async () => {
  const turn = turnOf(richWorld());
  const since = await listInteractions(turn, { from: "2026-11-01" });
  assert.deepEqual(since.items.map((item) => item.ref), ["memo:note:m50"]);
  const all = await listInteractions(turn, { count_only: true });
  assert.equal(all.total, 2);
  const overdue = await listTodos(turn, { overdue: true });
  assert.deepEqual(overdue.items.map((item) => item.title), ["约 Emily 喝咖啡"]);
  assert.equal((overdue.items[0].people as { name: string }[])[0].name, "Emily Chen");
  const open = await listTodos(turn, {});
  assert.equal(open.total, 2);
});

test("list_schedule expands a weekly series into each occurrence; free_time leaves the busy hour out", async () => {
  const turn = turnOf();
  const weeks = await listSchedule(turn, { from: "2026-11-16", to: "2026-11-30" });
  assert.equal(weeks.total, 3);
  assert.ok(weeks.items.every((item) => item.title === "团队周会"));
  const free = await freeTime(turn, { from: "2026-11-16", to: "2026-11-16" });
  const monday = (free.days as { free: { from: string; to: string }[] }[])[0];
  assert.deepEqual(monday.free, [{ from: "09:00", to: "10:00" }, { from: "11:00", to: "18:00" }]);
});

test("events: the catalog shows published events only; my events are the account's own", async () => {
  const turn = turnOf();
  const found = await searchEvents(turn, {});
  assert.deepEqual(found.items.map((item) => item.title), ["SaaS 定价研讨会"]);
  const mine = await listMyEvents(turn, {});
  assert.equal(mine.total, 0);
});

test("find_people: the account's person by name; never another account's; not_found says so", async () => {
  const turn = turnOf(richWorld());
  const found = await findPeople(turn, { said: "小林" });
  assert.equal(found.result, "found");
  assert.equal((found.person as { ref: string }).ref, "contact:contact:c17");
  const none = await findPeople(turn, { said: "小林诚" });
  assert.notEqual(none.result, "found");
  assert.ok(!JSON.stringify(none).includes("contact:cb1"));
  const latin = await findPeople(turn, { said: "Emily" });
  assert.equal((latin.person as { name: string }).name, "Emily Chen");
});

test("get_contact: another account's id is not found; counts of notes and open to-dos", async () => {
  const turn = turnOf(richWorld());
  assert.equal((await getContact(turn, { id: "contact:contact:cb1" })).found, false);
  const own = await getContact(turn, { id: "contact:contact:c17" });
  assert.equal(own.notes, 3);
  assert.equal(own.open_todos, 1);
  assert.equal(own.tier, "core");
});

test("proposals: validated against the account, ONE list of intents, nothing written", async () => {
  const turn = turnOf(richWorld());
  await assert.rejects(proposeTodo(turn, { ops: [{ action: "create", people: ["contact:contact:cb1"], title: "x" }] }), ToolArgumentError);
  await proposeTodo(turn, { ops: [{ action: "create", due: "2026-11-20", people: ["contact:contact:c17"], title: "给小林回电话" }, { action: "complete", ref: "todo:task:t42" }] });
  await proposeNote(turn, { ops: [{ body: "今天和小林吃饭", interaction: { channel: "meeting", day: "2026-11-15", people: ["contact:contact:c17"] } }] });
  await assert.rejects(proposeSchedule(turn, { ops: [{ action: "update", ref: "schedule:personal:s10", starts: "2026-11-23 11:00" }] }), /repeats/u);
  await proposeSchedule(turn, { ops: [{ starts: "2026-11-20 15:00", title: "牙医" }] });
  assert.deepEqual(turn.intents.map((intent) => intent.capability), ["todo.create", "todo.complete", "memo.create", "schedule.create"]);
  const created = turn.intents[0] as { set: { dueAt: string; relatedContactIds: string[] } };
  assert.equal(created.set.dueAt, "2026-11-20T14:59:00.000Z");
  assert.deepEqual(created.set.relatedContactIds, ["contact:c17"]);
  await assert.rejects(proposeTodo(turn, { ops: [{ action: "delete", ref: "todo:task:tb1" }] }), ToolArgumentError);
});

test("get_account: the quota period is read at the turn's clock, not the machine clock (RSI p1 harness fix)", async () => {
  const { getAccount } = await import("../../features/agent-v1/tools/account");
  const turn = turnOf(smallWorld(), "2026-11-15T01:00:00.000Z");
  const seen: string[] = [];
  turn.deps = { ...turn.deps, account: { account: async (_actor: string, now: string) => { seen.push(now); return { plan_tier: "free" }; }, cardScans: async () => null, inbox: async () => null, plans: async () => null, profile: async () => null } };
  const result = await getAccount(turn);
  assert.deepEqual(seen, ["2026-11-15T01:00:00.000Z"]);
  assert.equal(result.plan_tier, "free");
});
