/**
 * v5c (tools@v5c) — round 3 of NIGHT-2026-12-04:
 *   A. 35 → 30 functions: list_interactions → list_notes (kind), list_rules → list_memories, get_account → my_context,
 *      list_card_scans → list_contacts (card_scans), people_summary → about_person (refs). Same code, same privacy; the
 *      old names still run from HANDLERS (a history that names one).
 *   B. Writes through the card (P3a): a to-do linked to an event, people added to / taken off a schedule item, the call
 *      a saved note tells of recorded on that note, a contact's place / industry / remarks (a department into the
 *      remarks); a changed to-do undone. Nothing is written before the click; what is still not available says so.
 *   C. A schedule change that moves one time (or an item) to another day shows both days on the card.
 * Made-up records; zh / ja / en where the words matter.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { prepareCardOperation } from "../../features/agent/runtime/card-operations";
import { createStoreContactAccess } from "../../features/agent-v1/domains/contact/access";
import { applyApprovedContactUpdate } from "../../features/agent-v1/domains/contact/apply";
import { prepareContactOperation } from "../../features/agent-v1/domains/contact/prepare";
import type { ContactOperationIntent } from "../../features/agent-v1/domains/contact/types";
import { prepareEventOperation, type EventCardIntent } from "../../features/agent-v1/domains/private-event/ops";
import { runToolsTurn } from "../../features/agent-v1/tools/loop";
import { systemPromptParts, TOOLS_PROMPT_VERSION } from "../../features/agent-v1/tools/prompt";
import { ALL_TOOLS, HANDLERS, READ_TOOLS, readNameOf, WRITE_TOOLS } from "../../features/agent-v1/tools/registry";
import { newToolTurn, type ToolTurn } from "../../features/agent-v1/tools/turn";
import { NOT_SUPPORTED, proposeContact, proposeNote, proposeSchedule, proposeTodo, proposeUndo, type ToolCardRecord } from "../../features/agent-v1/tools/writes";
import { createMemoryLiveRecordStore, type LiveRecord } from "../../shared/storage/live-record-store";
import { graphKit, recordAccessOf } from "./graph-kit";
import { kitOf, modelStub } from "./v3exit-kit";
import { A, contact, memo, schedule, smallWorld } from "./read-kit";

const NOW = "2026-11-15T01:00:00.000Z";
const REMOVED = ["list_interactions", "list_rules", "get_account", "list_card_scans", "people_summary"];

function turnOf(message: string, world = smallWorld(), extra: Record<string, unknown> = {}, locale = "zh"): ToolTurn {
  const kit = graphKit((async () => { throw new Error("no model in these tests"); }) as typeof fetch, { now: NOW, records: recordAccessOf(world) });
  Object.assign(kit.deps, extra);
  return newToolTurn(kit.deps, { actorId: A, locale, message, requestId: "agreq_v5c", sessionId: "session:a" }, "Asia/Tokyo");
}

const call = (name: string, turn: ToolTurn, args: Record<string, unknown>) => HANDLERS[name](turn, args) as Promise<Record<string, unknown>>;
const snapshot = (world: ReturnType<typeof smallWorld>) => JSON.stringify(world.records);
const todoReader = { read: async () => null };

/* ── A. 30 functions ───────────────────────────────────────────────── */

test("A: at most 30 functions; the five merged names are not offered but still run", () => {
  const names = ALL_TOOLS.map((tool) => tool.function.name);
  assert.ok(names.length <= 30, `${names.length} functions`);
  assert.equal(names.length, new Set(names).size);
  for (const name of REMOVED) {
    assert.ok(!names.includes(name), `${name} is not offered`);
    assert.ok(HANDLERS[name], `${name} still runs from a history`);
  }
  for (const name of names) assert.ok(HANDLERS[name] || name === "reply" || name === "ask_user", `${name} has a handler`);
});

test("A: no prompt text or function description points at a removed name", () => {
  const { fixed } = systemPromptParts({ locale: "zh", now: NOW, state: "", timeZone: "Asia/Tokyo" });
  const words = [fixed, ...ALL_TOOLS.map((tool) => JSON.stringify(tool.function))].join("\n");
  for (const name of REMOVED) assert.doesNotMatch(words, new RegExp(`\\b${name}\\b`, "u"), name);
  assert.equal(TOOLS_PROMPT_VERSION, "tools@v5c");
});

test("A: list_notes kind interaction is the interaction listing (counted as interactions); channel alone is an error", async () => {
  const world = smallWorld();
  world.records.push(memo(A, "note:m40", "和小林通了电话，确认了交付周期。", "2026-11-13T01:00:00.000Z", ["contact:c17"], { interaction: { actualContactIds: ["contact:c17"], channel: "phone", direction: "outgoing", occurredOn: "2026-11-13", precision: "day" } }));
  const turn = turnOf("我和小林最近的往来");
  Object.assign(turn, { records: recordAccessOf(world) });
  const viaNotes = await call("list_notes", turnOf("我和小林最近的往来", world), { contact: "contact:contact:c17", kind: "interaction" });
  const viaOld = await call("list_interactions", turnOf("我和小林最近的往来", world), { contact: "contact:contact:c17" });
  assert.equal(viaNotes.total, 1);
  assert.deepEqual(viaNotes, viaOld, "the same listing as before the merge");
  const all = await call("list_notes", turnOf("小林的笔记", world), { contact: "contact:contact:c17" });
  assert.ok(Number(all.total) > 1, "without kind: every note");
  await assert.rejects(call("list_notes", turnOf("x", world), { channel: "phone" }), /channel goes with kind interaction/u);
  assert.equal(readNameOf("list_notes", { kind: "interaction" }), "list_interactions");
  assert.equal(readNameOf("list_notes", {}), "list_notes");
});

test("A: list_memories brings the scheduled tasks; my_context brings the account; list_contacts card_scans brings the scans", async () => {
  const rules = { list: async () => [{ automationId: "r1", schedule: "weekly", status: "active", title: "每周一看待办", version: 2 }] };
  const account = {
    account: async () => ({ ai_usage_this_month: [{ feature: "chat", limit: 300, used: 12 }], plan_tier: "free", web_search: true }),
    cardScans: async () => ({ batches: [{ cards: 2, cards_read: [{ company: "东和商事", name: "田中浩", status: "extracted" }], status: "ready_for_review", waiting_for_review: 2 }], waiting: 2 }),
    inbox: async () => null, plans: async () => [], profile: async () => null,
  };
  const memories = await call("list_memories", turnOf("我设了哪些定时任务", smallWorld(), { rules }), {});
  const tasks = memories.scheduled_tasks as { items: { ref: string; title: string }[]; total: number };
  assert.deepEqual(tasks.items.map((item) => [item.ref, item.title]), [["rule:r1", "每周一看待办"]]);
  const context = await call("my_context", turnOf("我这个月 AI 用了多少", smallWorld(), { account }), {});
  assert.equal((context.account as { plan_tier: string }).plan_tier, "free");
  const scans = await call("list_contacts", turnOf("还有多少名片没确认", smallWorld(), { account }), { card_scans: true });
  assert.equal(scans.waiting, 2);
  assert.doesNotMatch(JSON.stringify(scans), /@example\.test|\+81/u, "never a contact method");
  assert.equal(readNameOf("list_contacts", { card_scans: true }), "list_card_scans");
  const contacts = await call("list_contacts", turnOf("我有几个联系人"), { count_only: true });
  assert.equal(contacts.total, 2, "without card_scans: the contact listing, as before");
});

test("A: about_person with several refs is the batch summary (people_summary); one ref is that person's whole picture", async () => {
  const several = await call("about_person", turnOf("小林和田中谁先跟进"), { refs: ["contact:contact:c17", "contact:contact:c30", "contact:contact:cb1"] });
  const people = several.people as { name: string }[];
  assert.deepEqual(people.map((person) => person.name), ["小林健", "田中浩"]);
  assert.equal(several.not_found, 1, "another account's contact is never read");
  assert.doesNotMatch(JSON.stringify(several), /小林诚|example\.test/u);
  assert.equal(readNameOf("about_person", { refs: ["a", "b"] }), "people_summary");
  const one = await call("about_person", turnOf("小林怎么样"), { refs: ["contact:contact:c17"] });
  assert.equal(readNameOf("about_person", { refs: ["contact:contact:c17"] }), "about_person");
  assert.ok(!("people" in one), "one ref: the whole picture of that person");
  assert.match(JSON.stringify(one), /北辰软件/u);
});

test("A: the number check counts list_notes kind interaction as interactions (a wrong total is sent back once)", async () => {
  const stub = modelStub([
    [{ args: { contact: "contact:contact:c17", kind: "interaction" }, name: "list_notes" }],
    [{ args: { language: "zh", text: "你和小林有 5 次往来。" }, name: "reply" }],
    [{ args: { language: "zh", text: "你和小林有 1 次往来。" }, name: "reply" }],
  ]);
  const kit = kitOf(stub.fetchImplementation, { extra: [memo(A, "note:m40", "和小林通了电话。", "2026-11-13T01:00:00.000Z", ["contact:c17"], { interaction: { actualContactIds: ["contact:c17"], channel: "phone", direction: "outgoing", occurredOn: "2026-11-13", precision: "day" } })] });
  const result = await runToolsTurn(kit.deps, kit.input("我和小林有几次往来"));
  assert.equal(result.text, "你和小林有 1 次往来。");
  assert.equal(result.modelCalls, 3);
});

/* ── B. writes through the card ───────────────────────────────────── */

test("B: a new to-do linked to an event — the card says which event (zh / ja / en); nothing written", async () => {
  const world = smallWorld();
  const before = snapshot(world);
  const turn = turnOf("好，就它，记个待办提醒我订票", world);
  const result = await proposeTodo(turn, { ops: [{ action: "create", events: ["event:event:e103"], title: "订 SaaS 定价研讨会的票" }] });
  assert.equal(result.ok, true);
  const intent = turn.intents[0] as { capability: string; set: { relatedEventRefs: unknown }; shown: { events: string[] } };
  assert.deepEqual(intent.set.relatedEventRefs, [{ id: "event:e103", kind: "platform" }]);
  assert.deepEqual(intent.shown.events, ["SaaS 定价研讨会"]);
  for (const [locale, label] of [["zh", "关联活动"], ["ja", "関連イベント"], ["en", "Event"]] as const) {
    const op = await prepareCardOperation({ actionId: "a1", index: 0, intent: turn.intents[0], locale, reader: todoReader as never, revision: 1 });
    assert.deepEqual((op!.after as { relatedEventRefs: unknown }).relatedEventRefs, [{ id: "event:e103", kind: "platform" }], "the executor writes the link");
    const row = op!.display!.rows.find((item) => item.field === "relatedEventRefs");
    assert.equal(row?.label, label);
    assert.equal(row?.after, "SaaS 定价研讨会");
    assert.match(op!.preview, /SaaS 定价研讨会/u);
  }
  await assert.rejects(proposeTodo(turnOf("x", world), { ops: [{ action: "create", events: ["event:event:nope"], title: "x" }] }), /not an event the user can see/u);
  assert.equal(snapshot(world), before);
});

test("B: an existing to-do linked to an event is one link item (before → after)", async () => {
  const turn = turnOf("把给小林发修订报价关联到 SaaS 定价研讨会");
  await proposeTodo(turn, { ops: [{ action: "update", add_events: ["event:event:e103"], ref: "todo:task:t42" }] });
  const intent = turn.intents[0] as { capability: string; links: boolean; set: { relatedEventRefs: unknown }; before: { relatedEventRefs: unknown[] }; shown: { events: { before: string[]; after: string[] } } };
  assert.equal(intent.capability, "todo.update");
  assert.equal(intent.links, true);
  assert.deepEqual(intent.set.relatedEventRefs, [{ id: "event:e103", kind: "platform" }]);
  assert.deepEqual(intent.before.relatedEventRefs, []);
  assert.deepEqual(intent.shown.events, { after: ["SaaS 定价研讨会"], before: [] });
  await assert.rejects(proposeTodo(turnOf("x"), { ops: [{ action: "update", ref: "todo:task:t42", remove_events: ["event:event:e103"] }] }), /is not linked to/u);
});

test("B: people added to a schedule item — the whole list on the card, the executor's patch carries it; one time of a series is refused", async () => {
  const world = smallWorld();
  world.records.push(schedule(A, "personal:s12", "产品评审会", "2026-11-20T06:00:00.000Z", { endsAt: "2026-11-20T07:00:00.000Z", timeZone: "Asia/Tokyo" }));
  const before = snapshot(world);
  const turn = turnOf("小林和田中都加到下周五的会议里", world);
  const result = await proposeSchedule(turn, { ops: [{ action: "update", add_people: ["contact:contact:c17", "contact:contact:c30"], ref: "schedule:personal:s12" }] });
  assert.equal(result.ok, true);
  const intent = turn.intents[0] as EventCardIntent & { set: { contactIds: string[] }; shown: { people: { before: string[]; after: string[] } } };
  assert.deepEqual(intent.set.contactIds, ["contact:c17", "contact:c30"]);
  assert.deepEqual(intent.shown.people, { after: ["小林健", "田中浩"], before: [] });
  for (const [locale, label] of [["zh", "关联的人"], ["ja", "関連する人"], ["en", "Linked people"]] as const) {
    const op = prepareEventOperation({ actionId: "a1", index: 0, intent: intent as never, locale, revision: 1, timeZone: "Asia/Tokyo" });
    const row = op.display!.rows.find((item) => item.field === "contactIds");
    assert.equal(row?.label, label);
    assert.match(String(row?.after), /小林健.+田中浩/u);
    assert.deepEqual((op.payload as { patch: { contactIds: string[] } }).patch.contactIds, ["contact:c17", "contact:c30"]);
    assert.deepEqual((op.after as { contactIds: string[] }).contactIds, ["contact:c17", "contact:c30"]);
  }
  // taking one off: the rest stays
  world.records = world.records.map((record) => (record.id === "personal:s12" ? { ...record, payload: { ...record.payload, contactIds: ["contact:c17", "contact:c30"] } } : record));
  const kept = snapshot(world);
  const removing = turnOf("田中不来了", world);
  await proposeSchedule(removing, { ops: [{ action: "update", ref: "schedule:personal:s12", remove_people: ["contact:contact:c30"] }] });
  assert.deepEqual((removing.intents[0] as { set: { contactIds: string[] } }).set.contactIds, ["contact:c17"]);
  await assert.rejects(proposeSchedule(turnOf("x", world), { ops: [{ action: "update", add_people: ["contact:contact:c17"], ref: "schedule:personal:s12" }] }), /already has those people/u);
  await assert.rejects(proposeSchedule(turnOf("x", world), { ops: [{ action: "update", add_people: ["contact:contact:c17"], occurrence_day: "2026-11-16", ref: "schedule:personal:s10", scope: "this_occurrence" }] }), /same on every time of the series/u);
  assert.equal(snapshot(world), kept, "nothing written by the proposals");
  assert.notEqual(before, kept);
});

test("B: the call a saved note tells of is recorded on that note (memo.update), with its own sentence; the same again changes nothing", async () => {
  const world = smallWorld();
  const before = snapshot(world);
  const turn = turnOf("用 11 月 10 日笔记更新我和小林的往来", world);
  const interaction = { channel: "phone", day: "2026-11-10", direction: "incoming", people: ["contact:contact:c17"] };
  await proposeNote(turn, { ops: [{ action: "update", interaction, quote: "11 月 10 日小林给我打电话", ref: "memo:note:m32" }] });
  assert.equal(turn.intents.length, 1);
  const intent = turn.intents[0] as { capability: string; targetId: string; set: { interaction: Record<string, unknown> }; shown: { sentence?: string; before: unknown } };
  assert.equal(intent.capability, "memo.update");
  assert.equal(intent.targetId, "note:m32");
  assert.deepEqual(intent.set.interaction, { actualContactIds: ["contact:c17"], channel: "phone", direction: "incoming", occurredOn: "2026-11-10", precision: "day" });
  assert.equal(intent.shown.sentence, "11 月 10 日小林给我打电话");
  assert.equal(intent.shown.before, null);
  const op = await prepareCardOperation({ actionId: "a1", index: 0, intent: turn.intents[0], locale: "zh", reader: todoReader as never, revision: 1 });
  assert.equal(op!.capability, "memo.update");
  assert.equal(snapshot(world), before, "nothing written");
  // the same interaction already on the note: nothing to change, the note is shown instead
  const recorded = smallWorld();
  recorded.records = recorded.records.map((record) => (record.id === "note:m32" ? { ...record, payload: { note: { ...(record.payload.note as Record<string, unknown>), interaction: { actualContactIds: ["contact:c17"], channel: "phone", direction: "incoming", occurredOn: "2026-11-10", precision: "day" } } } } : record));
  await assert.rejects(proposeNote(turnOf("再用 11 月 10 日笔记更新一次", recorded), { ops: [{ action: "update", interaction, ref: "memo:note:m32" }] }), /already records this interaction/u);
  // a person the note is not about, and text changes, stay unavailable
  await assert.rejects(proposeNote(turnOf("x"), { ops: [{ action: "update", interaction: { ...interaction, people: ["contact:contact:c30"] }, ref: "memo:note:m32" }] }), /is not about 田中浩/u);
  await assert.rejects(proposeNote(turnOf("x"), { ops: [{ action: "update", body: "补一句", ref: "memo:note:m32" }] }), (error: Error) => error.message.includes(NOT_SUPPORTED));
});

test("B (paid check FN-009): everyone on the note is named on the card — a person only mentioned is read for the name, never shown as an id", async () => {
  const mentioned = (withContact: boolean) => {
    const world = smallWorld();
    world.records = world.records.map((record) => (record.id === "note:m32" ? { ...record, payload: { note: { ...(record.payload.note as Record<string, unknown>), contactIds: ["contact:c17", "contact:c21"] } } } : record));
    if (withContact) world.records.push(contact(A, "contact:c21", "陈一鸣"));
    return world;
  };
  for (const [world, locale, word] of [[mentioned(true), "zh", "陈一鸣"], [mentioned(false), "zh", "另一位联系人"], [mentioned(false), "ja", "別の連絡先"]] as const) {
    const turn = turnOf("用 11 月 10 日笔记更新我和小林的往来", world, {}, locale);
    await proposeNote(turn, { ops: [{ action: "update", interaction: { channel: "phone", day: "2026-11-10", direction: "incoming", people: ["contact:contact:c17"] }, ref: "memo:note:m32" }] });
    const op = await prepareCardOperation({ actionId: "a1", index: 0, intent: turn.intents[0], locale, reader: todoReader as never, revision: 1 });
    assert.match(op!.preview, new RegExp(word, "u"));
    assert.doesNotMatch(JSON.stringify(op!.display) + op!.preview, /contact:/u, "no id on the card");
  }
});

function contactRecord(id: string, payload: Record<string, unknown>): LiveRecord<Record<string, unknown>> {
  return { collectionName: "contacts", createdAt: "2026-10-01T00:00:00.000Z", evidenceIds: [], lifecycleState: "active", payload: { accountId: A, displayName: "松井 亮", id, organization: "北辰物产", role: "総務課長", version: 3, ...payload }, recordId: id, sourceId: "s", sourceType: "manual", updatedAt: "2026-10-01T00:00:00.000Z", userId: A, workspaceId: "workspace:test" };
}

test("B: a department goes into the remarks (in the app's language); place and industry are their own rows; the executor writes them at the click", async () => {
  const world = smallWorld();
  world.records.push(contact(A, "contact:jc09", "松井 亮", { customTags: ["行业:制造"], location: "大阪", notes: "10 月に人事部へ異動の話あり", organization: "北辰物产", role: "総務課長" }));
  const before = snapshot(world);
  const turn = turnOf("さっきの人の連絡先、部署を人事部に直しといて", world, {}, "ja");
  await proposeContact(turn, { ops: [{ action: "update", department: "人事部", industry: "人材", location: "東京", ref: "contact:contact:jc09" }] });
  const intent = turn.intents[0] as { capability: string; extra: { location: string; industry: string; appendNotes: string[] } };
  assert.equal(intent.capability, "contact.update");
  assert.deepEqual(intent.extra, { appendNotes: ["部署：人事部"], industry: "人材", location: "東京" });
  assert.equal(snapshot(world), before, "nothing written before the click");
  // zh / en lines
  const zh = turnOf("把小林的部门改成销售部", world);
  await proposeContact(zh, { ops: [{ action: "update", department: "销售部", ref: "contact:contact:c17" }] });
  assert.deepEqual((zh.intents[0] as { extra: { appendNotes: string[] } }).extra.appendNotes, ["部门：销售部"]);
  const en = turnOf("put Kobayashi in Sales", world, {}, "en");
  await proposeContact(en, { ops: [{ action: "update", department: "Sales", ref: "contact:contact:c17" }] });
  assert.deepEqual((en.intents[0] as { extra: { appendNotes: string[] } }).extra.appendNotes, ["Department: Sales"]);
  // the same place / industry again: nothing would change
  await assert.rejects(proposeContact(turnOf("x", world), { ops: [{ action: "update", location: "大阪", ref: "contact:contact:jc09" }] }), /nothing would change/u);
  // tags and tier stay unavailable
  await assert.rejects(proposeContact(turnOf("x", world), { ops: [{ action: "update", ref: "contact:contact:jc09", tags: ["VIP"] }] }), (error: Error) => error.message.includes(NOT_SUPPORTED));

  // the card and the click, on a store
  const store = createMemoryLiveRecordStore<Record<string, unknown>>([contactRecord("jc09", { customTags: ["行业:制造", "VIP"], location: "大阪", notes: "初回メモ" })]);
  const access = createStoreContactAccess({ store: store as never, workspaceId: "workspace:test" });
  const reader = { actorId: A, listActive: async () => [], read: (id: string) => access.read(A, id) };
  const cardIntent = { capability: "contact.update", extra: { appendNotes: ["部署：人事部"], industry: "人材", location: "東京" }, set: {}, targetId: "jc09" } as ContactOperationIntent;
  const op = await prepareContactOperation({ actionId: "a1", index: 0, intent: cardIntent, locale: "ja", reader, revision: 1 });
  assert.ok(op);
  assert.deepEqual(op!.display!.rows.map((row) => [row.label, row.before ?? null, row.after]), [["所在地", "大阪", "東京"], ["業界", "制造", "人材"], ["メモ欄に追記", null, "部署：人事部"]]);
  assert.match(op!.preview, /部署：人事部/u);
  await applyApprovedContactUpdate({ access, actorId: A, deletes: null, imports: null, manual: null, store: store as never, workspaceId: "workspace:test" }, op!.payload, { idempotencyKey: "k1", now: "2026-11-15T01:00:00.000Z" });
  const saved = (await store.getRecord({ collectionName: "contacts", recordId: "jc09", workspaceId: "workspace:test" }))!.payload;
  assert.equal(saved.location, "東京");
  assert.deepEqual(saved.customTags, ["VIP", "行业:人材"], "only the industry tag changes");
  assert.equal(saved.notes, "初回メモ\n部署：人事部");
  assert.equal(saved.role, "総務課長", "the title is not touched");
  // a card frozen before someone changed the place is refused
  const stale = createMemoryLiveRecordStore<Record<string, unknown>>([contactRecord("jc09", { location: "名古屋" })]);
  const staleAccess = createStoreContactAccess({ store: stale as never, workspaceId: "workspace:test" });
  await assert.rejects(applyApprovedContactUpdate({ access: staleAccess, actorId: A, deletes: null, imports: null, manual: null, store: stale as never, workspaceId: "workspace:test" }, op!.payload, { idempotencyKey: "k2", now: "2026-11-15T01:00:00.000Z" }), /CARD_CONTENT_CHANGED: location changed/u);
});

test("B: undo of a confirmed to-do change is a card that changes it back", async () => {
  const world = smallWorld();
  world.records = world.records.map((record) => (record.id === "task:t42" ? { ...record, payload: { task: { ...(record.payload.task as Record<string, unknown>), plannedDate: "2026-11-20" } } } : record));
  const card: ToolCardRecord = { operations: [{ before: { plannedDate: "2026-11-18" }, capability: "todo.update", status: "succeeded", target: { collection: "tasks", id: "task:t42" }, text: "修改待办「给小林发修订报价」" }], requestId: "agreq_1", status: "done", title: "修改 1 项" };
  const turn = turnOf("撤销刚才的操作", world, { cardHistory: async () => [card] });
  Object.assign(turn, { sessionState: { toolCards: [{ requestId: "agreq_1" }] } });
  const result = await proposeUndo(turn, {});
  assert.equal(result.ok, true);
  const intent = turn.intents[0] as { capability: string; set: Record<string, unknown>; targetId: string };
  assert.equal(intent.capability, "todo.update");
  assert.deepEqual(intent.set, { plannedDate: "2026-11-18" });
  assert.equal(intent.targetId, "task:t42");
});

/* ── C. a move to another day shows both days ──────────────────────── */

test("C: one time of a weekly item moved to another day — the time row says both days (zh / ja / en); the same day keeps the times alone", () => {
  const series = { before: { endsAt: "2026-11-06T07:30:00.000Z", startsAt: "2026-11-06T07:00:00.000Z" }, repeats: "weekly" as const, timeZone: "Asia/Tokyo", title: "投资人同步" };
  const moved = { capability: "schedule.update", set: { endsAt: "2026-11-19T07:30:00.000Z", occurrenceDate: "2026-11-20", scope: "this_occurrence", startsAt: "2026-11-19T07:00:00.000Z" }, shown: series, targetId: "s5" } as unknown as EventCardIntent;
  const rowOf = (intent: EventCardIntent, locale: "zh" | "ja" | "en") => prepareEventOperation({ actionId: "a1", index: 0, intent, locale, revision: 1, timeZone: "Asia/Tokyo" }).display!.rows.find((row) => row.field === "startsAt")!;
  assert.deepEqual([rowOf(moved, "zh").before, rowOf(moved, "zh").after], ["11月20日（周五）16:00–16:30", "11月19日（周四）16:00–16:30"]);
  assert.deepEqual([rowOf(moved, "ja").before, rowOf(moved, "ja").after], ["11月20日（金）16:00–16:30", "11月19日（木）16:00–16:30"]);
  assert.match(String(rowOf(moved, "en").before), /Nov 20 16:00–16:30$/u);
  assert.match(String(rowOf(moved, "en").after), /Nov 19 16:00–16:30$/u);
  assert.match(prepareEventOperation({ actionId: "a1", index: 0, intent: moved, locale: "zh", revision: 1 }).preview, /11月20日（周五）16:00–16:30.*11月19日（周四）16:00–16:30/u);
  const sameDay = { ...moved, set: { endsAt: "2026-11-20T08:30:00.000Z", occurrenceDate: "2026-11-20", scope: "this_occurrence", startsAt: "2026-11-20T08:00:00.000Z" } } as unknown as EventCardIntent;
  assert.deepEqual([rowOf(sameDay, "zh").before, rowOf(sameDay, "zh").after], ["16:00–16:30", "17:00–17:30"]);
  const single = { capability: "schedule.update", set: { scope: "whole_series", startsAt: "2026-12-11T07:00:00.000Z", endsAt: "2026-12-11T07:30:00.000Z" }, shown: { before: { endsAt: "2026-12-09T07:30:00.000Z", startsAt: "2026-12-09T07:00:00.000Z" }, repeats: null, timeZone: "Asia/Tokyo", title: "复盘" }, targetId: "s6" } as unknown as EventCardIntent;
  assert.deepEqual([rowOf(single, "zh").before, rowOf(single, "zh").after], ["12月9日（周三）16:00–16:30", "12月11日（周五）16:00–16:30"]);
});

test("B/C: the write schemas carry the new fields; the function count does not grow", () => {
  const props = (name: string) => Object.keys(((WRITE_TOOLS.find((tool) => tool.function.name === name)!.function.parameters as { properties: { ops: { items: { properties: Record<string, unknown> } } } }).properties.ops.items.properties));
  assert.ok(["events", "add_events", "remove_events"].every((key) => props("propose_todo").includes(key)));
  assert.ok(["add_people", "remove_people"].every((key) => props("propose_schedule").includes(key)));
  assert.ok(["action", "ref", "quote"].every((key) => props("propose_note").includes(key)));
  assert.ok(["location", "industry", "remark", "department"].every((key) => props("propose_contact").includes(key)));
  assert.equal(WRITE_TOOLS.length, 6);
  assert.equal(READ_TOOLS.length + WRITE_TOOLS.length + 2, ALL_TOOLS.length);
  const { fixed } = systemPromptParts({ locale: "zh", now: NOW, state: "", timeZone: "Asia/Tokyo" });
  assert.doesNotMatch(fixed, /adding or removing people on an existing schedule item|a contact's place \/ industry \/ department/u, "no longer listed as unavailable");
  assert.match(fixed, /department \(kept in the remarks — say so\)/u);
  assert.match(fixed, /changing a note's text or adding text to it/u, "still unavailable");
});
