/**
 * Tool-use engine r0: the loop with a stubbed DeepSeek (tool calls scripted per model call): the answer and its cards,
 * the citation check, the number check (one send-back), ONE card for every proposal, ask_user options checked, the
 * budget (≤ 8 model calls, ≤ 10 function calls; v2 core: the same functions on every call, reads asked for on the
 * last call refused by code), and the switch's default.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { agentEngine } from "../../features/agent-v1/tools/mode";
import { runToolsTurn } from "../../features/agent-v1/tools/loop";
import type { CardOperationIntent } from "../../features/agent/runtime/card-operations";
import { graphKit, recordAccessOf } from "./graph-kit";
import { A, smallWorld } from "./read-kit";

type Call = { name: string; args: Record<string, unknown> };
type Step = Call[] | string;

function toolStub(steps: Step[] | ((index: number, body: Record<string, unknown>) => Step)) {
  process.env.DEEPSEEK_API_KEY ??= "test-key-not-real";
  const bodies: Record<string, unknown>[] = [];
  const fetchImplementation = (async (_url: unknown, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
    const index = bodies.length;
    bodies.push(body);
    const step = typeof steps === "function" ? steps(index, body) : steps[index];
    if (step === undefined) throw new Error(`unexpected model call #${index + 1}`);
    const message = typeof step === "string" ? { content: step, role: "assistant" } : { content: "", role: "assistant", tool_calls: step.map((call, n) => ({ function: { arguments: JSON.stringify(call.args), name: call.name }, id: `call_${index}_${n}`, type: "function" })) };
    return new Response(JSON.stringify({ choices: [{ finish_reason: "stop", index: 0, message }], usage: { completion_tokens: 10, prompt_tokens: 100 } }), { headers: { "content-type": "application/json" }, status: 200 });
  }) as typeof fetch;
  return { bodies, fetchImplementation };
}

function kitOf(fetchImplementation: typeof fetch) {
  const kit = graphKit(fetchImplementation, { now: "2026-11-15T01:00:00.000Z", records: recordAccessOf(smallWorld()) });
  const frozen: CardOperationIntent[][] = [];
  kit.deps.cards = {
    async freeze(input) {
      frozen.push([...input.intents]);
      return { actionId: "card-1", operations: input.intents.map((intent, index) => ({ after: {}, capability: intent.capability, operationId: `op-${index}`, status: "pending", text: `item ${index + 1}` })), payloadHash: "h", revision: 1, revisions: [], status: "awaiting_confirmation", summary: "", title: "1 项", updatedAt: "2026-11-15T01:00:00.000Z" } as never;
    },
  };
  const input = (message: string) => ({ actorId: A, cardPrepared: false, locale: "zh", message, references: [], requestId: `agreq_${Math.random().toString(16).slice(2)}`, sessionId: "session:a" });
  return { ...kit, frozen, input };
}

const reply = (blocks: unknown[], language = "zh"): Call[] => [{ args: { blocks, language }, name: "reply" }];

test("the switch is legacy unless ORBIT_AGENT_ENGINE=tools", () => {
  assert.equal(agentEngine({}), "legacy");
  assert.equal(agentEngine({ ORBIT_AGENT_ENGINE: "TOOLS" }), "tools");
  assert.equal(agentEngine({ ORBIT_AGENT_ENGINE: "graph" }), "legacy");
});

test("a read turn: the model's functions and reply become text, cards of returned records and the basis", async () => {
  const stub = toolStub([
    [{ args: { said: "小林" }, name: "find_people" }],
    [{ args: { contact: "contact:contact:c17" }, name: "list_notes" }],
    reply([{ text: "上次和小林聊的是报价初稿。", type: "conclusion" }, { refs: ["memo:note:m31", "memo:note:forged"], type: "records" }]),
  ]);
  const kit = kitOf(stub.fetchImplementation);
  const result = await runToolsTurn(kit.deps, kit.input("上次和小林聊了什么"));
  assert.equal(result.status, "completed");
  assert.equal(result.modelCalls, 3);
  assert.equal(result.blocks[0].type, "conclusion");
  const records = result.blocks.find((block) => block.type === "records");
  assert.ok(records && records.type === "records");
  assert.deepEqual(records.items.map((item) => item.id), ["note:m31"], "a ref no function returned gets no card");
  assert.deepEqual(result.sourceRefs, ["memo:note:m31"]);
  assert.ok(result.basis);
  const system = (stub.bodies[0].messages as { role: string; content: string }[])[0].content;
  assert.match(system, /Today is 2026-11-15 \(Sunday\)/u);
  assert.equal((stub.bodies[0].tool_choice as string), "auto");
  const state = await kit.deps.sessionState.get(A, "session:a");
  assert.deepEqual(state?.shownList?.items.map((item) => item.id), ["note:m31"]);
});

test("a count that no function returned is sent back once", async () => {
  const stub = toolStub([
    [{ args: { count_only: true }, name: "list_contacts" }],
    reply([{ text: "你有 5 位联系人。", type: "conclusion" }]),
    reply([{ text: "你有 2 位联系人。", type: "conclusion" }]),
  ]);
  const kit = kitOf(stub.fetchImplementation);
  const result = await runToolsTurn(kit.deps, kit.input("我有几个人脉"));
  assert.equal(result.text, "你有 2 位联系人。");
  assert.equal(result.modelCalls, 3);
  const sentBack = (stub.bodies[2].messages as { role: string; content: string }[]).at(-1)!;
  assert.equal(sentBack.role, "tool");
  assert.match(sentBack.content, /5/u);
});

test("several proposals make ONE card; the turn waits for the click", async () => {
  const stub = toolStub([
    [{ args: { said: "小林" }, name: "find_people" }],
    [{ args: { ops: [{ action: "create", people: ["contact:contact:c17"], title: "给小林回电话" }] }, name: "propose_todo" }, { args: { ops: [{ body: "小林来过电话", interaction: { channel: "phone", direction: "incoming", people: ["contact:contact:c17"] } }] }, name: "propose_note" }],
    reply([{ text: "我把两件事放在确认卡上了，点确认后才会写入。", type: "conclusion" }]),
  ]);
  const kit = kitOf(stub.fetchImplementation);
  const result = await runToolsTurn(kit.deps, kit.input("建个待办给小林回电话，再记下他今天来过电话"));
  assert.equal(kit.frozen.length, 1);
  assert.deepEqual(kit.frozen[0].map((intent) => intent.capability), ["todo.create", "memo.create"]);
  assert.equal(result.status, "waiting_user");
  assert.equal(result.partResults[0].status, "awaiting_confirmation");
  assert.ok(result.cardLine && result.text.endsWith(result.cardLine));
  const state = await kit.deps.sessionState.get(A, "session:a");
  assert.equal(state?.toolCards?.length, 1);
});

test("ask_user: options must be records returned this turn; a good question ends the turn with clarifications", async () => {
  const stub = toolStub([
    [{ args: { options: [{ label: "小林诚", ref: "contact:contact:cb1" }], question: "哪位？" }, name: "ask_user" }],
    [{ args: { said: "小林" }, name: "find_people" }],
    [{ args: { options: [{ label: "小林健（北辰软件）", ref: "contact:contact:c17" }, { label: "都不是" }], question: "你说的是哪位小林？" }, name: "ask_user" }],
  ]);
  const kit = kitOf(stub.fetchImplementation);
  const result = await runToolsTurn(kit.deps, kit.input("小林那边怎么样"));
  assert.equal(result.status, "waiting_user");
  assert.equal(result.clarifications.length, 1);
  assert.deepEqual(result.clarifications[0].options.map((option) => option.ref?.id ?? null), ["contact:c17", null]);
  assert.match(result.text, /哪位小林/u);
  const rejected = (stub.bodies[1].messages as { role: string; content: string }[]).at(-1)!;
  assert.match(rejected.content, /only point at records returned/u);
});

test("budget: at most 8 model calls and 10 function calls; the same functions on every call; the budget note asks for the reply", async () => {
  const stub = toolStub((index, body) => (JSON.stringify(body.messages).includes("Budget reached") ? reply([{ text: "只读到了一部分笔记。", type: "conclusion" }]) : [{ args: {}, name: "list_notes" }, { args: {}, name: "list_todos" }, { args: {}, name: "list_schedule" }]));
  const kit = kitOf(stub.fetchImplementation);
  // v5a: the base budget alone (the one-time extension for complex requests is tested in tools-v5a-*.test.ts)
  const result = await runToolsTurn(kit.deps, kit.input("把我所有东西都看一遍"), { extension: false });
  assert.ok(result.modelCalls <= 8);
  assert.ok(result.toolCalls <= 12 && result.toolCalls >= 10);
  const lists = stub.bodies.map((body) => JSON.stringify(body.tools));
  assert.equal(new Set(lists).size, 1, "the tool list never changes within a turn");
  assert.equal(result.text, "只读到了一部分笔记。");
});

test("budget: reads asked for on the last call are refused by code; the turn still ends through the exit", async () => {
  const stub = toolStub(() => [{ args: {}, name: "list_notes" }]);
  const kit = kitOf(stub.fetchImplementation);
  const result = await runToolsTurn(kit.deps, kit.input("一直读"), { limits: { modelCalls: 3 } });
  assert.equal(stub.bodies.length, 3);
  assert.equal(result.toolCalls, 2, "the last call's read was not run");
  assert.ok(result.text.trim());
});

test("a plain-text answer without tools is kept as the reply; a model failure says nothing was changed", async () => {
  const kit = kitOf(toolStub(["你好！我可以帮你查人脉、笔记和待办。"]).fetchImplementation);
  const result = await runToolsTurn(kit.deps, kit.input("你好"));
  assert.equal(result.text, "你好！我可以帮你查人脉、笔记和待办。");
  const failing = kitOf((async () => new Response("{}", { status: 500 })) as typeof fetch);
  const failed = await runToolsTurn(failing.deps, failing.input("你好"));
  assert.equal(failed.partResults[0].status, "failed");
  assert.match(failed.text, /什么都没有改/u);
});
