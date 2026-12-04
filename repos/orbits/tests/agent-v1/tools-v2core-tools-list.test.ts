/**
 * v2 core — one function list per turn (prompt caching): all reads, account and write functions from the first call,
 * byte-identical on every call including the last (a read asked for on the last call is refused by code); limits
 * 8 model calls, 10 function calls, 30 s.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { runToolsTurn, TOOL_LOOP_EXTENSION, TOOL_LOOP_LIMITS } from "../../features/agent-v1/tools/loop";
import { READ_TOOLS, TURN_TOOLS, WRITE_TOOLS } from "../../features/agent-v1/tools/registry";
import { graphKit, recordAccessOf } from "./graph-kit";
import { A, smallWorld } from "./read-kit";

test("limits: 8 model calls, 10 function calls, 30 s", () => {
  assert.deepEqual({ ...TOOL_LOOP_LIMITS }, { modelCalls: 8, toolCalls: 10, turnMs: 30_000 });
});

test("the turn's list is every read, account and write function plus the two exits", () => {
  assert.equal(TURN_TOOLS.length, READ_TOOLS.length + WRITE_TOOLS.length + 2);
});

test("the list sent is byte-identical on every call of a turn, the last one included", async () => {
  process.env.DEEPSEEK_API_KEY ??= "test-key-not-real";
  const bodies: Record<string, unknown>[] = [];
  const fetchImplementation = (async (_url: unknown, init?: RequestInit) => {
    bodies.push(JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>);
    const calls = [{ function: { arguments: "{}", name: "list_todos" }, id: `c${bodies.length}`, type: "function" }];
    return new Response(JSON.stringify({ choices: [{ finish_reason: "stop", index: 0, message: { content: "", role: "assistant", tool_calls: calls } }], usage: { completion_tokens: 1, prompt_tokens: 1 } }), { status: 200 });
  }) as typeof fetch;
  const kit = graphKit(fetchImplementation, { now: "2026-11-15T01:00:00.000Z", records: recordAccessOf(smallWorld()) });
  const result = await runToolsTurn(kit.deps, { actorId: A, cardPrepared: false, locale: "zh", message: "待办", references: [], requestId: "agreq_list", sessionId: "session:a" } as never);
  // v5a: still reading at the limit, early in the turn: extended once (12 model calls) — the list stays the same
  assert.equal(bodies.length, TOOL_LOOP_EXTENSION.modelCalls);
  assert.equal(new Set(bodies.map((body) => JSON.stringify(body.tools))).size, 1);
  assert.equal(result.toolCalls, TOOL_LOOP_EXTENSION.modelCalls - 1, "the last call's read was refused");
  const lastResults = (bodies.at(-1)!.messages as { role: string; content: string }[]).filter((message) => message.role === "user").at(-1)!;
  assert.match(lastResults.content, /Budget reached/u);
});
