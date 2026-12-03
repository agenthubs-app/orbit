/**
 * v2 merge — the fixed context message (v2-reads' contextMessage) as the loop sends it: one user message right after
 * the system prompt and before the history, the same text on every call of the turn, memory in effect only, never a
 * contact method; no message at all when there is nothing to say.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { runToolsTurn } from "../../features/agent-v1/tools/loop";
import { graphKit, recordAccessOf } from "./graph-kit";
import { A, smallWorld } from "./read-kit";

const NOW = "2026-11-15T01:00:00.000Z";
const PROFILE = { displayName: "Mira Tanabe", email: "mira@own.example", organization: "Kumo Freight", phone: "+81-3-0000-1111", profileId: "profile:x", role: "CEO", topics: ["cold chain"], updatedAt: NOW };
const entry = (memoryId: string, content: string, extra: Record<string, unknown> = {}) => ({ appliesTo: ["all"], category: "preference", content, memoryId, revision: 1, status: "active", structured: null, validFrom: null, validUntil: null, ...extra });

function modelStub(steps: { name: string; args: Record<string, unknown> }[]) {
  process.env.DEEPSEEK_API_KEY ??= "test-key-not-real";
  const bodies: { messages: { role: string; content: string | null }[] }[] = [];
  const fetchImplementation = (async (_url: unknown, init?: RequestInit) => {
    const index = bodies.length;
    bodies.push(JSON.parse(String(init?.body ?? "{}")));
    const step = steps[index];
    if (!step) throw new Error(`unexpected model call #${index + 1}`);
    const message = { content: "", role: "assistant", tool_calls: [{ function: { arguments: JSON.stringify(step.args), name: step.name }, id: `c${index}`, type: "function" }] };
    return new Response(JSON.stringify({ choices: [{ finish_reason: "stop", index: 0, message }], usage: { completion_tokens: 1, prompt_tokens: 1 } }), { status: 200 });
  }) as typeof fetch;
  return { bodies, fetchImplementation };
}

const input = { actorId: A, cardPrepared: false, locale: "zh", message: "我有哪些待办？", references: [], requestId: "agreq_v2ctx", sessionId: "session:a" } as never;

test("the context message sits between the system prompt and the history, the same on every call, memory in effect only", async () => {
  const stub = modelStub([
    { args: {}, name: "list_todos" },
    { args: { blocks: [{ text: "好。", type: "conclusion" }], language: "zh" }, name: "reply" },
  ]);
  const kit = graphKit(stub.fetchImplementation, { now: NOW, records: recordAccessOf(smallWorld()) });
  kit.deps.memory = { snapshot: async () => ({ entries: [entry("m1", "会议时间同时写对方时区"), entry("m2", "旧规则", { validUntil: "2026-11-01" })], marks: [], settings: { allowConversationLearning: false, enabled: true }, version: 1 }) as never };
  kit.deps.account = { account: async () => ({}), cardScans: async () => null, inbox: async () => null, plans: async () => [], profile: async () => PROFILE } as never;
  kit.deps.loadMessages = async () => [{ role: "user", text: "早上好" }, { role: "assistant", text: "早上好！" }] as never;
  await runToolsTurn(kit.deps, input);
  assert.equal(stub.bodies.length, 2);
  const [first, second] = stub.bodies.map((body) => body.messages);
  assert.equal(first[0].role, "system");
  assert.equal(first[1].role, "user");
  const context = String(first[1].content);
  assert.match(context, /Mira Tanabe/u);
  assert.match(context, /Kumo Freight/u);
  assert.match(context, /会议时间同时写对方时区 \(memory:m1\)/u);
  assert.doesNotMatch(context, /旧规则|mira@own\.example|0000-1111/u, "expired memory and contact methods stay out");
  assert.equal(first[2].content, "早上好", "the history follows the context message");
  assert.equal(second[1].content, first[1].content, "the same text on the next call of the turn");
});

test("no profile and no memory in effect: the context message says so in one line (v3 exit: always there)", async () => {
  const stub = modelStub([{ args: { blocks: [{ text: "好。", type: "conclusion" }], language: "zh" }, name: "reply" }]);
  const kit = graphKit(stub.fetchImplementation, { now: NOW, records: recordAccessOf(smallWorld()) });
  kit.deps.loadMessages = async () => [] as never;
  await runToolsTurn(kit.deps, input);
  const messages = stub.bodies[0].messages;
  assert.deepEqual(messages.map((message) => message.role), ["system", "user", "user"]);
  assert.equal(messages[1].content, "Saved memory in effect today (from code): none.");
  assert.equal(messages[2].content, "我有哪些待办？");
});
