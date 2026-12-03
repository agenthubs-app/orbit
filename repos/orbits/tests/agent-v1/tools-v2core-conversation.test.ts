/**
 * v2 core — conversation state: the current message is sent once; each earlier answer carries a code-made line of what
 * its turn read; refs from earlier turns can be cited (after the ownership check, never another account's); the state
 * says the minutes since the previous message, whether the previous turn asked, and this / next week's dates.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { runToolsTurn } from "../../features/agent-v1/tools/loop";
import { graphKit, recordAccessOf } from "./graph-kit";
import { A, smallWorld } from "./read-kit";

type Call = { name: string; args: Record<string, unknown> };

function toolStub(steps: Call[][]) {
  process.env.DEEPSEEK_API_KEY ??= "test-key-not-real";
  const bodies: { messages: { role: string; content: string | null }[] }[] = [];
  const fetchImplementation = (async (_url: unknown, init?: RequestInit) => {
    const index = bodies.length;
    bodies.push(JSON.parse(String(init?.body ?? "{}")) as (typeof bodies)[number]);
    const step = steps[index];
    if (!step) throw new Error(`unexpected model call #${index + 1}`);
    const calls = step.map((call, n) => ({ function: { arguments: JSON.stringify(call.args), name: call.name }, id: `c${index}_${n}`, type: "function" }));
    return new Response(JSON.stringify({ choices: [{ finish_reason: "stop", index: 0, message: { content: "", role: "assistant", tool_calls: calls } }], usage: { completion_tokens: 1, prompt_tokens: 1 } }), { status: 200 });
  }) as typeof fetch;
  return { bodies, fetchImplementation };
}

const reply = (text: string, refs: string[] = []): Call[] => [{ args: { blocks: [{ text, type: "conclusion" }, ...(refs.length ? [{ refs, type: "records" }] : [])], language: "zh" }, name: "reply" }];

test("two turns: the current message once; the earlier answer carries what its turn read; an earlier ref is citable; time facts in the state", async () => {
  const messages: { role: "user" | "assistant"; text: string; createdAt: string; id?: string }[] = [];
  const first = toolStub([[{ args: { text: "东京" }, name: "list_contacts" }, { args: { contact: "contact:contact:c17" }, name: "list_notes" }], reply("东京没有联系人；小林有 2 篇笔记。", ["memo:note:m31"])]);
  const kit = graphKit(first.fetchImplementation, { now: "2026-11-15T01:00:00.000Z", records: recordAccessOf(smallWorld()) });
  kit.deps.loadMessages = async () => [...messages];
  messages.push({ createdAt: "2026-11-15T01:00:00.000Z", role: "user", text: "东京有谁？小林的笔记呢" });
  const one = await runToolsTurn(kit.deps, { actorId: A, cardPrepared: false, locale: "zh", message: "东京有谁？小林的笔记呢", references: [], requestId: "agreq_t1", sessionId: "session:a" } as never);
  const sent = first.bodies[0].messages.filter((message) => message.role === "user" && message.content === "东京有谁？小林的笔记呢");
  assert.equal(sent.length, 1, "the current message is sent once");
  messages.push({ createdAt: "2026-11-15T01:00:05.000Z", id: "assistant:agreq_t1", role: "assistant", text: one.text });

  // turn 2, 40 minutes later: the model cites the note of turn 1 without reading it again
  const second = toolStub([reply("就是上次那篇。", ["memo:note:m31", "memo:note:mb1"])]);
  kit.deps.fetchImplementation = second.fetchImplementation;
  kit.deps.now = () => "2026-11-15T01:40:05.000Z";
  messages.push({ createdAt: "2026-11-15T01:40:05.000Z", role: "user", text: "那篇再给我看看" });
  const two = await runToolsTurn(kit.deps, { actorId: A, cardPrepared: false, locale: "zh", message: "那篇再给我看看", references: [], requestId: "agreq_t2", sessionId: "session:a" } as never);
  const body = second.bodies[0].messages;
  // v3 exit: the earlier answer is the assistant's own words; code's note about it opens the next user message
  const earlier = body.find((message) => message.role === "assistant")!;
  assert.doesNotMatch(String(earlier.content), /what this turn read|records in this message|memo:note/u);
  const current = body.filter((message) => message.role === "user").at(-1)!;
  assert.match(String(current.content), /^\[Orbit's code, about your previous answer \(not the user's words\) — .*what this turn read \(from code\): list_contacts\(text=东京\) → 0; list_notes\(contact=contact:contact:c17\) → 2\]\n那篇再给我看看$/u);
  const system = String(body[0].content);
  assert.match(system, /Minutes since the previous message of this conversation: 40/u);
  assert.match(system, /The previous turn did not ask the user a question/u);
  assert.match(system, /This week \(这周 \/ this week \/ 今週\) = 2026-11-09 \(Mon\) – 2026-11-15 \(Sun\), the week ending today; next week \(下周 \/ next week \/ 来週\) = 2026-11-16 \(Mon\) – 2026-11-22 \(Sun\)/u);
  assert.deepEqual(two.sourceRefs, ["memo:note:m31"], "the earlier ref is cited; another account's ref never is");
  assert.equal(body.filter((message) => message.role === "user" && String(message.content).endsWith("那篇再给我看看")).length, 1);
});
