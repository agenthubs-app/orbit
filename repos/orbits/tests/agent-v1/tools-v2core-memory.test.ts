/**
 * v2 core — memory validity: a saved entry outside its validFrom / validUntil is given to the model nowhere (the
 * event-search preferences, list_memories, the standing rules in the conversation state).
 */
import assert from "node:assert/strict";
import test from "node:test";

import { listMemories } from "../../features/agent-v1/tools/account";
import { searchEvents } from "../../features/agent-v1/tools/events";
import { runToolsTurn } from "../../features/agent-v1/tools/loop";
import { memoryInEffect } from "../../features/agent-v1/tools/context";
import { newToolTurn } from "../../features/agent-v1/tools/turn";
import { graphKit, recordAccessOf } from "./graph-kit";
import { A, smallWorld } from "./read-kit";

const NOW = "2026-11-15T01:00:00.000Z";
const entry = (memoryId: string, extra: Record<string, unknown> = {}) => ({ appliesTo: ["all"], category: "constraint", content: `rule ${memoryId}`, memoryId, revision: 1, status: "active", structured: null, validFrom: null, validUntil: null, ...extra });
const memory = { entries: [entry("current"), entry("expired", { validUntil: "2026-11-01" }), entry("future", { validFrom: "2026-12-01T00:00:00.000Z" }), entry("today", { validUntil: "2026-11-15" })], settings: { allowConversationLearning: false, enabled: true } };

test("memoryInEffect: inside the dates (inclusive, in the user's zone) or without dates", () => {
  const turn = { now: NOW, timeZone: "Asia/Tokyo" };
  assert.deepEqual(memory.entries.filter((item) => memoryInEffect(item, turn)).map((item) => item.memoryId), ["current", "today"]);
  assert.equal(memoryInEffect({ status: "deleted" }, turn), false);
});

test("list_memories and search_events leave out entries outside their dates", async () => {
  const kit = graphKit((async () => new Response("{}")) as typeof fetch, { now: NOW, records: recordAccessOf(smallWorld()) });
  const turn = newToolTurn(kit.deps, { actorId: A, locale: "zh", message: "x", requestId: "agreq_m", sessionId: "session:a" }, "Asia/Tokyo");
  turn.memory = memory as never;
  const listed = (await listMemories(turn, {})) as { items: { ref: string }[] };
  assert.deepEqual(listed.items.map((item) => item.ref), ["memory:current", "memory:today"]);
  const events = (await searchEvents(turn, { include_past: true })) as { saved_event_preferences?: { ref: string }[] };
  assert.deepEqual(events.saved_event_preferences?.map((item) => item.ref), ["memory:current", "memory:today"]);
});

test("the standing rules in the conversation state leave out expired entries", async () => {
  process.env.DEEPSEEK_API_KEY ??= "test-key-not-real";
  const bodies: Record<string, unknown>[] = [];
  const fetchImplementation = (async (_url: unknown, init?: RequestInit) => {
    bodies.push(JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>);
    return new Response(JSON.stringify({ choices: [{ finish_reason: "stop", index: 0, message: { content: "", role: "assistant", tool_calls: [{ function: { arguments: JSON.stringify({ blocks: [{ text: "好。", type: "conclusion" }], language: "zh" }), name: "reply" }, id: "c0", type: "function" }] } }], usage: { completion_tokens: 1, prompt_tokens: 1 } }), { status: 200 });
  }) as typeof fetch;
  const kit = graphKit(fetchImplementation, { now: NOW, records: recordAccessOf(smallWorld()) });
  kit.deps.memory = { snapshot: async () => memory as never };
  await runToolsTurn(kit.deps, { actorId: A, cardPrepared: false, locale: "zh", message: "你好", references: [], requestId: "agreq_rules", sessionId: "session:a" } as never);
  const system = JSON.stringify(bodies[0].messages);
  assert.match(system, /rule current/u);
  assert.doesNotMatch(system, /rule expired|rule future/u);
});
