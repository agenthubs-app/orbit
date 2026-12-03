/**
 * v2 core — answer and question in one turn: reply may carry one `ask`; the settled items still go on the card unless
 * an item touches a record the question offers; a held item's question and options are built by code (with refs);
 * a typed answer next turn that matches one option is taken like a click. Still one exit (deliver).
 */
import assert from "node:assert/strict";
import test from "node:test";

import type { CardOperationIntent } from "../../features/agent/runtime/card-operations";
import { runToolsTurn, typedOption } from "../../features/agent-v1/tools/loop";
import { graphKit, recordAccessOf } from "./graph-kit";
import { A, contact, smallWorld } from "./read-kit";

type Call = { name: string; args: Record<string, unknown> };
const NOW = "2026-11-15T01:00:00.000Z";

function toolStub(steps: Call[][]) {
  process.env.DEEPSEEK_API_KEY ??= "test-key-not-real";
  const bodies: { messages: { role: string; content: string | null }[] }[] = [];
  const fetchImplementation = (async (_url: unknown, init?: RequestInit) => {
    const index = bodies.length;
    bodies.push(JSON.parse(String(init?.body ?? "{}")) as (typeof bodies)[number]);
    const step = steps[index];
    if (!step) throw new Error(`unexpected model call #${index + 1}`);
    const calls = step.map((call, n) => ({ function: { arguments: JSON.stringify(call.args), name: call.name }, id: `c${index}_${n}`, type: "function" }));
    return new Response(JSON.stringify({ choices: [{ finish_reason: "stop", index: 0, message: { content: "", role: "assistant", tool_calls: calls } }], usage: { completion_tokens: 1, prompt_tokens: 1 } }), { status: 200 });
  }) as typeof fetch;
  return { bodies, fetchImplementation };
}

function kitOf(fetchImplementation: typeof fetch, extra: ReturnType<typeof contact>[] = []) {
  const world = smallWorld();
  world.records.push(...extra);
  const kit = graphKit(fetchImplementation, { now: NOW, records: recordAccessOf(world) });
  const frozen: CardOperationIntent[][] = [];
  kit.deps.cards = {
    async freeze(input) {
      frozen.push([...input.intents]);
      return { actionId: "card-1", operations: input.intents.map((intent, index) => ({ after: {}, capability: intent.capability, operationId: `op-${index}`, status: "pending", text: `item ${index + 1}` })), payloadHash: "h", revision: 1, revisions: [], status: "awaiting_confirmation", summary: "", title: "1 项", updatedAt: NOW } as never;
    },
  };
  const input = (message: string, requestId = `agreq_${Math.random().toString(16).slice(2)}`) => ({ actorId: A, cardPrepared: false, locale: "zh", message, references: [], requestId, sessionId: "session:a" }) as never;
  return { ...kit, frozen, input };
}

test("typedOption: the exact label, the one option holding the words, a position; none or several: null", () => {
  const options = [{ label: "小林健（北辰软件）", ref: "contact:contact:c17" }, { label: "小林美咲（青叶设计）", ref: "contact:contact:c18" }, { id: "create_new", label: "都不是，新建一位" }];
  assert.equal(typedOption("小林健（北辰软件）", options)?.ref, "contact:contact:c17");
  assert.equal(typedOption("青叶设计那位", options), null, "words around the label are not the label");
  assert.equal(typedOption("美咲", options)?.ref, "contact:contact:c18");
  assert.equal(typedOption("新建一位", options)?.id, "create_new");
  assert.equal(typedOption("第二个", options)?.ref, "contact:contact:c18");
  assert.equal(typedOption("2", options)?.ref, "contact:contact:c18");
  assert.equal(typedOption("小林", options), null, "two options hold it");
  assert.equal(typedOption("今天天气怎么样", options), null);
});

test("reply with ask: the answered part, the question, and a card for the settled item", async () => {
  const stub = toolStub([
    [{ args: { ops: [{ action: "create", planned_day: "2026-11-20", title: "订会议室" }] }, name: "propose_todo" }],
    [{ args: { ask: { options: [{ label: "上午" }, { label: "下午" }], question: "和田中的会定在上午还是下午？" }, blocks: [{ text: "订会议室的待办放在确认卡上了。", type: "conclusion" }], language: "zh" }, name: "reply" }],
  ]);
  const kit = kitOf(stub.fetchImplementation);
  const result = await runToolsTurn(kit.deps, kit.input("周五订会议室，再约田中开个会"));
  assert.equal(kit.frozen.length, 1, "the settled item is on the card");
  assert.deepEqual(result.blocks.map((block) => block.type).slice(0, 2), ["conclusion", "paragraph"]);
  // v3 merge: code's card line follows the answer; the question comes last, next to its options
  assert.match(result.text, /^订会议室的待办放在确认卡上了。\n确认卡（1 项）：[\s\S]*\n和田中的会定在上午还是下午？$/u);
  assert.equal(result.clarifications[0].options.length, 2);
  assert.equal(result.status, "waiting_user");
});

test("reply with ask: no card when an item touches a record the question offers (it depends on the answer)", async () => {
  const stub = toolStub([
    [{ args: { said: "小林" }, name: "find_people" }],
    [{ args: { ops: [{ action: "create", people: ["contact:contact:c17"], title: "给小林回电话" }] }, name: "propose_todo" }],
    [{ args: { ask: { options: [{ label: "小林健", ref: "contact:contact:c17" }, { label: "别的小林" }], question: "是哪位小林？" }, blocks: [{ text: "先确认是哪位。", type: "conclusion" }], language: "zh" }, name: "reply" }],
  ]);
  const kit = kitOf(stub.fetchImplementation);
  const result = await runToolsTurn(kit.deps, kit.input("给小林回电话"));
  assert.equal(kit.frozen.length, 0);
  assert.equal(result.clarifications[0].options[0].ref?.id, "contact:c17");
});

test("held: the question and options come from code (refs kept); the settled item still goes on the card", async () => {
  const stub = toolStub([
    [{ args: { ops: [{ action: "create", company: "北辰软件", name: "小林健" }] }, name: "propose_contact" }, { args: { ops: [{ action: "create", title: "整理名片" }] }, name: "propose_todo" }],
    [{ args: { blocks: [{ text: "整理名片的待办在确认卡上；联系人要先确认一下。", type: "conclusion" }], language: "zh" }, name: "reply" }],
  ]);
  const kit = kitOf(stub.fetchImplementation);
  const result = await runToolsTurn(kit.deps, kit.input("新增联系人小林健，北辰软件；再建个待办整理名片"));
  assert.deepEqual(kit.frozen[0].map((intent) => intent.capability), ["todo.create"]);
  assert.match(result.text, /已经有叫「小林健」的联系人了，是其中一位，还是新的人？/u);
  const options = result.clarifications[0].options;
  assert.equal(options[0].ref?.id, "contact:c17");
  assert.equal(options.at(-1)!.optionId, "create_new");
});

test("a typed answer next turn that matches one option is taken like a click (the held create goes through)", async () => {
  const first = toolStub([
    [{ args: { ops: [{ action: "create", company: "北辰软件", name: "小林健" }] }, name: "propose_contact" }],
    [{ args: { blocks: [{ text: "先确认一下。", type: "conclusion" }], language: "zh" }, name: "reply" }],
  ]);
  const kit = kitOf(first.fetchImplementation);
  await runToolsTurn(kit.deps, kit.input("新增联系人小林健，北辰软件", "agreq_q1"));
  assert.equal(kit.frozen.length, 0);
  const state = await kit.deps.sessionState.get(A, "session:a");
  assert.equal(state?.pendingQuestion?.options.at(-1)?.id, "create_new");

  const second = toolStub([
    [{ args: { ops: [{ action: "create", company: "北辰软件", name: "小林健" }] }, name: "propose_contact" }],
    [{ args: { blocks: [{ text: "新的小林健放在确认卡上了。", type: "conclusion" }], language: "zh" }, name: "reply" }],
  ]);
  kit.deps.fetchImplementation = second.fetchImplementation;
  await runToolsTurn(kit.deps, kit.input("都不是，新建一位", "agreq_q2"));
  assert.deepEqual(kit.frozen[0].map((intent) => intent.capability), ["contact.create"]);
  const user = second.bodies[0].messages.filter((message) => message.role === "user").at(-1)!;
  assert.match(String(user.content), /the same as a click/u);
  assert.equal((await kit.deps.sessionState.get(A, "session:a"))?.pendingQuestion ?? null, null, "the question is answered");
});
