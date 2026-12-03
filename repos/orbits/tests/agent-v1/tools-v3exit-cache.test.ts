/**
 * v3 exit (round 2, item H) — prompt caching on the Claude path, checked on the request itself: a breakpoint at the end
 * of the tool list and one on the fixed system block (tools + fixed rules are byte-identical on every turn, account and
 * language), this turn's date and state in a second system block after it, top-level automatic caching for the turn's
 * growing conversation — at most 4 breakpoints. On the DeepSeek path the two parts are one system message, fixed first.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { runToolsTurn } from "../../features/agent-v1/tools/loop";
import { systemPromptParts } from "../../features/agent-v1/tools/prompt";
import { kitOf, modelStub } from "./v3exit-kit";

type Body = { cache_control?: unknown; system: { text: string; cache_control?: unknown }[]; tools: { name: string; cache_control?: unknown }[]; messages: { role: string; content: unknown }[] };

function claudeStub(steps: { name: string; input: Record<string, unknown> }[]) {
  const bodies: Body[] = [];
  const fetchImplementation = (async (_url: unknown, init?: RequestInit) => {
    const index = bodies.length;
    bodies.push(JSON.parse(String(init?.body ?? "{}")) as Body);
    const step = steps[index];
    if (!step) throw new Error(`unexpected model call #${index + 1}`);
    const content = [{ id: `toolu_${index}`, input: step.input, name: step.name, type: "tool_use" }];
    return new Response(JSON.stringify({ content, id: `msg_${index}`, model: "claude-haiku-5-5", role: "assistant", stop_reason: "tool_use", stop_sequence: null, type: "message", usage: { cache_creation_input_tokens: 0, cache_read_input_tokens: 0, input_tokens: 10, output_tokens: 5 } }), { headers: { "content-type": "application/json" }, status: 200 });
  }) as typeof fetch;
  return { bodies, fetchImplementation };
}

async function onClaude<T>(run: () => Promise<T>): Promise<T> {
  const before = { key: process.env.ANTHROPIC_API_KEY, model: process.env.ORBIT_TOOL_MODEL };
  process.env.ORBIT_TOOL_MODEL = "haiku";
  process.env.ANTHROPIC_API_KEY = "test-key-not-real";
  try {
    return await run();
  } finally {
    process.env.ORBIT_TOOL_MODEL = before.model;
    if (before.key === undefined) delete process.env.ANTHROPIC_API_KEY;
    else process.env.ANTHROPIC_API_KEY = before.key;
  }
}

const breakpoints = (body: Body) => (body.cache_control ? 1 : 0) + body.tools.filter((tool) => tool.cache_control).length + body.system.filter((block) => block.cache_control).length + JSON.stringify(body.messages).split("\"cache_control\"").length - 1;

test("the request: a breakpoint on the last tool and on the fixed system block, the turn's part after it, ≤ 4 breakpoints", async () => {
  await onClaude(async () => {
    const stub = claudeStub([{ input: { contact: "contact:contact:c17" }, name: "list_notes" }, { input: { language: "zh", text: "小林有两篇笔记。" }, name: "reply" }]);
    const kit = kitOf(stub.fetchImplementation);
    await runToolsTurn(kit.deps, kit.input("小林的笔记"));
    assert.equal(stub.bodies.length, 2);
    for (const body of stub.bodies) {
      assert.deepEqual(body.tools.at(-1)!.cache_control, { type: "ephemeral" }, "the end of the tool list");
      assert.equal(body.tools.filter((tool) => tool.cache_control).length, 1, "only the last tool");
      assert.equal(body.system.length, 2);
      assert.deepEqual(body.system[0].cache_control, { type: "ephemeral" }, "the fixed rules");
      assert.equal(body.system[1].cache_control, undefined, "the turn's part is after the breakpoint");
      assert.match(body.system[1].text, /^Today is 2026-11-15 \(Sunday\)/u);
      assert.doesNotMatch(body.system[0].text, /2026-11-15|Conversation state|language setting is/u, "nothing that changes per turn in the fixed part");
      assert.deepEqual(body.cache_control, { type: "ephemeral" }, "automatic caching for the turn's conversation");
      assert.ok(breakpoints(body) <= 4, `${breakpoints(body)} breakpoints`);
    }
    assert.equal(JSON.stringify(stub.bodies[0].tools), JSON.stringify(stub.bodies[1].tools), "the same tool list on every call");
  });
});

test("the cached prefix is byte-identical across turns, days, languages and conversation states", async () => {
  const one = systemPromptParts({ locale: "zh", now: "2026-11-15T01:00:00.000Z", state: "Recently mentioned: 小林健 (contact:c17)", timeZone: "Asia/Tokyo" });
  const two = systemPromptParts({ locale: "en", now: "2026-12-01T09:30:00.000Z", state: "", timeZone: "America/New_York" });
  assert.equal(one.fixed, two.fixed);
  assert.notEqual(one.turn, two.turn);
  await onClaude(async () => {
    const tools: string[] = [];
    const systems: string[] = [];
    for (const [message, now] of [["小林的笔记", "2026-11-15T01:00:00.000Z"], ["今週の予定は？", "2026-11-18T03:00:00.000Z"]] as const) {
      const stub = claudeStub([{ input: { language: "zh", text: "好的，这就是答案。" }, name: "reply" }]);
      const kit = kitOf(stub.fetchImplementation, { now });
      await runToolsTurn(kit.deps, kit.input(message));
      tools.push(JSON.stringify(stub.bodies[0].tools));
      systems.push(JSON.stringify(stub.bodies[0].system[0]));
    }
    assert.equal(tools[0], tools[1]);
    assert.equal(systems[0], systems[1]);
  });
});

test("DeepSeek path: one system message, the fixed rules first and this turn's part after", async () => {
  const stub = modelStub([[{ args: { language: "zh", text: "好的，这就是答案。" }, name: "reply" }]]);
  const kit = kitOf(stub.fetchImplementation);
  await runToolsTurn(kit.deps, kit.input("你好"));
  const systems = stub.bodies[0].messages.filter((message) => message.role === "system");
  assert.equal(systems.length, 1);
  assert.ok(String(systems[0].content).startsWith("You are Orbit's assistant."));
  assert.match(String(systems[0].content), /Rules for changes:[\s\S]*Today is 2026-11-15[\s\S]*Conversation state/u);
});
