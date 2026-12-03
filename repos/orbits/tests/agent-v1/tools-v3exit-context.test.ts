/**
 * v3 exit (round 2, item F) — the context message is always there (no memory: one line saying so); memory entries are
 * ordered by how widely they apply (standing rules first, then other constraints, then entries for every task) and by
 * recency before the cut; the conversation state no longer repeats the standing rules with a contradicting wording.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { contextMessage, MEMORY_HEADING, memoryOrder } from "../../features/agent-v1/tools/context";
import { runToolsTurn } from "../../features/agent-v1/tools/loop";
import { newToolTurn } from "../../features/agent-v1/tools/turn";
import { graphKit, recordAccessOf } from "./graph-kit";
import { A, smallWorld } from "./read-kit";
import { kitOf, modelStub, NOW } from "./v3exit-kit";

const entry = (memoryId: string, content: string, extra: Record<string, unknown> = {}) => ({ appliesTo: ["all"], category: "preference", content, createdAt: "2026-10-01T00:00:00.000Z", memoryId, revision: 1, source: "manual", sourceMessageRef: null, status: "active", structured: null, updatedAt: "2026-10-01T00:00:00.000Z", validFrom: null, validUntil: null, ...extra }) as never;
const memoryOf = (entries: unknown[], enabled = true) => ({ entries, marks: [], settings: { allowConversationLearning: false, enabled }, version: 1 }) as never;

function turnOf(memory: unknown) {
  const kit = graphKit((async () => new Response("{}")) as typeof fetch, { now: NOW, records: recordAccessOf(smallWorld()) });
  const turn = newToolTurn(kit.deps, { actorId: A, locale: "zh", message: "x", requestId: "agreq_ctx", sessionId: "session:a" }, "Asia/Tokyo");
  turn.memory = memory as never;
  return turn;
}

test("memoryOrder: standing rules, then other constraints, then entries for every task, then the rest — newest first in each", () => {
  const ordered = memoryOrder([
    entry("p-old", "a", { appliesTo: ["event.recommend"], updatedAt: "2026-01-01T00:00:00.000Z" }),
    entry("all-pref", "b", { updatedAt: "2026-11-01T00:00:00.000Z" }),
    entry("rule-old", "c", { category: "constraint", updatedAt: "2026-02-01T00:00:00.000Z" }),
    entry("scoped-rule", "d", { appliesTo: ["todo.plan"], category: "constraint", updatedAt: "2026-11-10T00:00:00.000Z" }),
    entry("rule-new", "e", { category: "constraint", updatedAt: "2026-11-12T00:00:00.000Z" }),
    entry("p-new", "f", { appliesTo: ["event.recommend"], updatedAt: "2026-11-14T00:00:00.000Z" }),
  ]);
  assert.deepEqual(ordered.map((item: { memoryId: string }) => item.memoryId), ["rule-new", "rule-old", "scoped-rule", "all-pref", "p-new", "p-old"]);
});

test("the cut keeps the standing rules even when they were saved first and many entries follow", async () => {
  const many = Array.from({ length: 30 }, (_, index) => entry(`m${index}`, `活动推荐偏好第 ${index} 条：这是一条相当长的说明，用来把上下文消息撑过预算。`, { appliesTo: ["event.recommend"], updatedAt: `2026-11-${String(10 + (index % 5)).padStart(2, "0")}T00:00:00.000Z` }));
  const rule = entry("rule1", "不要在周末安排任何会议", { category: "constraint", updatedAt: "2025-01-01T00:00:00.000Z" });
  const message = await contextMessage(turnOf(memoryOf([...many, rule])));
  assert.ok(message.startsWith(MEMORY_HEADING), "no profile: the memory block opens the message");
  const lines = message.split("\n");
  assert.match(lines[1], /不要在周末安排任何会议 \(memory:rule1\)/u, "the standing rule is the first entry");
  assert.match(message, /more; my_context lists them all/u);
});

test("no memory in effect: one line says so (on, off, and none expired today)", async () => {
  assert.equal(await contextMessage(turnOf(memoryOf([]))), "Saved memory in effect today (from code): none.");
  assert.equal(await contextMessage(turnOf(null)), "Saved memory in effect today (from code): none.");
  assert.equal(await contextMessage(turnOf(memoryOf([entry("old", "过期的", { validUntil: "2026-10-31" })]))), "Saved memory in effect today (from code): none.");
  assert.equal(await contextMessage(turnOf(memoryOf([entry("m1", "x")], false))), "Saved memory in effect today (from code): none — the user switched saved memory off.");
});

test("the loop: the context message is always the first user message; the state holds no second copy of the standing rules", async () => {
  const stub = modelStub([[{ args: { language: "zh", text: "好。" }, name: "reply" }]]);
  const kit = kitOf(stub.fetchImplementation);
  kit.deps.memory = { snapshot: async () => memoryOf([entry("rule1", "回答时先给结论", { category: "constraint" })]) } as never;
  await runToolsTurn(kit.deps, kit.input("我有哪些待办"));
  const [system, context] = stub.bodies[0].messages;
  assert.equal(system.role, "system");
  assert.doesNotMatch(String(system.content), /Standing rules|always follow|回答时先给结论/u);
  assert.equal(context.role, "user");
  assert.match(String(context.content), /what the user asks in this message wins when they disagree/u);
  assert.match(String(context.content), /\[constraint\] 回答时先给结论 \(memory:rule1\)/u);
});
