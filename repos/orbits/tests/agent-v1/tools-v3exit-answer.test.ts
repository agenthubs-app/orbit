/**
 * v3 exit (round 2, item I; R7) — the answer is assembled by code: the model writes the text and names the records it
 * talks about (refs); code puts ONE lead sentence first, makes the cards (time order for a list, right after the lead
 * when there are three or more; five shown, "还有 N 条" for the rest), leaves out lines that only repeat a card, keeps
 * the blocks and the text in sync, and still runs the citation and number checks on the assembled answer. Refs seen
 * earlier in the conversation or inside this turn's results are citable after the ownership check.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { inTimeOrder, leadSentence, runToolsTurn } from "../../features/agent-v1/tools/loop";
import { A, B, contact, memo, schedule, todo } from "./read-kit";
import { blocksInSync, kitOf, modelStub } from "./v3exit-kit";

test("leadSentence: the first sentence (zh / ja / en); quotes and brackets kept whole; a greeting runs on", () => {
  assert.deepEqual(leadSentence("下周有 3 个日程。周三那场和待办撞了。"), ["下周有 3 个日程。", "周三那场和待办撞了。"]);
  assert.deepEqual(leadSentence("田中さんは「来週。」と言っていました。詳細は以下です。"), ["田中さんは「来週。」と言っていました。", "詳細は以下です。"]);
  assert.deepEqual(leadSentence("You have 2 open to-dos, e.g. the quote. Both are due soon."), ["You have 2 open to-dos, e.g. the quote.", "Both are due soon."]);
  assert.deepEqual(leadSentence("你好！我可以帮你查人脉。"), ["你好！我可以帮你查人脉。", ""]);
  assert.deepEqual(leadSentence("只有一句"), ["只有一句", ""]);
});

test("inTimeOrder: records with a time in time order among their own places; people and notes keep theirs", () => {
  const views = new Map<string, never>([
    ["schedule:a", { fields: { startsAt: "2026-11-20T01:00:00.000Z" }, id: "a", kind: "schedule", ref: "schedule:a" } as never],
    ["todo:b", { fields: { plannedDate: "2026-11-17" }, id: "b", kind: "todo", ref: "todo:b" } as never],
    ["contact:c", { fields: { displayName: "x" }, id: "c", kind: "contact", ref: "contact:c" } as never],
    ["todo:d", { fields: { dueAt: "2026-11-18T09:00:00.000Z" }, id: "d", kind: "todo", ref: "todo:d" } as never],
  ]);
  assert.deepEqual(inTimeOrder(["schedule:a", "contact:c", "todo:b", "todo:d"], views), ["todo:b", "contact:c", "todo:d", "schedule:a"]);
});

test("a list answer (zh): the lead first, then the cards in time order, then the rest; a list with a line that adds something is kept whole (v4a)", async () => {
  const extra = [schedule(A, "personal:s20", "供应商会议", "2026-11-19T05:00:00.000Z"), schedule(A, "personal:s21", "季度复盘", "2026-11-17T02:00:00.000Z"), todo(A, "task:t50", "准备复盘材料", { plannedDate: "2026-11-16" })];
  const stub = modelStub([
    [{ args: { from: "2026-11-16", to: "2026-11-22" }, name: "agenda" }],
    [{ args: { language: "zh", refs: ["schedule:personal:s20", "schedule:personal:s21", "todo:task:t50"], text: "下周有两个会和一条待办。\n- 供应商会议 11月19日（周四）14:00\n- 季度复盘 11月17日（周二）\n- 准备复盘材料：复盘前一天要把上季度数字整理好，别忘了带上客户反馈。" }, name: "reply" }],
  ]);
  const kit = kitOf(stub.fetchImplementation, { extra });
  const result = await runToolsTurn(kit.deps, kit.input("下周有什么"));
  assert.equal(result.blocks[0].type, "conclusion");
  assert.equal((result.blocks[0] as { text: string }).text, "下周有两个会和一条待办。");
  assert.equal(result.blocks[1].type, "records", "a list: the cards right after the lead");
  const titles = (result.blocks[1] as unknown as { items: { title: string }[] }).items.map((item) => item.title);
  assert.deepEqual(titles, ["准备复盘材料", "季度复盘", "供应商会议"], "time order");
  // v4a (P2), again in v5b (fix 1): all or nothing — two of the three points only repeat a card, one adds something: the list stays whole
  assert.match(result.text, /・供应商会议 11月19日（周四）14:00\n・季度复盘 11月17日（周二）\n/u);
  assert.match(result.text, /复盘前一天要把上季度数字整理好/u, "a line that adds something is kept");
  assert.deepEqual(blocksInSync(result), []);
});

test("one or two records (ja / en): the text first, the cards last", async () => {
  for (const [language, text] of [["ja", "小林さんとは11月12日に見積もりの話をしました。実施費を分けたいそうです。"], ["en", "You last discussed the quote with Kobayashi on Nov 12. He wants the setup fee listed separately."]] as const) {
    const stub = modelStub([[{ args: { contact: "contact:contact:c17" }, name: "list_notes" }], [{ args: { language, refs: ["memo:note:m31"], text }, name: "reply" }]]);
    const kit = kitOf(stub.fetchImplementation);
    const result = await runToolsTurn(kit.deps, kit.input(language === "ja" ? "小林さんと最後に話したのは？" : "When did I last talk to Kobayashi?", undefined, language));
    assert.deepEqual(result.blocks.map((block) => block.type), ["conclusion", "paragraph", "records"], language);
    assert.deepEqual(blocksInSync(result), [], language);
  }
});

test("more than five cards: five shown, the rest behind 还有 N 条", async () => {
  const extra = Array.from({ length: 8 }, (_, index) => todo(A, `task:x${index}`, `跟进事项 ${index + 1}`, { plannedDate: `2026-11-${String(16 + index).padStart(2, "0")}` }));
  const stub = modelStub([[{ args: {}, name: "list_todos" }], [{ args: { language: "zh", refs: extra.map((item) => `todo:${item.id}`), text: "你有 9 条未完成的待办，下周每天都有。" }, name: "reply" }]]);
  const kit = kitOf(stub.fetchImplementation, { extra });
  const result = await runToolsTurn(kit.deps, kit.input("我有哪些待办"));
  const records = result.blocks.find((block) => block.type === "records") as unknown as { shown: number; items: unknown[]; moreLabel?: string };
  // v5a: "9 条" is the list read (8 + the world's own to-do): all 9 are its cards
  assert.equal(records.items.length, 9);
  assert.equal(records.shown, 5);
  assert.equal(records.moreLabel, "还有 4 条");
});

test("citations: refs inside this turn's results and from earlier turns are citable after the ownership check; another account's never", async () => {
  const stub = modelStub([[{ args: { contact: "contact:contact:c17" }, name: "list_notes" }], [{ args: { language: "zh", refs: ["contact:contact:c17", "contact:contact:cb1", "todo:task:tb1"], text: "这两篇笔记都关于小林健。" }, name: "reply" }]]);
  const kit = kitOf(stub.fetchImplementation);
  const result = await runToolsTurn(kit.deps, kit.input("小林的笔记"));
  assert.deepEqual(result.sourceRefs, ["contact:contact:c17"], "the contact named in the notes' results is a card; B's records are not");
  assert.doesNotMatch(JSON.stringify(result.blocks), /小林诚|给小林诚回电/u);
});

test("the number check runs on the assembled answer: a wrong total in text is sent back once", async () => {
  const stub = modelStub([
    [{ args: { count_only: true }, name: "list_contacts" }],
    [{ args: { language: "zh", text: "你一共有 57 位联系人。" }, name: "reply" }],
    [{ args: { language: "zh", text: "你一共有 2 位联系人。" }, name: "reply" }],
  ]);
  const kit = kitOf(stub.fetchImplementation);
  const result = await runToolsTurn(kit.deps, kit.input("我有几个联系人"));
  assert.equal(stub.bodies.length, 3);
  assert.doesNotMatch(result.text, /57/u);
});

test("the older blocks shape still works: conclusion first wherever it was, points kept, records as cards", async () => {
  const stub = modelStub([[{ args: { contact: "contact:contact:c17" }, name: "list_notes" }], [{ args: { blocks: [{ items: [{ head: "报价", text: "实施费单列" }, { head: "审核", text: "小陈在审核" }], type: "points" }, { refs: ["memo:note:m31", "memo:note:m32"], type: "records" }, { text: "小林在等修订报价。", type: "conclusion" }], language: "zh" }, name: "reply" }]]);
  const kit = kitOf(stub.fetchImplementation);
  const result = await runToolsTurn(kit.deps, kit.input("小林那边进展"));
  assert.deepEqual(result.blocks.map((block) => block.type), ["conclusion", "points", "records"]);
  assert.deepEqual(blocksInSync(result), []);
});

test("the records of other accounts in the world never become cards, even written inline in the text", async () => {
  const stub = modelStub([[{ args: { contact: "contact:contact:c17" }, name: "list_notes" }], [{ args: { language: "en", text: "Also see memo:note:mb1 and contact:contact:cb1." }, name: "reply" }]]);
  const kit = kitOf(stub.fetchImplementation, { extra: [memo(B, "note:mb2", "x", "2026-11-12T01:00:00.000Z"), contact(B, "contact:cb2", "Other")] });
  const result = await runToolsTurn(kit.deps, kit.input("Kobayashi's notes"));
  assert.deepEqual(result.sourceRefs, []);
  assert.doesNotMatch(result.text, /mb1|cb1/u);
});
