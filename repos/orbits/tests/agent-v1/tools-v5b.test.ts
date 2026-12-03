/**
 * v5b (tools@v5b) — the fix list of ANALYSIS-fable-dev2-v5a-2026-12-04 (items 1–6): a list is left to the cards only
 * when every point repeats a card (and a point that adds a name, a fee or a weekly rule does not repeat it); a stated
 * count only adds cards; people_summary returns the newest interaction's content; one proposal said twice is on the card
 * once; web_search's wording; agenda says whether the hours asked about are free; search_records counts the other kinds.
 * Made-up records; zh / ja / en.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { agenda, peopleSummary, searchRecords } from "../../features/agent-v1/tools/combined";
import { repeatsCard, runToolsTurn } from "../../features/agent-v1/tools/loop";
import { TOOLS_PROMPT_VERSION } from "../../features/agent-v1/tools/prompt";
import { READ_TOOLS } from "../../features/agent-v1/tools/registry";
import { newToolTurn, type ToolTurn } from "../../features/agent-v1/tools/turn";
import { proposeContact, proposeSchedule, proposeTodo } from "../../features/agent-v1/tools/writes";
import { graphKit, recordAccessOf } from "./graph-kit";
import { A, memo, schedule, smallWorld, todo } from "./read-kit";
import { kitOf, modelStub } from "./v3exit-kit";

const NOW = "2026-11-15T01:00:00.000Z";

function turnOf(message: string, world = smallWorld()): ToolTurn {
  const kit = graphKit((async () => { throw new Error("no model in these tests"); }) as typeof fetch, { now: NOW, records: recordAccessOf(world) });
  return newToolTurn(kit.deps, { actorId: A, locale: "zh", message, requestId: "agreq_v5b", sessionId: "session:a" }, "Asia/Tokyo");
}

const cardTitles = (result: { blocks: readonly unknown[] }) => ((result.blocks.find((block) => (block as { type: string }).type === "records") as { items: { title: string }[] } | undefined)?.items ?? []).map((item) => item.title);

/* ── fix 1: a point repeats a card only when it adds a date or time at most ─ */

test("fix 1: repeatsCard takes out dates and times only — a weekly rule, a person, a fee, an amount or a last-contact day is new", () => {
  const weekly = [
    { id: "1", kind: "schedule", title: "团队周会", top: "12月14日（周一）10:00–11:00" },
    { id: "2", kind: "schedule", title: "渠道周会", top: "12月15日（周二）15:00–15:45" },
  ] as never[];
  assert.equal(repeatsCard("团队周会：12 月 14 日（周一）10:00 – 11:00。", weekly), true, "the card's own time, written with spaces");
  assert.equal(repeatsCard("团队周会：每周一 10:00–11:00。", weekly), false, "每周 is a repeat rule the card does not show (HBD-018)");
  assert.equal(repeatsCard("渠道周会：12月15日 15:00–15:45，孙婷", weekly, ["孙婷"]), false, "a person's name (2 characters) is new");
  const events = [{ id: "e", kind: "event", sub: "涩谷", title: "东京街头摄影展", top: "11月21日（周六）10:00" }, { id: "f", kind: "event", sub: "下北泽", title: "街拍工作坊", top: "11月22日（周日）09:30" }] as never[];
  assert.equal(repeatsCard("11/21（周六）10:00–13:00，涩谷：东京街头摄影展。", events), true);
  assert.equal(repeatsCard("东京街头摄影展：11 月 21 日（周六）10:00–13:00，涩谷，免费。", events), false, "免费 (FN-014 / MEM-008)");
  assert.equal(repeatsCard("街拍工作坊：11 月 22 日（周日）09:30–12:30，下北泽，3000 日元。", events), false, "an amount is not a date (UND-011)");
  const ja = [{ id: "j", kind: "schedule", title: "ネクサスリンク定例", top: "11月19日（木）16:00–16:30" }, { id: "k", kind: "schedule", title: "週次営業会議", top: "11月23日（月）09:30–10:30" }] as never[];
  assert.equal(repeatsCard("ネクサスリンク定例：11月19日（木）16:00〜16:30", ja), true);
  assert.equal(repeatsCard("ネクサスリンク定例：11月19日（木）16:00〜16:30（相手は中島 さくら様）", ja), false, "HBD-067");
  assert.equal(repeatsCard("週次営業会議：毎週月曜 09:30〜10:30", ja), false, "毎週");
  const people = [{ id: "c", kind: "contact", title: "Aaron Tan", top: "Meridian Power Devices · Packaging Process Manager" }] as never[];
  assert.equal(repeatsCard("Aaron Tan，Meridian Power Devices，Packaging Process Manager", people), true, "the card's company and title, in its parts");
  assert.equal(repeatsCard("Aaron Tan，Meridian Power Devices，Packaging Process Manager（最近一次互动 11-10）", people), false, "HBE-091");
  const en = [{ id: "s", kind: "schedule", title: "Quarterly review", top: "Nov 17 (Tue) 11:00" }] as never[];
  assert.equal(repeatsCard("Quarterly review — Nov 17, 11:00", en), true);
  assert.equal(repeatsCard("Quarterly review every Tuesday at 11:00", en), false);
});

test("fix 1: a point naming several cards groups them (\"逾期：A；B\") and is never a repeat (HBB-037)", () => {
  const cards = [
    { id: "a", kind: "todo", title: "给李薇寄样片", top: "计划日 11月10日（周二）" },
    { id: "b", kind: "todo", title: "跟进田中的分期方案", top: "截止 11月14日（周六）18:00" },
  ] as never[];
  assert.equal(repeatsCard("给李薇寄样片（计划日是 11/10 周二，已过）", cards), true, "one card with its date and a status word");
  assert.equal(repeatsCard("逾期：给李薇寄样片（计划日是 11/10 周二，已过）；跟进田中的分期方案（截止 11/14 周六 18:00，已逾期一天）。", cards), false);
});

test("fix 1: a list is left to the cards only when EVERY point repeats one; else it stays whole (HBD-018 shape)", async () => {
  const extra = [
    schedule(A, "personal:w1", "渠道周会", "2026-11-17T06:00:00.000Z", { endsAt: "2026-11-17T06:45:00.000Z", recurrence: { frequency: "weekly" } }),
    schedule(A, "personal:w2", "投资人同步", "2026-11-20T07:00:00.000Z", { endsAt: "2026-11-20T07:30:00.000Z", recurrence: { frequency: "weekly" } }),
  ];
  const kept = modelStub([[{ args: { from: "2026-11-16", to: "2026-11-22" }, name: "agenda" }], [{ args: { language: "zh", refs: ["schedule:personal:s10", "schedule:personal:w1", "schedule:personal:w2"], text: "你每周固定的会有 3 个。\n- 团队周会：每周一 10:00。\n- 渠道周会：每周二 15:00–15:45，与孙婷。\n- 投资人同步：11月20日（周五）16:00–16:30。" }, name: "reply" }]]);
  const kit = kitOf(kept.fetchImplementation, { extra });
  const result = await runToolsTurn(kit.deps, kit.input("我每周固定的会有哪些？"));
  assert.match(result.text, /每周二 15:00–15:45，与孙婷/u, "the weekly rule and the person stay");
  assert.match(result.text, /投资人同步：11月20日/u, "the list is kept whole, its repeating point too");
  const all = modelStub([[{ args: { from: "2026-11-16", to: "2026-11-22" }, name: "agenda" }], [{ args: { language: "zh", refs: ["schedule:personal:w1", "schedule:personal:w2"], text: "下周有两个会：\n- 渠道周会 11月17日（周二）15:00–15:45\n- 投资人同步 11月20日（周五）16:00–16:30" }, name: "reply" }]]);
  const kit2 = kitOf(all.fetchImplementation, { extra });
  const left = await runToolsTurn(kit2.deps, kit2.input("下周有什么会？"));
  assert.equal(left.blocks.filter((block) => block.type === "points").length, 0, "every point repeats a card: left to the cards");
  assert.deepEqual(cardTitles(left), ["渠道周会", "投资人同步"]);
});

/* ── fix 2: a stated count only adds cards ─────────────────────────── */

test("fix 2: a stated count adds the list's cards and keeps every card the model cited", async () => {
  const extra = Array.from({ length: 4 }, (_, index) => todo(A, `task:p${index}`, `事项 ${index + 1}`, { plannedDate: `2026-11-1${6 + index}` }));
  const stub = modelStub([[{ args: {}, name: "list_todos" }], [{ args: { language: "zh", refs: ["todo:task:p0", "todo:task:t42"], text: "你有 5 条还没完成的待办，最近的是事项 1。" }, name: "reply" }]]);
  const kit = kitOf(stub.fetchImplementation, { extra });
  const result = await runToolsTurn(kit.deps, kit.input("我有哪些还没完成的待办？"));
  const titles = cardTitles(result);
  assert.equal(titles.length, 5);
  assert.ok(titles.includes("事项 1") && titles.includes("给小林发修订报价"));
});

test("fix 2: no list when the model cites same-kind records outside it (HRD-014), nor for a count said on the side (HBD-013)", async () => {
  const extra = [
    todo(A, "task:q1", "发合同终稿", { dueAt: "2026-11-20T09:00:00.000Z" }),
    todo(A, "task:q2", "设备打包", { plannedDate: "2026-11-19" }),
    todo(A, "task:o1", "写初稿", { dueAt: "2026-11-06T09:00:00.000Z" }),
    todo(A, "task:o2", "回复邮件", { dueAt: "2026-11-08T09:00:00.000Z" }),
  ];
  const outside = modelStub([
    [{ args: { due_from: "2026-11-19", due_to: "2026-11-22" }, name: "list_todos" }, { args: { overdue: true }, name: "list_todos" }],
    [{ args: { language: "zh", refs: ["todo:task:q1", "todo:task:q2", "todo:task:o1", "todo:task:o2"], text: "这周还有哪些要交：这周还剩 2 件待办，另外有 2 件已经逾期。" }, name: "reply" }],
  ]);
  const kit = kitOf(outside.fetchImplementation, { extra });
  const result = await runToolsTurn(kit.deps, kit.input("这周还有哪些要交的"));
  assert.deepEqual(cardTitles(result).sort(), ["发合同终稿", "设备打包", "写初稿", "回复邮件"].sort(), "the model's four cards stay");
  const aside = modelStub([
    [{ args: { overdue: true }, name: "list_todos" }, { args: { text: "合同" }, name: "list_todos" }],
    [{ args: { language: "zh", refs: ["todo:task:q1"], text: "周五前要交的是发合同终稿。\n另外还有 2 条已逾期的待办。" }, name: "reply" }],
  ]);
  const kit2 = kitOf(aside.fetchImplementation, { extra });
  const side = await runToolsTurn(kit2.deps, kit2.input("这周有哪些要交的"));
  assert.deepEqual(cardTitles(side), ["发合同终稿"], "the count is not in the conclusion sentence");
});

/* ── fix 3: people_summary returns the newest interaction too ─────── */

test("fix 3: people_summary gives the newest interaction's content when it is not the newest note (HBE-010)", async () => {
  const world = smallWorld();
  world.records.push(
    memo(A, "note:m70", "田中来电：最快 1 月 5 日到岗，12 月 1 日前不回复就作废。", "2026-11-09T02:00:00.000Z", ["contact:c30"], { interaction: { actualContactIds: ["contact:c30"], channel: "phone", direction: "inbound", occurredOn: "2026-11-09", precision: "day" }, title: "田中来电" }),
    memo(A, "note:m71", "周会上顺带提到田中。", "2026-11-13T01:00:00.000Z", ["contact:c30"], { title: "周会笔记" }),
  );
  const result = await peopleSummary(turnOf("田中最近说了什么", world), { refs: ["contact:contact:c30"] });
  const person = (result.people as { latest_note: { title: string }; latest_interaction?: { body: string; ref: string; on: string } }[])[0];
  assert.equal(person.latest_note.title, "周会笔记");
  assert.equal(person.latest_interaction?.ref, "memo:note:m70");
  assert.match(person.latest_interaction!.body, /1 月 5 日到岗/u);
  assert.match(person.latest_interaction!.on, /^2026-11-09/u);
  // the same record as the newest note: given once
  const one = smallWorld();
  one.records.push(memo(A, "note:m72", "和田中通了电话。", "2026-11-14T01:00:00.000Z", ["contact:c30"], { interaction: { actualContactIds: ["contact:c30"], channel: "phone", direction: "mutual", occurredOn: "2026-11-14", precision: "day" } }));
  const single = await peopleSummary(turnOf("田中", one), { refs: ["contact:contact:c30"] });
  assert.equal((single.people as { latest_interaction?: unknown }[])[0].latest_interaction, undefined);
});

/* ── fix 4: the same proposal twice is on the card once ───────────── */

test("fix 4: an identical proposal in one turn is on the card once, and the function says it is already there (CON-010)", async () => {
  const turn = turnOf("加一个新联系人王强，是新的人");
  await proposeContact(turn, { ops: [{ action: "create", company: "星河科技", name: "王强", user_said_new: true }] });
  const again = await proposeContact(turn, { ops: [{ action: "create", company: "星河科技", name: "王强", user_said_new: true }] });
  assert.equal(turn.intents.length, 1);
  assert.equal(turn.proposed.length, 1);
  assert.deepEqual(again.already_on_card, ['new contact "王强"']);
  assert.equal(again.proposed_now, 0);
  // one call with the same item twice
  const both = turnOf("下周三下午三点和小林开会");
  const result = await proposeSchedule(both, { ops: [{ action: "create", starts: "2026-11-18 15:00", title: "和小林开会" }, { action: "create", starts: "2026-11-18 15:00", title: "和小林开会" }] });
  assert.equal(both.intents.length, 1);
  assert.equal(result.proposed_now, 1);
  // a different item still goes on the card
  const other = turnOf("加两个待办");
  await proposeTodo(other, { ops: [{ action: "create", title: "订会议室" }, { action: "create", title: "打印资料" }] });
  assert.equal(other.intents.length, 2);
});

/* ── fix 5: web_search's wording ──────────────────────────────────── */

test("fix 5: web_search says never translate or paraphrase the user's words, and has no example words; version tools@v5b", () => {
  const description = READ_TOOLS.find((tool) => tool.function.name === "web_search")!.function.description;
  assert.match(description, /exactly as they wrote them \(never translate or paraphrase them\)/u);
  assert.doesNotMatch(description, /such as role or official site/u);
  assert.match(description, /For a person in the user's records, search their company, not their name/u);
  assert.equal(TOOLS_PROMPT_VERSION, "tools@v5c");
});

/* ── fix 6: free or not, and the other kinds' counts ──────────────── */

test("fix 6: agenda with free_slots says whether the hours asked about hold anything (HBB-056)", async () => {
  const world = smallWorld();
  world.records.push(schedule(A, "personal:n1", "选品周会", "2026-11-19T11:00:00.000Z", { endsAt: "2026-11-19T11:45:00.000Z" }));
  const busy = await agenda(turnOf("am i free thursday night?", world), { free_slots: true, from: "2026-11-19", to: "2026-11-19", working_hours: "17:00-23:00" });
  assert.match(String(busy.free_answer), /^Not fully free: 1 item/u);
  const day = (busy.free_slots as { fully_free: boolean; in_these_hours: string }[])[0];
  assert.equal(day.fully_free, false);
  assert.match(day.in_these_hours, /20:00–20:45 选品周会/u);
  const free = await agenda(turnOf("周五晚上有空吗", world), { free_slots: true, from: "2026-11-20", to: "2026-11-20", working_hours: "18:00-23:00" });
  assert.match(String(free.free_answer), /^Free: nothing is on/u);
  assert.equal((free.free_slots as { fully_free: boolean }[])[0].fully_free, true);
});

test("fix 6: search_records limited to some kinds counts the matches of the other kinds, without reading them (HBD-114)", async () => {
  const world = smallWorld();
  world.records.push(schedule(A, "personal:r1", "季度复盘", "2026-11-19T02:00:00.000Z"), todo(A, "task:r2", "准备季度复盘材料", { plannedDate: "2026-11-18" }));
  const turn = turnOf("季度复盘前要准备什么", world);
  const result = await searchRecords(turn, { kinds: ["schedule"], text: "季度复盘" });
  assert.deepEqual(result.other_kinds_not_read, { todos: 1 });
  assert.equal(result.todos, undefined, "counted only, not read");
  assert.equal(turn.views.has("todo:task:r2"), false);
  const all = await searchRecords(turnOf("季度复盘", world), { text: "季度复盘" });
  assert.equal(all.other_kinds_not_read, undefined, "nothing left out");
});
