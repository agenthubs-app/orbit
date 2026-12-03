/**
 * v2 core — writes: an argument a change cannot carry is an error (schema closed, runtime check), never silently
 * dropped; to-do updates carry the version read (a click after the to-do was completed elsewhere is stopped); card
 * times are in the user's zone (to-dos and private events too); a new card that changes the same record as a still
 * waiting earlier card closes that card and the answer says so; a new to-do the same as an open one is not added.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { prepareCardOperation, type CardOperationIntent } from "../../features/agent/runtime/card-operations";
import { checkTodoTarget } from "../../features/agent/runtime/todo-operations";
import { applyApprovedTodoUpdate } from "../../features/agent-v1/domains/todo/write";
import { runToolsTurn } from "../../features/agent-v1/tools/loop";
import { HANDLERS, WRITE_TOOLS } from "../../features/agent-v1/tools/registry";
import { newToolTurn } from "../../features/agent-v1/tools/turn";
import type { ToolCardRecord } from "../../features/agent-v1/tools/writes";
import { graphKit, recordAccessOf } from "./graph-kit";
import { A, schedule, smallWorld } from "./read-kit";

const NOW = "2026-11-15T01:00:00.000Z";

function turnOf(zone = "Asia/Tokyo") {
  const world = smallWorld();
  world.records.push(schedule(A, "personal:s20", "评审会", "2026-11-18T05:00:00.000Z", { endsAt: "2026-11-18T06:00:00.000Z" }));
  const kit = graphKit((async () => new Response("{}")) as typeof fetch, { now: NOW, records: recordAccessOf(world) });
  return newToolTurn(kit.deps, { actorId: A, locale: "zh", message: "x", requestId: "agreq_w", sessionId: "session:a" }, zone);
}

test("schemas: every write function and its operations are closed (additionalProperties: false)", () => {
  for (const tool of WRITE_TOOLS) {
    const parameters = tool.function.parameters as { additionalProperties?: boolean; properties: Record<string, { items?: { additionalProperties?: boolean } }> };
    assert.equal(parameters.additionalProperties, false, tool.function.name);
    if (parameters.properties.ops) assert.equal(parameters.properties.ops.items?.additionalProperties, false, tool.function.name);
  }
});

test("runtime: an unsupported argument is an error and nothing is proposed (people on a schedule update, a field on complete)", async () => {
  const turn = turnOf();
  await assert.rejects(HANDLERS.propose_schedule(turn, { ops: [{ action: "update", ends: "2026-11-18 15:00", people: ["contact:contact:c17"], ref: "schedule:personal:s20", starts: "2026-11-18 14:00" }] }), /cannot carry people/u);
  await assert.rejects(HANDLERS.propose_todo(turn, { ops: [{ action: "complete", due: "2026-11-20", ref: "todo:task:t42" }] }), /cannot carry due/u);
  await assert.rejects(HANDLERS.propose_memory_or_rule(turn, { ops: [{ action: "remember", content: "x", structured: { a: 1 } }] }), /cannot carry structured/u);
  await assert.rejects(HANDLERS.propose_todo(turn, { ops: [{ action: "create", title: "x" }], extra: 1 }), /cannot carry extra/u);
  assert.equal(turn.intents.length, 0);
  // empty values are not arguments
  await HANDLERS.propose_todo(turn, { ops: [{ action: "complete", due: null, ref: "todo:task:t42" }] });
  assert.equal(turn.intents.length, 1);
});

test("to-do update: carries the version read and the user's zone; the card freezes the status and a later status change stops the click", async () => {
  const turn = turnOf("America/Los_Angeles");
  await HANDLERS.propose_todo(turn, { ops: [{ action: "update", due: "2026-11-20 18:00", ref: "todo:task:t42" }] });
  const intent = turn.intents[0] as CardOperationIntent & { expectedVersion?: string; timeZone?: string; set: { dueAt?: string } };
  assert.equal(intent.expectedVersion, "2026-11-02T00:00:00.000Z");
  assert.equal(intent.timeZone, "America/Los_Angeles");
  const current = { dueAt: null, plannedDate: "2026-11-18", status: "open", title: "给小林发修订报价", updatedAt: "2026-11-02T00:00:00.000Z" };
  const reader = { read: async () => ({ ...current }) };
  const op = (await prepareCardOperation({ actionId: "card:x", index: 0, intent, locale: "zh", reader, revision: 1 }))!;
  assert.match(op.preview, /11月20日（周五） 18:00/u, "the deadline is shown in the user's zone");
  assert.equal((op.payload as { expectedVersion?: string }).expectedVersion, current.updatedAt);
  assert.equal((op.shown as { status?: string }).status, "open");
  assert.deepEqual((await checkTodoTarget(op, reader)).rows, []);
  const completed = { read: async () => ({ ...current, status: "completed", updatedAt: "2026-11-16T00:00:00.000Z" }) };
  assert.deepEqual((await checkTodoTarget(op, completed)).rows.map((row) => row.field), ["status"], "completed elsewhere: the click is refused with the change");
  const tasks = { get: async () => ({ ...current, id: "task:t42", status: "completed" }), update: async () => { throw new Error("must not write"); } };
  await assert.rejects(applyApprovedTodoUpdate({ actorId: A, tasks: tasks as never }, { ...op.payload, expectedUpdatedAt: current.updatedAt }, { idempotencyKey: "k", now: NOW }), /CARD_CONTENT_CHANGED/u);
});

test("card times in the user's zone: a new to-do's deadline and a private event's start", async () => {
  const turn = turnOf("America/Los_Angeles");
  await HANDLERS.propose_todo(turn, { ops: [{ action: "create", due: "2026-11-20 18:00", title: "交报告" }] });
  await HANDLERS.propose_schedule(turn, { ops: [{ action: "create", kind: "private_event", starts: "2026-11-21 10:00", title: "看展" }] });
  const reader = { read: async () => null };
  const [todoOp, eventOp] = await Promise.all(turn.intents.map((intent, index) => prepareCardOperation({ actionId: "card:y", index, intent, locale: "zh", reader, revision: 1 })));
  assert.match(todoOp!.preview, /11月20日（周五） 18:00/u);
  assert.match(eventOp!.preview, /11月21日（周六）10:00/u);
});

test("a new to-do that an open to-do about the same person already says is not proposed; not_duplicate lets it through", async () => {
  const turn = turnOf();
  const result = (await HANDLERS.propose_todo(turn, { ops: [{ action: "create", people: ["contact:contact:c17"], title: "给小林发修订版报价" }] })) as { already_open?: { ref: string }[] };
  assert.equal(result.already_open?.[0].ref, "todo:task:t42");
  assert.equal(turn.intents.length, 0);
  await HANDLERS.propose_todo(turn, { ops: [{ action: "create", not_duplicate: true, people: ["contact:contact:c17"], title: "给小林发修订版报价" }] });
  assert.equal(turn.intents.length, 1);
});

function toolStub(steps: { name: string; args: Record<string, unknown> }[][]) {
  process.env.DEEPSEEK_API_KEY ??= "test-key-not-real";
  let index = 0;
  return (async () => {
    const step = steps[index];
    index += 1;
    if (!step) throw new Error("unexpected model call");
    const calls = step.map((call, n) => ({ function: { arguments: JSON.stringify(call.args), name: call.name }, id: `c${index}_${n}`, type: "function" }));
    return new Response(JSON.stringify({ choices: [{ finish_reason: "stop", index: 0, message: { content: "", role: "assistant", tool_calls: calls } }], usage: { completion_tokens: 1, prompt_tokens: 1 } }), { status: 200 });
  }) as typeof fetch;
}

test("a new card changing the same record as a waiting earlier card closes that card; the answer says so and names what the new card leaves out", async () => {
  const fetchImplementation = toolStub([
    [{ args: { ops: [{ action: "update", planned_day: "2026-11-24", ref: "todo:task:t42" }] }, name: "propose_todo" }],
    [{ args: { blocks: [{ text: "改到周二，放在确认卡上了。", type: "conclusion" }], language: "zh" }, name: "reply" }],
  ]);
  const kit = graphKit(fetchImplementation, { now: NOW, records: recordAccessOf(smallWorld()) });
  const superseded: string[] = [];
  kit.deps.cards = {
    async freeze(input) {
      return { actionId: "card-new", operations: input.intents.map((intent, index) => ({ after: {}, capability: intent.capability, operationId: `op-${index}`, status: "pending", text: `item ${index + 1}` })), payloadHash: "h", revision: 1, revisions: [], status: "awaiting_confirmation", summary: "", title: "1 项", updatedAt: NOW } as never;
    },
    async supersede(input) {
      superseded.push(input.requestId);
      return true;
    },
  };
  const earlier: ToolCardRecord[] = [
    { operations: [{ capability: "todo.update", status: "pending", target: { collection: "tasks", id: "task:t42" }, text: "待办「给小林发修订报价」：计划日 → 11月23日" }, { capability: "todo.create", status: "pending", text: "新增待办「订会议室」" }], requestId: "agreq_old", status: "awaiting_confirmation", title: "2 项" },
    { operations: [{ capability: "todo.update", status: "pending", target: { collection: "tasks", id: "task:other" }, text: "待办「别的」" }], requestId: "agreq_other", status: "awaiting_confirmation", title: "1 项" },
    { operations: [{ capability: "todo.update", status: "succeeded", target: { collection: "tasks", id: "task:t42" }, text: "已做的" }], requestId: "agreq_done", status: "completed", title: "1 项" },
  ];
  kit.deps.cardHistory = async () => earlier;
  await kit.sessionState.put(A, { lastMentioned: [], openItems: [], sessionId: "session:a", shownList: null, toolCards: earlier.map((card) => ({ at: NOW, requestId: card.requestId })), updatedAt: NOW });
  const result = await runToolsTurn(kit.deps, { actorId: A, cardPrepared: false, locale: "zh", message: "改到周二", references: [], requestId: "agreq_new", sessionId: "session:a" } as never);
  assert.deepEqual(superseded, ["agreq_old"], "only the waiting card about the same to-do");
  assert.match(result.text, /之前那张同一项的确认卡已作废/u);
  assert.match(result.text, /「新增待办「订会议室」」不在新卡上/u);
});

test("ledger: the superseded conversation card says a newer card replaced it, and a click on it is refused", async () => {
  const { createCardKit, decide } = await import("../services/agent-ledger-card-kit");
  const { ledgerCardAccess } = await import("../../features/agent-v1/graph/executor");
  const { conversationCardId } = await import("../../features/agent-v1/entry/confirm-boundary");
  const { expiredCardNote } = await import("../../features/agent/runtime/card-view");
  const kit = createCardKit();
  const access = ledgerCardAccess(kit.runtime, kit.now);
  await access.freeze({ intents: [{ capability: "todo.create", set: { title: "订会议室" } }], locale: "zh", requestId: "agreq_a", sessionId: "session:s" });
  assert.equal(await access.supersede!({ byRequestId: "agreq_b", requestId: "agreq_a" }), true);
  const closed = (await kit.runtime.getAction(conversationCardId("agreq_a")))!;
  assert.equal(closed.status, "expired");
  assert.match(expiredCardNote(closed)!, /对话里出了新的确认卡/u);
  const refused = await decide(kit, closed, "confirm", "d:1");
  assert.equal(refused?.reason, "CARD_EXPIRED");
  assert.match(String(refused?.message), /新的确认卡/u);
  assert.equal(await access.supersede!({ byRequestId: "agreq_c", requestId: "agreq_a" }), false, "a card no longer waiting is not closed again");
});
