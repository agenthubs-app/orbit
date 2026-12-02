/**
 * r02 s — the staged engine: the first call offers the everyday reads (no propose_*, no account functions), open_tools
 * adds a group from the next call on (changes hands over the write rules), a hidden function called by name opens its
 * group; the write stage holds items that need the user's answer (same-name contact, a logged call with a person
 * find_people left among candidates, a to-do date when the to-do has a planned day and a deadline) and a click lets
 * them through; a mangled reply (call markup leaked into the arguments) is repaired at the exit.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { runAfterClick, runToolsTurn, TOOL_FLOWS } from "../../features/agent-v1/tools/loop";
import type { CardOperationIntent } from "../../features/agent/runtime/card-operations";
import { graphKit, recordAccessOf } from "./graph-kit";
import { A, contact, smallWorld, todo } from "./read-kit";

type Call = { name: string; args: Record<string, unknown> };
type Step = Call[] | { raw: string };

function toolStub(steps: Step[]) {
  process.env.DEEPSEEK_API_KEY ??= "test-key-not-real";
  const bodies: Record<string, unknown>[] = [];
  const fetchImplementation = (async (_url: unknown, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
    const index = bodies.length;
    bodies.push(body);
    const step = steps[index];
    if (step === undefined) throw new Error(`unexpected model call #${index + 1}`);
    const calls = "raw" in step ? [{ function: { arguments: step.raw, name: "reply" }, id: `call_${index}_0`, type: "function" }] : step.map((call, n) => ({ function: { arguments: JSON.stringify(call.args), name: call.name }, id: `call_${index}_${n}`, type: "function" }));
    return new Response(JSON.stringify({ choices: [{ finish_reason: "stop", index: 0, message: { content: "", role: "assistant", tool_calls: calls } }], usage: { completion_tokens: 10, prompt_tokens: 100 } }), { headers: { "content-type": "application/json" }, status: 200 });
  }) as typeof fetch;
  return { bodies, fetchImplementation };
}

function kitOf(fetchImplementation: typeof fetch, extra: ReturnType<typeof contact>[] = []) {
  const world = smallWorld();
  world.records.push(...extra);
  const kit = graphKit(fetchImplementation, { now: "2026-11-15T01:00:00.000Z", records: recordAccessOf(world) });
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

const names = (body: Record<string, unknown>) => (body.tools as { function: { name: string } }[]).map((tool) => tool.function.name);
const lastTool = (body: Record<string, unknown>) => (body.messages as { role: string; content: string }[]).filter((message) => message.role === "tool").at(-1)!.content;
const reply = (text: string): Call[] => [{ args: { blocks: [{ text, type: "conclusion" }], language: "zh" }, name: "reply" }];

test("stages: the first call offers no proposal or account functions; open_tools adds changes with its rules", async () => {
  const stub = toolStub([
    [{ args: { said: "小林" }, name: "find_people" }, { args: { groups: ["changes"] }, name: "open_tools" }],
    [{ args: { ops: [{ action: "create", people: ["contact:contact:c17"], title: "给小林回电话" }] }, name: "propose_todo" }],
    reply("放在确认卡上了，点确认后才会写入。"),
  ]);
  const kit = kitOf(stub.fetchImplementation);
  const result = await runToolsTurn(kit.deps, kit.input("建个待办给小林回电话"));
  const first = names(stub.bodies[0]);
  assert.ok(first.includes("find_people") && first.includes("open_tools") && first.includes("web_search"));
  assert.ok(!first.some((name) => name.startsWith("propose_")) && !first.includes("list_memories") && !first.includes("get_account"));
  assert.ok(names(stub.bodies[1]).includes("propose_todo"));
  assert.match(lastTool(stub.bodies[1]), /ONE confirmation card/u);
  assert.equal(kit.frozen.length, 1);
  assert.equal(result.status, "waiting_user");
});

test("stages: a hidden function called by name opens its group and runs; the write rules follow as a note", async () => {
  const stub = toolStub([[{ args: { ops: [{ action: "create", title: "测试待办" }] }, name: "propose_todo" }], reply("已放进确认卡。")]);
  const kit = kitOf(stub.fetchImplementation);
  await runToolsTurn(kit.deps, kit.input("加一条待办"));
  assert.equal(kit.frozen.length, 1);
  const messages = stub.bodies[1].messages as { role: string; content: string }[];
  assert.match(messages.at(-1)!.content, /Rules for changes/u);
  assert.ok(names(stub.bodies[1]).includes("propose_note"));
});

test("flows: TOOL_FLOWS lists the staged entry and the after-click flow; after a click changes are open at once", async () => {
  assert.deepEqual(TOOL_FLOWS.map((flow) => flow.name), ["staged", "after-click"]);
  const stub = toolStub([reply("好的。")]);
  const kit = kitOf(stub.fetchImplementation);
  await runAfterClick(kit.deps, kit.input("改到周五"));
  assert.ok(names(stub.bodies[0]).includes("propose_todo"));
});

test("write stage: a new contact with a saved contact's name is held (no card) until the user says it is a new person", async () => {
  const stub = toolStub([
    [{ args: { ops: [{ action: "create", company: "北辰软件", name: "小林 健" }] }, name: "propose_contact" }],
    [{ args: { options: [{ label: "小林健（北辰软件）", ref: "contact:contact:c17" }, { label: "都不是，另建一位" }], question: "是已有的小林健吗？" }, name: "ask_user" }],
  ]);
  const kit = kitOf(stub.fetchImplementation);
  const result = await runToolsTurn(kit.deps, kit.input("新增联系人小林健，北辰软件"));
  const held = JSON.parse(lastTool(stub.bodies[1])) as { held?: { options: { ref: string }[] }[]; proposed_now: number };
  assert.equal(held.proposed_now, 0);
  assert.equal(held.held?.[0].options[0].ref, "contact:contact:c17");
  assert.equal(kit.frozen.length, 0);
  assert.equal(result.clarifications[0].options[0].ref?.id, "contact:c17");

  const again = toolStub([[{ args: { ops: [{ action: "create", company: "北辰软件", name: "小林健" }] }, name: "propose_contact" }], reply("放在确认卡上了。")]);
  const kit2 = kitOf(again.fetchImplementation);
  await runToolsTurn(kit2.deps, kit2.input("新增联系人小林健，北辰软件"), { picked: { label: "都不是，另建一位" } });
  assert.deepEqual(kit2.frozen[0].map((intent) => intent.capability), ["contact.create"]);
});

test("write stage: a logged call with a person find_people left among candidates is held; a to-do about them is not", async () => {
  const other = contact(A, "contact:c18", "小林美咲", { organization: "青叶设计" });
  const stub = toolStub([
    [{ args: { said: "小林" }, name: "find_people" }],
    [], // find_people's own ranking call (no pick)
    [{ args: { ops: [{ action: "create", people: ["contact:contact:c17"], title: "给小林回电话" }] }, name: "propose_todo" }, { args: { ops: [{ body: "小林来过电话", interaction: { channel: "phone", direction: "incoming", people: ["contact:contact:c17"] } }] }, name: "propose_note" }],
    reply("先确认一下。"),
  ]);
  const kit = kitOf(stub.fetchImplementation, [other]);
  await runToolsTurn(kit.deps, kit.input("建个待办给小林回电话，再记下他今天来过电话"));
  const results = (stub.bodies[3].messages as { role: string; content: string }[]).filter((message) => message.role === "tool").slice(-2).map((message) => JSON.parse(message.content) as { proposed_now: number; held?: unknown[] });
  assert.equal(results[0].proposed_now, 1, "the to-do goes on the card");
  assert.equal(results[1].proposed_now, 0, "the logged call is held");
  assert.equal(kit.frozen[0].length, 1);

  const clicked = toolStub([
    [{ args: { said: "小林" }, name: "find_people" }],
    [], // find_people's own ranking call (no pick)
    [{ args: { ops: [{ body: "小林来过电话", interaction: { channel: "phone", direction: "incoming", people: ["contact:contact:c17"] } }] }, name: "propose_note" }],
    reply("放在确认卡上了。"),
  ]);
  const kit2 = kitOf(clicked.fetchImplementation, [other]);
  await runToolsTurn(kit2.deps, kit2.input("记下他今天来过电话"), { picked: { label: "小林健", ref: "contact:contact:c17" } });
  assert.deepEqual(kit2.frozen[0].map((intent) => intent.capability), ["memo.create"]);
});

test("write stage: moving a date of a to-do with a planned day and a deadline is held unless the field the user named is given", async () => {
  const both = todo(A, "task:t50", "发合同", { dueAt: "2026-11-25T09:00:00.000Z", plannedDate: "2026-11-18" });
  const stub = toolStub([
    [{ args: { ops: [{ action: "update", planned_day: "2026-11-20", ref: "todo:task:t50" }] }, name: "propose_todo" }],
    [{ args: { ops: [{ action: "update", field_named_by_user: true, planned_day: "2026-11-20", ref: "todo:task:t50" }] }, name: "propose_todo" }],
    reply("放在确认卡上了。"),
  ]);
  const kit = kitOf(stub.fetchImplementation, [both]);
  await runToolsTurn(kit.deps, kit.input("发合同那条的计划日改到周五"));
  assert.match(lastTool(stub.bodies[1]), /planned day \(2026-11-18/u);
  assert.equal(kit.frozen[0].length, 1);
  assert.equal(kit.frozen[0][0].capability, "todo.update");

  const single = toolStub([[{ args: { ops: [{ action: "update", planned_day: "2026-11-20", ref: "todo:task:t42" }] }, name: "propose_todo" }], reply("放在确认卡上了。")]);
  const kit2 = kitOf(single.fetchImplementation);
  await runToolsTurn(kit2.deps, kit2.input("报价待办改到周五"));
  assert.equal(kit2.frozen[0].length, 1, "a to-do with only one date is not held");
});

test("exit repair: blocks leaked into another field by call markup are recovered instead of the could-not-finish text", async () => {
  const raw = JSON.stringify({ language: `zh">\n<｜DSML｜parameter name="blocks" string="false">[{"type": "conclusion", "text": "联系人没有城市字段，没法按城市分组。"}]</｜DSML｜parameter>` });
  const stub = toolStub([{ raw }]);
  const kit = kitOf(stub.fetchImplementation);
  const result = await runToolsTurn(kit.deps, kit.input("按城市分一下人脉"));
  assert.equal(result.text, "联系人没有城市字段，没法按城市分组。");
  assert.equal(result.language, "zh");
});

test("questions: a plain choice keeps the key a held item gave (optionId), other options are numbered", async () => {
  const stub = toolStub([[{ args: { options: [{ id: "plannedDate", label: "计划日" }, { id: "dueAt", label: "截止" }, { label: "都改" }], question: "改哪个日期？" }, name: "ask_user" }]]);
  const kit = kitOf(stub.fetchImplementation);
  const result = await runToolsTurn(kit.deps, kit.input("改到周五"));
  assert.deepEqual(result.clarifications[0].options.map((option) => option.optionId), ["plannedDate", "dueAt", "o3"]);
});

test("stages: open_tools reads the group names wherever the model put them in its arguments", async () => {
  const stub = toolStub([[{ args: { arguments: { action: "changes" }, name: "open_tools" }, name: "open_tools" }], reply("好。")]);
  const kit = kitOf(stub.fetchImplementation);
  await runToolsTurn(kit.deps, kit.input("加一条待办"));
  assert.ok(names(stub.bodies[1]).includes("propose_todo"));
});
