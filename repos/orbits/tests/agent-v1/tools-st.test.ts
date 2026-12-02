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
import { A, smallWorld, todo } from "./read-kit";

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

test("a plain-text answer after reading records is sent back once to go through reply (cards and citations)", async () => {
  const answers: (Call[] | string)[] = [
    [{ args: { in_ids: ["todo:task:t42"] }, name: "list_todos" }],
    "报价待办计划 11 月 18 日做。",
    reply("报价待办计划 11 月 18 日做。").map((call) => ({ ...call, args: { ...call.args, blocks: [...(call.args.blocks as unknown[]), { refs: ["todo:task:t42"], type: "records" }] } })),
  ];
  const bodies: Record<string, unknown>[] = [];
  const fetchImplementation = (async (_url: unknown, init?: RequestInit) => {
    const index = bodies.length;
    bodies.push(JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>);
    const step = answers[index];
    if (step === undefined) throw new Error(`unexpected model call #${index + 1}`);
    const message = typeof step === "string" ? { content: step, role: "assistant" } : { content: "", role: "assistant", tool_calls: step.map((call, n) => ({ function: { arguments: JSON.stringify(call.args), name: call.name }, id: `c${index}_${n}`, type: "function" })) };
    return new Response(JSON.stringify({ choices: [{ finish_reason: "stop", index: 0, message }], usage: { completion_tokens: 10, prompt_tokens: 100 } }), { headers: { "content-type": "application/json" }, status: 200 });
  }) as typeof fetch;
  const kit = kitOf(fetchImplementation);
  const result = await runToolsTurn(kit.deps, kit.input("报价待办什么时候做？"));
  assert.equal(bodies.length, 3);
  assert.match(JSON.stringify(bodies[2].messages), /through the reply function/u);
  assert.deepEqual(result.sourceRefs, ["todo:task:t42"]);
});

test("a reply while a held item is outstanding is sent back once; a question then keeps the held plain option's key", async () => {
  const both = todo(A, "task:t50", "发合同", { dueAt: "2026-11-25T09:00:00.000Z", plannedDate: "2026-11-18" });
  const steps: Call[][] = [
    [{ args: { ops: [{ action: "update", planned_day: "2026-11-20", ref: "todo:task:t50" }] }, name: "propose_todo" }],
    reply("已经放到确认卡上了。"),
    [{ args: { options: [{ label: "计划日" }, { label: "截止" }], question: "改计划日还是截止？" }, name: "ask_user" }],
  ];
  const stub = toolStub(steps);
  const world = smallWorld();
  world.records.push(both);
  const kit = graphKit(stub.fetchImplementation, { now: "2026-11-15T01:00:00.000Z", records: recordAccessOf(world) });
  const result = await runToolsTurn(kit.deps, { actorId: A, cardPrepared: false, locale: "zh", message: "发合同那条改到周五", references: [], requestId: "agreq_held", sessionId: "session:a" } as never);
  assert.match(toolResults(stub.bodies[2]).at(-1)!, /held, NOT on the card/u);
  assert.equal(result.actionPreview, null);
  assert.deepEqual(result.clarifications[0].options.map((option) => option.optionId), ["plannedDate", "dueAt"]);
});

test("list_memories: applies_to all lists every active entry, a task lists that task's (and the everywhere) entries", async () => {
  const { listMemories } = await import("../../features/agent-v1/tools/account");
  const entry = (memoryId: string, appliesTo: string[]) => ({ appliesTo, category: "preference", content: memoryId, memoryId, revision: 1, status: "active" });
  const turn = { memory: { entries: [entry("m1", ["event.recommend"]), entry("m2", ["all"]), entry("m3", ["todo.plan"])], settings: { allowConversationLearning: false, enabled: true } }, totals: [] } as never;
  assert.equal(((await listMemories(turn, { applies_to: "all" })) as { total: number }).total, 3);
  assert.equal(((await listMemories(turn, {})) as { total: number }).total, 3);
  assert.equal(((await listMemories(turn, { applies_to: "event.recommend" })) as { total: number }).total, 2);
});

test("ask_user: options that all point at the same record are plain choices (and take a held item's keys)", async () => {
  const both = todo(A, "task:t51", "交报告", { dueAt: "2026-11-27T09:00:00.000Z", plannedDate: "2026-11-19" });
  const stub = toolStub([
    [{ args: { ops: [{ action: "update", due: "2026-11-21", ref: "todo:task:t51" }] }, name: "propose_todo" }],
    [{ args: { options: [{ label: "the planned day", ref: "todo:task:t51" }, { label: "the deadline", ref: "todo:task:t51" }], question: "Which date?" }, name: "ask_user" }],
  ]);
  const world = smallWorld();
  world.records.push(both);
  const kit = graphKit(stub.fetchImplementation, { now: "2026-11-15T01:00:00.000Z", records: recordAccessOf(world) });
  const result = await runToolsTurn(kit.deps, { actorId: A, cardPrepared: false, locale: "en", message: "move the report to-do to Saturday", references: [], requestId: "agreq_same_ref", sessionId: "session:a" } as never);
  assert.deepEqual(result.clarifications[0].options.map((option) => [option.optionId, option.ref ?? null]), [["plannedDate", null], ["dueAt", null]]);
});
