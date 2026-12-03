/**
 * v4a P2 — answer assembly, round 2:
 *   1. a list is kept whole or left out whole (never half of its points); its lead-in does not end on a colon;
 *   2. when the user asks Orbit to choose (pick / rank / recommend), the cards keep the model's order;
 *   3. records the text names exactly but the refs left out get cards;
 *   4. "pick N people": only the people get cards;
 *   5. a list that was not read to its end: code says "read N of M" (unless the answer says both numbers);
 *   6. the history shows the model its own full answer (not code's cut version) and the cards in their order.
 * Made-up records; zh / ja / en.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { ASKS_TO_CHOOSE, CHOOSE_PEOPLE, coverageLine, namedRecords, runToolsTurn } from "../../features/agent-v1/tools/loop";
import type { RecordView } from "../../features/agent-v1/domains/types";
import { A, memo, schedule, todo } from "./read-kit";
import { blocksInSync, kitOf, modelStub } from "./v3exit-kit";

const meetings = () => [schedule(A, "personal:s20", "供应商会议", "2026-11-19T05:00:00.000Z"), schedule(A, "personal:s21", "季度复盘", "2026-11-17T02:00:00.000Z")];
const agendaRead = [{ args: { from: "2026-11-16", to: "2026-11-22" }, name: "agenda" }];
const cardTitles = (result: { blocks: readonly unknown[] }) => ((result.blocks.find((block) => (block as { type: string }).type === "records") as { items: { title: string }[] } | undefined)?.items ?? []).map((item) => item.title);

/* ── 1. all or nothing ──────────────────────────────────────────────── */

test("zh: every point only repeats a card — the list is left to the cards and its lead-in ends with 。 not ：", async () => {
  const stub = modelStub([agendaRead, [{ args: { language: "zh", refs: ["schedule:personal:s20", "schedule:personal:s21"], text: "下周有两个会：\n- 供应商会议 11月19日（周四）14:00\n- 季度复盘 11月17日（周二）" }, name: "reply" }]]);
  const kit = kitOf(stub.fetchImplementation, { extra: meetings() });
  const result = await runToolsTurn(kit.deps, kit.input("下周有什么会"));
  assert.equal((result.blocks[0] as { text: string }).text, "下周有两个会。");
  assert.doesNotMatch(result.text, /[:：]\s*$/mu);
  assert.equal(result.blocks.filter((block) => block.type === "points").length, 0);
  assert.deepEqual(blocksInSync(result), []);
});

test("en: a list where one point adds something is kept whole", async () => {
  const stub = modelStub([agendaRead, [{ args: { language: "en", refs: ["schedule:personal:s20", "schedule:personal:s21"], text: "Two meetings next week.\n- 供应商会议 Thu Nov 19 14:00\n- 季度复盘 Tue Nov 17 — bring last quarter's numbers and the customer feedback." }, name: "reply" }]]);
  const kit = kitOf(stub.fetchImplementation, { extra: meetings() });
  const result = await runToolsTurn(kit.deps, kit.input("What meetings do I have next week?", undefined, "en"));
  const points = result.blocks.find((block) => block.type === "points") as { items: { text: string }[] } | undefined;
  assert.equal(points?.items.length, 2, "both points stay");
});

/* ── 2. the model's order when the user asked to choose ──────────────── */

for (const item of [
  { language: "zh", message: "帮我挑两个下周最重要的会" },
  { language: "ja", message: "来週の会議で優先すべきものを選んで" },
  { language: "en", message: "Rank my meetings next week by importance" },
]) {
  test(`${item.language}: asked to choose — the cards keep the model's order (${item.message})`, async () => {
    const stub = modelStub([agendaRead, [{ args: { language: item.language, refs: ["schedule:personal:s20", "schedule:personal:s21", "todo:task:t42"], text: item.language === "en" ? "The supplier meeting matters most, then the review." : item.language === "ja" ? "仕入先との会議が最優先、次が振り返りです。" : "最重要的是供应商会议，其次是季度复盘。" }, name: "reply" }]]);
    const kit = kitOf(stub.fetchImplementation, { extra: meetings() });
    const result = await runToolsTurn(kit.deps, kit.input(item.message, undefined, item.language));
    assert.deepEqual(cardTitles(result), ["供应商会议", "季度复盘", "给小林发修订报价"]);
  });
}

test("not asked to choose: a list of timed records is in time order", async () => {
  const stub = modelStub([agendaRead, [{ args: { language: "zh", refs: ["schedule:personal:s20", "schedule:personal:s21", "todo:task:t42"], text: "下周有两个会和一条待办。" }, name: "reply" }]]);
  const kit = kitOf(stub.fetchImplementation, { extra: meetings() });
  const result = await runToolsTurn(kit.deps, kit.input("下周有什么安排"));
  assert.deepEqual(cardTitles(result), ["季度复盘", "给小林发修订报价", "供应商会议"]);
});

test("choose words (zh / ja / en) and people words", () => {
  for (const text of ["挑三个人", "推荐几个活动", "おすすめのイベントは？", "誰を優先すべき？", "Pick 3 people to meet", "What's the best event?"]) assert.ok(ASKS_TO_CHOOSE.test(text), text);
  for (const text of ["下周有什么会", "来週の予定は？", "What do I have next week?"]) assert.ok(!ASKS_TO_CHOOSE.test(text), text);
  for (const text of ["挑三个人", "推荐两位", "东京做零售的联系人里，挑三个最适合聊柴烧器物的人。", "誰に会うべき？", "来週会うべき人を2人選んで", "Pick 3 people", "who should I meet"]) assert.ok(CHOOSE_PEOPLE.test(text), text);
  for (const text of ["推荐几个活动", "从这五场里挑三场，优先周末上午", "推荐几个活动，能认识做投资的人"]) assert.ok(!CHOOSE_PEOPLE.test(text), text);
});

/* ── 3. records named in the text ─────────────────────────────────────── */

for (const item of [
  { language: "zh", text: "下周有供应商会议、季度复盘和产品评审三个会。" },
  { language: "ja", text: "来週は「供应商会议」「季度复盘」「产品评审」があります。" },
  { language: "en", text: "Next week you have 供应商会议, 季度复盘 and 产品评审." },
]) {
  // v5a (fix 4): only when the text names three or more records of one kind (a list it wrote out)
  test(`${item.language}: records named exactly in the text get cards although refs left them out`, async () => {
    const stub = modelStub([agendaRead, [{ args: { language: item.language, refs: [], text: item.text }, name: "reply" }]]);
    const kit = kitOf(stub.fetchImplementation, { extra: [...meetings(), schedule(A, "personal:s22", "产品评审", "2026-11-18T05:00:00.000Z")] });
    const result = await runToolsTurn(kit.deps, kit.input("下周有什么会", undefined, item.language));
    assert.deepEqual(cardTitles(result).sort(), ["季度复盘", "供应商会议", "产品评审"].sort());
  });
}

test("namedRecords: one name for two records is left alone; a short name inside a longer one does not count; not twice", () => {
  const view = (ref: string, kind: RecordView["kind"], title: string): [string, RecordView] => [ref, { fields: kind === "contact" ? { displayName: title } : { title }, id: ref.split(":").slice(1).join(":"), kind, ref, updatedAt: "", version: "1" } as RecordView];
  const views = new Map([view("todo:a", "todo", "周会"), view("todo:b", "todo", "周会"), view("schedule:c", "schedule", "供应商周会"), view("contact:d", "contact", "李薇"), view("contact:e", "contact", "Ann"), view("memo:f", "memo", "客户访谈")]);
  assert.deepEqual(namedRecords(views, "供应商周会和周会都在下周，李薇也会来。Ann 也在，客户访谈另说。", []), ["schedule:c", "contact:d"]);
  assert.deepEqual(namedRecords(views, "李薇也会来。", ["contact:d"]), []);
});

test("asked to choose: records the text names but the refs left out (the ones not chosen) get no card", async () => {
  const stub = modelStub([agendaRead, [{ args: { language: "zh", refs: ["schedule:personal:s20"], text: "选供应商会议。季度复盘是内部会，这次不选。" }, name: "reply" }]]);
  const kit = kitOf(stub.fetchImplementation, { extra: meetings() });
  const result = await runToolsTurn(kit.deps, kit.input("从下周的会里挑一个最重要的"));
  assert.deepEqual(cardTitles(result), ["供应商会议"]);
});

/* ── 4. pick N people: only people cards ──────────────────────────────── */

for (const item of [
  { language: "zh", message: "挑两个人我下周该见" },
  { language: "ja", message: "来週会うべき人を2人選んで" },
  { language: "en", message: "Pick 2 people I should meet next week" },
]) {
  test(`${item.language}: picking people — only the people get cards (${item.message})`, async () => {
    const stub = modelStub([[{ args: {}, name: "list_contacts" }], agendaRead, [{ args: { language: item.language, refs: ["contact:contact:c17", "schedule:personal:s20", "contact:contact:c30"], text: item.language === "en" ? "Kobayashi and Tanaka: both have open matters; the supplier meeting is a good moment." : "小林健和田中浩，都有待跟进的事；供应商会议那天正好。" }, name: "reply" }]]);
    const kit = kitOf(stub.fetchImplementation, { extra: meetings() });
    const result = await runToolsTurn(kit.deps, kit.input(item.message, undefined, item.language));
    assert.deepEqual(cardTitles(result), ["小林健", "田中浩"]);
    assert.ok(!result.sourceRefs.includes("schedule:personal:s20"));
  });
}

/* ── 5. read N of M ────────────────────────────────────────────────────── */

const manyNotes = () => Array.from({ length: 30 }, (_, index) => memo(A, `note:n${String(index).padStart(2, "0")}`, `第 ${index} 次和小林谈报价`, new Date(Date.UTC(2026, 9, 1 + index)).toISOString(), ["contact:c17"], { title: `报价沟通 ${index}` }));

for (const item of [
  { language: "zh", want: /以上根据共 32 条中读到的 15 条，其余没有读。/u },
  { language: "ja", want: /全 32 件のうち 15 件を読んだうえでの回答です/u },
  { language: "en", want: /This is based on 15 of the 32 records; the rest were not read\./u },
] as const) {
  test(`${item.language}: cited records from a list not read to its end — code says how many were read`, async () => {
    const stub = modelStub([[{ args: { contact: "contact:contact:c17", limit: 15 }, name: "list_notes" }], [{ args: { language: item.language, refs: ["memo:note:n29", "memo:note:n28"], text: item.language === "en" ? "Your latest talks with Kobayashi were about the quote." : item.language === "ja" ? "小林さんとは最近ずっと見積もりの話です。" : "最近和小林一直在谈报价。" }, name: "reply" }]]);
    const kit = kitOf(stub.fetchImplementation, { extra: manyNotes() });
    const result = await runToolsTurn(kit.deps, kit.input("我和小林聊过什么", undefined, item.language));
    assert.match(result.text, item.want);
    assert.deepEqual(blocksInSync(result), []);
  });
}

test("coverageLine: no line when the answer gives both numbers, when the list was read whole, or for a count only", () => {
  const reads = [{ args: { contact: "c" }, name: "list_notes", refs: ["memo:a", "memo:b"], returned: 15, total: 32 }];
  assert.equal(coverageLine(reads, ["memo:a"], "32 条笔记里读了 15 条。", "zh"), null);
  assert.equal(coverageLine([{ ...reads[0], returned: 32 }], ["memo:a"], "x", "zh"), null);
  assert.equal(coverageLine(reads, ["memo:z"], "x", "zh"), null, "the answer shows none of that list's records");
  // two pages of one listing add up
  const pages = [reads[0], { args: { contact: "c", cursor: "next" }, name: "list_notes", refs: ["memo:c"], returned: 15, total: 32 }];
  assert.equal(coverageLine(pages, ["memo:c"], "x", "zh"), "以上根据共 32 条中读到的 30 条，其余没有读。");
});

/* ── 6. the history holds the model's own full answer ─────────────────── */

test("the next turn sees the earlier answer as the model wrote it (with the points code left to the cards) and the cards in order", async () => {
  const history: { role: "user" | "assistant"; text: string; createdAt: string; id?: string }[] = [];
  const one = modelStub([agendaRead, [{ args: { language: "zh", refs: ["schedule:personal:s20", "schedule:personal:s21"], text: "下周有两个会：\n- 供应商会议 11月19日（周四）14:00\n- 季度复盘 11月17日（周二）" }, name: "reply" }]]);
  const kit = kitOf(one.fetchImplementation, { extra: [...meetings(), todo(A, "task:t60", "整理复盘材料", { plannedDate: "2026-11-16" })] });
  kit.deps.loadMessages = async () => [...history];
  history.push({ createdAt: "2026-11-15T01:00:00.000Z", role: "user", text: "下周有什么会" });
  const first = await runToolsTurn(kit.deps, kit.input("下周有什么会", "agreq_h1"));
  assert.doesNotMatch(first.text, /- 供应商会议 11月19日/u, "the delivered answer left the points to the cards");
  history.push({ createdAt: "2026-11-15T01:00:05.000Z", id: "assistant:agreq_h1", role: "assistant", text: first.text });
  const two = modelStub([[{ args: { language: "zh", text: "供应商会议在周四。" }, name: "reply" }]]);
  kit.deps.fetchImplementation = two.fetchImplementation;
  history.push({ createdAt: "2026-11-15T01:01:00.000Z", role: "user", text: "供应商会议是哪天" });
  await runToolsTurn(kit.deps, kit.input("供应商会议是哪天", "agreq_h2"));
  const earlier = two.bodies[0].messages.find((message) => message.role === "assistant");
  assert.equal(earlier?.content, "下周有两个会：\n・供应商会议 11月19日（周四）14:00\n・季度复盘 11月17日（周二）");
  const note = String(two.bodies[0].messages.filter((message) => message.role === "user").at(-1)!.content);
  assert.match(note, /cards shown under it: 季度复盘[^;]*; 供应商会议/u, "the cards in the order shown");
});
