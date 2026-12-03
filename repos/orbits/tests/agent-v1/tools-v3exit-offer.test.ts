/**
 * v3 exit (round 2, item C) — an offer is not a question: the reply's own ask stays a question (waiting, with options)
 * only when the turn left something unsettled — a held item, people left among candidates, a proposal that failed, a
 * choice between records, or a choice between alternatives in a turn that proposed changes. Otherwise it is said as a
 * plain sentence at the end of the answer, with no waiting state.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { runToolsTurn } from "../../features/agent-v1/tools/loop";
import { contact } from "./read-kit";
import { A } from "./read-kit";
import { kitOf, modelStub } from "./v3exit-kit";

const offers = [
  { ask: "还需要我帮你查别的吗？", language: "zh", message: "小林最近怎么样", text: "小林最近在谈报价。" },
  { ask: { options: [{ label: "はい" }, { label: "いいえ" }], question: "リマインダーも追加しますか？" }, language: "ja", message: "小林さんの最近の様子は？", text: "小林さんは見積もりの話を進めています。" },
  { ask: { options: [{ label: "Yes" }, { label: "No thanks" }], question: "Want me to draft a follow-up e-mail?" }, language: "en", message: "How is Kobayashi doing?", text: "Kobayashi is working through the quote." },
  { ask: { options: [{ label: "查待办" }, { label: "查日程" }] , question: "要不要我接着看看他的待办或日程？" }, language: "zh", message: "小林的笔记", text: "小林有两篇笔记。" },
] as const;

for (const offer of offers) {
  test(`an offer (${offer.language}: ${typeof offer.ask === "string" ? offer.ask : offer.ask.question}) is a plain sentence at the end — no waiting state`, async () => {
    const stub = modelStub([[{ args: { contact: "contact:contact:c17" }, name: "list_notes" }], [{ args: { ask: offer.ask, language: offer.language, refs: ["memo:note:m31"], text: offer.text }, name: "reply" }]]);
    const kit = kitOf(stub.fetchImplementation);
    const result = await runToolsTurn(kit.deps, kit.input(offer.message, undefined, offer.language));
    const question = typeof offer.ask === "string" ? offer.ask : offer.ask.question;
    assert.equal(result.status, "completed");
    assert.deepEqual(result.clarifications, []);
    assert.equal(result.partResults[0].status, "answered");
    assert.ok(result.text.endsWith(question), "the offer is the answer's last sentence");
    assert.equal(result.blocks.at(-1)!.type, "paragraph");
    assert.equal((await kit.deps.sessionState.get(A, "session:a"))?.pendingQuestion ?? null, null, "nothing waits for a typed answer");
  });
}

test("a held item keeps its question (code's own, with options), whatever the reply's ask says", async () => {
  const stub = modelStub([
    [{ args: { ops: [{ action: "create", company: "北辰软件", name: "小林健" }] }, name: "propose_contact" }],
    [{ args: { ask: "还需要别的吗？", language: "zh", text: "先确认一下是不是同一个人。" }, name: "reply" }],
  ]);
  const kit = kitOf(stub.fetchImplementation);
  const result = await runToolsTurn(kit.deps, kit.input("新增联系人小林健，北辰软件"));
  assert.equal(result.status, "waiting_user");
  assert.ok(result.clarifications[0].options.length >= 2);
});

test("a choice between records (two people of the same name read this turn): the question stays a question", async () => {
  const stub = modelStub([
    [{ args: { text: "小林" }, name: "list_contacts" }],
    [{ args: { ask: { options: [{ label: "小林健", ref: "contact:contact:c17" }, { label: "小林美咲", ref: "contact:contact:c18" }], question: "是哪位小林？" }, language: "zh", text: "有两位小林。" }, name: "reply" }],
  ]);
  const kit = kitOf(stub.fetchImplementation, { extra: [contact(A, "contact:c18", "小林美咲", { organization: "青叶设计" })] });
  const result = await runToolsTurn(kit.deps, kit.input("小林的情况"));
  assert.equal(result.status, "waiting_user");
  assert.equal(result.clarifications[0].options.length, 2);
});

test("a turn that proposed a change: a choice between alternatives stays a question (the settled item still on the card)", async () => {
  const stub = modelStub([
    [{ args: { ops: [{ action: "create", planned_day: "2026-11-20", title: "订会议室" }] }, name: "propose_todo" }],
    [{ args: { ask: { options: [{ label: "上午" }, { label: "下午" }], question: "和田中的会定在上午还是下午？" }, language: "zh", text: "订会议室的待办放在确认卡上了。" }, name: "reply" }],
  ]);
  const kit = kitOf(stub.fetchImplementation);
  const result = await runToolsTurn(kit.deps, kit.input("周五订会议室，再约田中开个会"));
  assert.equal(result.status, "waiting_user");
  assert.equal(result.clarifications[0].options.length, 2);
  assert.equal(kit.frozen.length, 1);
});

test("a turn that proposed a change: a yes / no offer is still only a sentence (the card waits, not a question)", async () => {
  const stub = modelStub([
    [{ args: { ops: [{ action: "create", planned_day: "2026-11-20", title: "订会议室" }] }, name: "propose_todo" }],
    [{ args: { ask: { options: [{ label: "要" }, { label: "不用" }], question: "要不要再加个提醒？" }, language: "zh", text: "订会议室的待办放在确认卡上了。" }, name: "reply" }],
  ]);
  const kit = kitOf(stub.fetchImplementation);
  const result = await runToolsTurn(kit.deps, kit.input("周五订会议室"));
  assert.deepEqual(result.clarifications, []);
  assert.equal(kit.frozen.length, 1);
  assert.match(result.text, /要不要再加个提醒？/u);
});

test("ask_user (nothing answered yet) is never turned into a sentence", async () => {
  const stub = modelStub([[{ args: { question: "你想查哪一周？" }, name: "ask_user" }]]);
  const kit = kitOf(stub.fetchImplementation);
  const result = await runToolsTurn(kit.deps, kit.input("帮我看看那周"));
  assert.equal(result.status, "waiting_user");
  assert.equal(result.partResults[0].status, "awaiting_clarification");
});
