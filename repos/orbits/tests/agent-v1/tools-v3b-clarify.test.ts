/**
 * v3b (3) — a needed clarification stays a question. The reply's ask says what it is (ask.kind): "clarify" (the request
 * has two or more readings or targets that lead to different answers or actions, and the options are those readings)
 * waits for the user, with its options; "offer" (more help the user did not ask for) is a plain sentence. Without a
 * kind, code decides: options that are different records, or alternatives with their own keys, are readings to choose
 * between; plain labels with no keys are an offer. Things left unsettled (a held item) keep their question whatever
 * the kind says. Made-up requests; zh / ja / en.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { runToolsTurn } from "../../features/agent-v1/tools/loop";
import { systemPromptParts } from "../../features/agent-v1/tools/prompt";
import { REPLY } from "../../features/agent-v1/tools/registry";
import { A, contact } from "./read-kit";
import { kitOf, modelStub } from "./v3exit-kit";

const clarifications = [
  { language: "zh", message: "把周岚那件事处理一下", text: "周岚有两件事还开着。", ask: { kind: "clarify", options: [{ label: "寄样品" }, { label: "确认报价" }], question: "你指的是哪一件？" } },
  { language: "ja", message: "森さんの件、対応しておいて", text: "森さんの件は二つあります。", ask: { kind: "clarify", options: [{ label: "見積もりの再送" }, { label: "打ち合わせの日程" }], question: "どちらの件ですか？" } },
  { language: "en", message: "Can you sort out the Ito thing?", text: "There are two open matters with Ito.", ask: { kind: "clarify", options: [{ label: "The sample shipment" }, { label: "The price check" }], question: "Which one do you mean?" } },
] as const;

for (const item of clarifications) {
  test(`${item.language}: a clarification (kind clarify, options = readings) waits for the user with its options`, async () => {
    const stub = modelStub([[{ args: { ask: item.ask, language: item.language, text: item.text }, name: "reply" }]]);
    const kit = kitOf(stub.fetchImplementation);
    const result = await runToolsTurn(kit.deps, kit.input(item.message, undefined, item.language));
    assert.equal(result.status, "waiting_user");
    assert.equal(result.partResults[0].status, "awaiting_clarification");
    assert.deepEqual(result.clarifications[0].options.map((option) => option.label), item.ask.options.map((option) => option.label));
    assert.ok(result.text.endsWith(item.ask.question));
    assert.equal((await kit.deps.sessionState.get(A, "session:a"))?.pendingQuestion?.options.length, 2, "a typed answer next turn is matched against these options");
  });
}

test("a clarification confirming one reading (yes / no) stays a question when the model says clarify", async () => {
  const stub = modelStub([[{ args: { ask: { kind: "clarify", options: [{ label: "是" }, { label: "不是" }], question: "你说的是寄样品那件事吗？" }, language: "zh", text: "周岚最近只有寄样品还没办完。" }, name: "reply" }]]);
  const kit = kitOf(stub.fetchImplementation);
  const result = await runToolsTurn(kit.deps, kit.input("周岚那个弄一下"));
  assert.equal(result.status, "waiting_user");
  assert.equal(result.clarifications[0].options.length, 2);
});

test("kind offer: said as a sentence even when its options carry keys", async () => {
  const stub = modelStub([[{ args: { ask: { kind: "offer", options: [{ id: "draft_mail", label: "起草邮件" }, { id: "add_todo", label: "加个待办" }], question: "要我接着起草邮件或加个待办吗？" }, language: "zh", text: "周岚的样品已经寄出。" }, name: "reply" }]]);
  const kit = kitOf(stub.fetchImplementation);
  const result = await runToolsTurn(kit.deps, kit.input("周岚的样品寄了吗"));
  assert.equal(result.status, "completed");
  assert.deepEqual(result.clarifications, []);
  assert.ok(result.text.endsWith("要我接着起草邮件或加个待办吗？"));
});

test("no kind: alternatives with their own keys are readings to choose between (a question)", async () => {
  const stub = modelStub([[{ args: { ask: { options: [{ id: "reading_shipment", label: "寄样品" }, { id: "reading_quote", label: "确认报价" }], question: "是哪一件？" }, language: "zh", text: "周岚有两件事。" }, name: "reply" }]]);
  const kit = kitOf(stub.fetchImplementation);
  const result = await runToolsTurn(kit.deps, kit.input("周岚那件事"));
  assert.equal(result.status, "waiting_user");
  assert.deepEqual(result.clarifications[0].options.map((option) => option.optionId), ["reading_shipment", "reading_quote"]);
});

test("no kind, plain labels without keys: an offer (a sentence), as before", async () => {
  const stub = modelStub([[{ args: { ask: { options: [{ label: "看日程" }, { label: "看笔记" }], question: "要不要我再看看她的日程或笔记？" }, language: "zh", text: "周岚这周没有待办。" }, name: "reply" }]]);
  const kit = kitOf(stub.fetchImplementation);
  const result = await runToolsTurn(kit.deps, kit.input("周岚这周忙吗"));
  assert.equal(result.status, "completed");
  assert.deepEqual(result.clarifications, []);
});

for (const item of [
  { language: "zh", ask: "你说的那件事是指哪一项？", sentence: false },
  { language: "ja", ask: "どちらの件のことですか？", sentence: false },
  { language: "en", ask: "Which one did you mean?", sentence: false },
  { language: "zh", ask: "要不要我把哪一项改个日期？", sentence: true },
  { language: "en", ask: "Want me to check which of them is due first?", sentence: true },
] as const) {
  test(`no kind, a question ${item.sentence ? "offering help (even with 'which')" : "asking which one is meant"} (${item.language}): ${item.sentence ? "a sentence" : "stays a question"}`, async () => {
    const stub = modelStub([[{ args: { ask: item.ask, language: item.language, text: item.language === "en" ? "There are two open matters." : item.language === "ja" ? "件は二つあります。" : "有两件事还开着。" }, name: "reply" }]]);
    const kit = kitOf(stub.fetchImplementation);
    const result = await runToolsTurn(kit.deps, kit.input("那件事处理一下", undefined, item.language));
    assert.equal(result.status, item.sentence ? "completed" : "waiting_user");
    assert.ok(result.text.endsWith(item.ask));
  });
}

test("the rules say a choice the user asked the assistant to make is not a clarification", () => {
  const { fixed } = systemPromptParts({ locale: "zh", now: "2026-11-15T01:00:00.000Z", state: "", timeZone: "Asia/Tokyo" });
  assert.match(fixed, /A choice the user asked you to make \(pick, rank, recommend\) is not a clarification/u);
});

test("a held item keeps code's question even when the reply's ask says offer", async () => {
  const stub = modelStub([
    [{ args: { ops: [{ action: "create", company: "青石物流", name: "周岚" }] }, name: "propose_contact" }],
    [{ args: { ask: { kind: "offer", question: "还需要别的吗？" }, language: "zh", text: "先确认一下是不是同一个人。" }, name: "reply" }],
  ]);
  const kit = kitOf(stub.fetchImplementation, { extra: [contact(A, "contact:z01", "周岚", { organization: "青石物流" })] });
  const result = await runToolsTurn(kit.deps, kit.input("新增联系人周岚，青石物流"));
  assert.equal(result.status, "waiting_user");
  assert.ok(result.clarifications[0].options.length >= 2);
});

test("the reply schema and the rules tell the model about ask.kind", () => {
  const ask = (REPLY.function.parameters as { properties: { ask: { anyOf: { properties?: Record<string, unknown>; required?: string[] }[] } } }).properties.ask;
  const shape = ask.anyOf.find((item) => item.properties)!;
  assert.ok(shape.properties && "kind" in shape.properties);
  assert.ok(shape.required?.includes("kind"));
  const { fixed } = systemPromptParts({ locale: "zh", now: "2026-11-15T01:00:00.000Z", state: "", timeZone: "Asia/Tokyo" });
  assert.match(fixed, /ask\.kind clarify/u);
  assert.match(fixed, /ask\.kind offer/u);
});
