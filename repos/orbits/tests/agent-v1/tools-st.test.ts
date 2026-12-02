/**
 * r03 st — on top of the staged engine: an @ reference that is not available is never looked for through a broad
 * listing of its kind (only refs the model names run); a deployment's lower model-call limit is honoured (one call:
 * reply only, no reads); the changes group carries the reads its refs come from (memory entries, scheduled tasks).
 */
import assert from "node:assert/strict";
import test from "node:test";

import { runToolsTurn } from "../../features/agent-v1/tools/loop";
import { offeredTools } from "../../features/agent-v1/tools/registry";
import { graphKit, recordAccessOf } from "./graph-kit";
import { A, smallWorld } from "./read-kit";

type Call = { name: string; args: Record<string, unknown> };

function toolStub(steps: Call[][]) {
  process.env.DEEPSEEK_API_KEY ??= "test-key-not-real";
  const bodies: Record<string, unknown>[] = [];
  const fetchImplementation = (async (_url: unknown, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
    const index = bodies.length;
    bodies.push(body);
    const step = steps[index];
    if (step === undefined) throw new Error(`unexpected model call #${index + 1}`);
    const calls = step.map((call, n) => ({ function: { arguments: JSON.stringify(call.args), name: call.name }, id: `call_${index}_${n}`, type: "function" }));
    return new Response(JSON.stringify({ choices: [{ finish_reason: "stop", index: 0, message: { content: "", role: "assistant", tool_calls: calls } }], usage: { completion_tokens: 10, prompt_tokens: 100 } }), { headers: { "content-type": "application/json" }, status: 200 });
  }) as typeof fetch;
  return { bodies, fetchImplementation };
}

const names = (body: Record<string, unknown>) => (body.tools as { function: { name: string } }[]).map((tool) => tool.function.name);
const toolResults = (body: Record<string, unknown>) => (body.messages as { role: string; content: string }[]).filter((message) => message.role === "tool").map((message) => message.content);
const reply = (text: string): Call[] => [{ args: { blocks: [{ text, type: "conclusion" }], language: "zh" }, name: "reply" }];

function kitOf(fetchImplementation: typeof fetch, references: { id: string; type: string; accessible: boolean; name?: string }[] = []) {
  const kit = graphKit(fetchImplementation, { now: "2026-11-15T01:00:00.000Z", records: recordAccessOf(smallWorld()) });
  kit.deps.authorizeReferences = async () => references.map((item) => ({ accessible: item.accessible, id: item.id, name: item.name ?? "", type: item.type }) as never);
  const input = (message: string) => ({ actorId: A, cardPrepared: false, locale: "zh", message, references: references.map((item) => ({ id: item.id, quote: "@x", type: item.type })) as never, requestId: `agreq_${Math.random().toString(16).slice(2)}`, sessionId: "session:a" });
  return { ...kit, input };
}

test("unavailable @ note: broad note / interaction listings and word searches are refused; the state says so", async () => {
  const stub = toolStub([
    [{ args: { text: "访谈" }, name: "list_notes" }, { args: {}, name: "list_interactions" }, { args: {}, name: "list_todos" }],
    reply("你选的那篇笔记现在打不开，可以重新选一次。"),
  ]);
  const kit = kitOf(stub.fetchImplementation, [{ accessible: false, id: "note:other", type: "memo" }]);
  const result = await runToolsTurn(kit.deps, kit.input("根据 @客户访谈 看看我的待办来不来得及"));
  const system = (stub.bodies[0].messages as { role: string; content: string }[])[0].content;
  assert.match(system, /NOT available/u);
  const [notes, interactions, todos] = toolResults(stub.bodies[1]);
  assert.match(notes, /not available to this account/u);
  assert.match(interactions, /not available to this account/u);
  assert.doesNotMatch(todos, /not available/u, "other kinds are read as usual");
  assert.equal(result.status, "completed");
});

test("unavailable @ reference of one kind does not block a listing by named refs, nor listings of other kinds", async () => {
  const stub = toolStub([[{ args: { in_ids: ["memo:note:m31"] }, name: "list_notes" }, { args: { said: "小林" }, name: "find_people" }], [], reply("好。")]);
  const kit = kitOf(stub.fetchImplementation, [{ accessible: false, id: "note:other", type: "note" }]);
  await runToolsTurn(kit.deps, kit.input("@某篇 和 小林"));
  const results = toolResults(stub.bodies.at(-1)!);
  assert.ok(results.every((content) => !/not available to this account/u.test(content)));
});

test("an unavailable @ contact: find_people and list_contacts do not search for it", async () => {
  const stub = toolStub([[{ args: { said: "某人" }, name: "find_people" }, { args: { text: "某" }, name: "list_contacts" }], reply("这位联系人现在打不开。")]);
  const kit = kitOf(stub.fetchImplementation, [{ accessible: false, id: "contact:zz", type: "contact" }]);
  await runToolsTurn(kit.deps, kit.input("@某人 最近怎么样"));
  for (const content of toolResults(stub.bodies[1])) assert.match(content, /not available to this account/u);
});

test("deployment budget of one model call: the only call offers reply alone and says it is a single step", async () => {
  const stub = toolStub([reply("开头可以这样写……；调研这次没有做。")]);
  const kit = kitOf(stub.fetchImplementation);
  kit.deps.modelCallLimit = 1;
  const result = await runToolsTurn(kit.deps, kit.input("帮我想想催款邮件的开头；另外做一份市场调研"));
  assert.equal(stub.bodies.length, 1);
  assert.deepEqual(names(stub.bodies[0]), ["reply"]);
  assert.match((stub.bodies[0].messages as { content: string }[])[0].content, /single step/u);
  assert.equal(result.modelCalls, 1);
  assert.equal(result.status, "completed");
});

test("a deployment limit above the loop's own never raises it; none set keeps the stage-one list", async () => {
  const stub = toolStub([reply("好。")]);
  const kit = kitOf(stub.fetchImplementation);
  kit.deps.modelCallLimit = 40;
  await runToolsTurn(kit.deps, kit.input("你好"));
  assert.ok(names(stub.bodies[0]).includes("find_people") && names(stub.bodies[0]).includes("open_tools"));
});

test("the changes group carries the reads a forget / pause needs, once (no duplicates with account)", () => {
  const changes = offeredTools(new Set(["changes"])).map((tool) => tool.function.name);
  assert.ok(changes.includes("list_memories") && changes.includes("list_rules") && changes.includes("propose_memory_or_rule"));
  const both = offeredTools(new Set(["changes", "account"])).map((tool) => tool.function.name);
  assert.equal(both.length, new Set(both).size);
  const first = offeredTools(new Set()).map((tool) => tool.function.name);
  assert.ok(!first.includes("list_memories") && !first.some((name) => name.startsWith("propose_")));
});
