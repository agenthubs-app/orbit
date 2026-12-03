/**
 * v2 core — the number check (user-approved relaxation): only a total stated for a record kind that contradicts that
 * kind's total read this turn is sent back. Ordinals, parts, differences of read numbers, numbers quoted from record or
 * web text and advice numbers pass. Never on the last model call; a sent-back draft is delivered when nothing newer comes.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { runToolsTurn, totalClaims, unsupportedCounts } from "../../features/agent-v1/tools/loop";
import { graphKit, recordAccessOf } from "./graph-kit";
import { A, smallWorld } from "./read-kit";

type Call = { name: string; args: Record<string, unknown> };

function toolStub(steps: (Call[] | string)[]) {
  process.env.DEEPSEEK_API_KEY ??= "test-key-not-real";
  const bodies: Record<string, unknown>[] = [];
  const fetchImplementation = (async (_url: unknown, init?: RequestInit) => {
    const index = bodies.length;
    bodies.push(JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>);
    const step = steps[index];
    if (step === undefined) throw new Error(`unexpected model call #${index + 1}`);
    const message = typeof step === "string" ? { content: step, role: "assistant" } : { content: "", role: "assistant", tool_calls: step.map((call, n) => ({ function: { arguments: JSON.stringify(call.args), name: call.name }, id: `c${index}_${n}`, type: "function" })) };
    return new Response(JSON.stringify({ choices: [{ finish_reason: "stop", index: 0, message }], usage: { completion_tokens: 10, prompt_tokens: 100 } }), { headers: { "content-type": "application/json" }, status: 200 });
  }) as typeof fetch;
  return { bodies, fetchImplementation };
}

const kitOf = (fetchImplementation: typeof fetch) => {
  const kit = graphKit(fetchImplementation, { now: "2026-11-15T01:00:00.000Z", records: recordAccessOf(smallWorld()) });
  return { ...kit, input: (message: string) => ({ actorId: A, cardPrepared: false, locale: "zh", message, references: [], requestId: `agreq_${Math.random().toString(16).slice(2)}`, sessionId: "session:a" }) };
};
const reply = (text: string): Call[] => [{ args: { blocks: [{ text, type: "conclusion" }], language: "zh" }, name: "reply" }];
const todos = (total: number, returned = total) => [{ returned, tool: "list_todos", total }];

test("claims: a number with a record kind is a total claim; parts, ordinals, ranges and quotes are not", () => {
  assert.deepEqual(totalClaims("你还有 5 条未完成的待办，其中 2 条已逾期"), [{ kind: "todo", value: 5 }]);
  assert.deepEqual(totalClaims("You have 12 open to-dos."), [{ kind: "todo", value: 12 }]);
  assert.deepEqual(totalClaims("東京の連絡先は 3 件です"), [{ kind: "contact", value: 3 }]);
  assert.deepEqual(totalClaims("东京有 3 位"), [{ kind: "contact", value: 3 }]);
  assert.deepEqual(totalClaims("第 1 条与第 3 条待办重复"), []);
  assert.deepEqual(totalClaims("准备 2–3 个开放式问题"), []);
  assert.deepEqual(totalClaims("计划写的是「签下 5 家工厂客户」"), []);
  assert.deepEqual(totalClaims("the 21st contact"), []);
});

test("a stated total that contradicts the kind's total is sent back; one that matches is not", () => {
  assert.deepEqual(unsupportedCounts("你有 7 条待办", new Set([5]), todos(5)), [7]);
  assert.deepEqual(unsupportedCounts("你有 5 条待办", new Set([5]), todos(5)), []);
});

test("not sent back: parts, differences of read numbers, numbers quoted from records or the web, kinds not read, advice", () => {
  assert.deepEqual(unsupportedCounts("你还有 5 条未完成的待办，其中 2 条已逾期", new Set([5]), todos(5)), [], "a part (其中) is not a total");
  assert.deepEqual(unsupportedCounts("列出了前 20 位，还有 514 位联系人未显示", new Set([534, 20]), [{ returned: 20, tool: "list_contacts", total: 534 }]), [], "534 − 20");
  assert.deepEqual(unsupportedCounts("I read 28 contacts of them so far", new Set([28]), [{ returned: 28, tool: "list_contacts", total: 60 }]), [], "the page length");
  assert.deepEqual(unsupportedCounts("官网写 100 个起订", new Set([100]), todos(3)), [], "no kind");
  assert.deepEqual(unsupportedCounts("你有 9 位联系人", new Set([3]), todos(3)), [], "contacts were not read this turn");
  assert.deepEqual(unsupportedCounts("见面时准备 2–3 个问题", new Set(), todos(3)), []);
});

test("loop: a part of a total (其中 2 条已逾期) is delivered without a send-back", async () => {
  const stub = toolStub([[{ args: {}, name: "list_todos" }], reply("你有 1 条待办，其中 1 条今天要做。")]);
  const kit = kitOf(stub.fetchImplementation);
  const result = await runToolsTurn(kit.deps, kit.input("我的待办"));
  assert.equal(stub.bodies.length, 2);
  assert.match(result.text, /其中 1 条/u);
});

test("loop: never sent back on the last model call; the answer is delivered", async () => {
  const stub = toolStub([[{ args: { count_only: true }, name: "list_contacts" }], reply("你有 57 位联系人。")]);
  const kit = kitOf(stub.fetchImplementation);
  const result = await runToolsTurn(kit.deps, kit.input("我有几个联系人"), { limits: { modelCalls: 2 } });
  assert.equal(stub.bodies.length, 2);
  assert.equal(result.partResults[0].status, "answered");
});

test("loop: the sent-back draft is delivered when no newer valid answer comes (not the could-not-finish text)", async () => {
  const stub = toolStub([[{ args: { count_only: true }, name: "list_contacts" }], reply("你有 57 位联系人。"), [{ args: { count_only: true }, name: "list_contacts" }]]);
  const kit = kitOf(stub.fetchImplementation);
  const result = await runToolsTurn(kit.deps, kit.input("我有几个联系人"), { limits: { modelCalls: 3 } });
  assert.equal(stub.bodies.length, 3);
  assert.equal(result.text, "你有 57 位联系人。");
  assert.doesNotMatch(result.text, /没能整理完/u);
});

test("loop: numbers are collected from what the model saw (after the cut), so a count of the shown page is accepted", async () => {
  const stub = toolStub([[{ args: {}, name: "list_contacts" }], reply("你有 2 位联系人。")]);
  const kit = kitOf(stub.fetchImplementation);
  const result = await runToolsTurn(kit.deps, kit.input("联系人"));
  assert.equal(stub.bodies.length, 2);
  // v5a: the answer states the count of the list it read — that list is its cards
  assert.match(result.text, /^你有 2 位联系人。\n・小林健/u);
});
