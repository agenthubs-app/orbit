/**
 * v2 fix — tool-call markup the model writes as text never reaches the user: it is stripped in the answer hygiene step
 * (reply blocks, points, the question), text beside the reply that holds markup is not used as the conclusion, and a
 * plain-text output that is a call written as text is sent back once and never delivered.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { hasToolMarkup, stripToolMarkup } from "../../features/agent-v1/tools/hygiene";
import { runToolsTurn } from "../../features/agent-v1/tools/loop";
import { graphKit, recordAccessOf } from "./graph-kit";
import { A, smallWorld } from "./read-kit";

// built from pieces so this file holds no literal call markup of the test runner's own kind
const NS = ["ant", "ml:"].join("");
const SHAPES: Record<string, string> = {
  "namespaced function_calls block": `我查一下待办。\n<${NS}function_calls>\n<${NS}invoke name="list_todos">\n<${NS}parameter name="contact">contact:c17</${NS}parameter>\n</${NS}invoke>\n</${NS}function_calls>`,
  "plain function_calls block": `<function_calls><invoke name="reply"><parameter name="blocks">[{"type":"conclusion","text":"x"}]</parameter></invoke></function_calls>`,
  "a lone invoke": `好的。<invoke name="find_people"><parameter name="said">小林</parameter></invoke>`,
  "an unclosed block": `先看日程。<function_calls><invoke name="agenda"><parameter name="from">2026-11-15`,
  "tool_call tags with JSON": `<tool_call>{"name": "list_todos", "arguments": {"status": "open"}}</tool_call>`,
  "DeepSeek call tokens": `我来查。<｜tool▁calls▁begin｜><｜tool▁call▁begin｜>function<｜tool▁sep｜>list_todos\n\`\`\`json\n{"status":"open"}\n\`\`\`<｜tool▁call▁end｜><｜tool▁calls▁end｜>`,
  "a JSON tool_use object": `Checking. {"type":"tool_use","id":"toolu_01","name":"list_todos","input":{"status":"open"}}`,
  "a JSON name + arguments object": `{"name": "find_people", "arguments": {"said": "小林"}}`,
  "Mistral TOOL_CALLS": `[TOOL_CALLS][{"name":"agenda","arguments":{}}]`,
  "a stray closing tag": `给小林的修订报价排在 11 月 18 日。</${NS}invoke>`,
};

test("hasToolMarkup sees every shape; stripToolMarkup leaves no tag, token or call object and keeps the words", () => {
  for (const [name, text] of Object.entries(SHAPES)) {
    assert.ok(hasToolMarkup(text), name);
    const out = stripToolMarkup(text);
    assert.ok(!hasToolMarkup(out), `${name}: ${out}`);
    assert.doesNotMatch(out, /<\/?[a-z:_]*(?:invoke|parameter|function_calls|tool_call)|[|｜]tool|TOOL_CALLS|"arguments"|tool_use/iu, `${name}: ${out}`);
  }
  assert.equal(stripToolMarkup(SHAPES["namespaced function_calls block"]), "我查一下待办。");
  assert.equal(stripToolMarkup(SHAPES["a lone invoke"]), "好的。");
  assert.equal(stripToolMarkup(SHAPES["an unclosed block"]), "先看日程。");
  assert.equal(stripToolMarkup(SHAPES["a stray closing tag"]), "给小林的修订报价排在 11 月 18 日。");
  assert.equal(stripToolMarkup(SHAPES["plain function_calls block"]), "");
});

test("ordinary answer text is left alone", () => {
  for (const text of ["报价 < 100 万，交期 > 30 天。", "I <3 this plan. Use a <b>bold</b> word.", "设置里的 {\"theme\": \"dark\"} 是默认值。", "参数（parameter）这个词本身没问题。", "Kevin said: \"invoke the clause\"."]) {
    assert.equal(hasToolMarkup(text), false, text);
    assert.equal(stripToolMarkup(text), text);
  }
});

/* ── through the loop ─────────────────────────────────────────────── */

type Step = { content: string; reply?: unknown[]; ask?: unknown };

function scripted(steps: Step[]) {
  process.env.DEEPSEEK_API_KEY ??= "test-key-not-real";
  const sent: unknown[] = [];
  let index = 0;
  const fetchImplementation = (async (_url: unknown, init?: { body?: string }) => {
    sent.push(JSON.parse(String(init?.body ?? "{}")));
    const step = steps[Math.min(index, steps.length - 1)];
    index += 1;
    const toolCalls = step.reply ? [{ function: { arguments: JSON.stringify({ blocks: step.reply, language: "zh", ...(step.ask ? { ask: step.ask } : {}) }), name: "reply" }, id: `c${index}`, type: "function" }] : undefined;
    return new Response(JSON.stringify({ choices: [{ finish_reason: "stop", index: 0, message: { content: step.content, role: "assistant", ...(toolCalls ? { tool_calls: toolCalls } : {}) } }], usage: { completion_tokens: 1, prompt_tokens: 1 } }), { status: 200 });
  }) as typeof fetch;
  return { fetchImplementation, sent };
}

const run = (fetchImplementation: typeof fetch) => {
  const kit = graphKit(fetchImplementation, { now: "2026-11-15T01:00:00.000Z", records: recordAccessOf(smallWorld()) });
  return runToolsTurn(kit.deps, { actorId: A, cardPrepared: false, locale: "zh", message: "给小林的修订报价排在哪天？", references: [], requestId: "agreq_markup", sessionId: "session:a" } as never);
};

const MARKUP = /<\/?[a-z:_]*(?:invoke|parameter|function_calls|tool_call)|[|｜]tool|TOOL_CALLS|tool_use|"arguments"/iu;

test("text beside the reply that holds call markup is not the conclusion; the reply's own blocks are delivered clean", async () => {
  for (const shape of Object.values(SHAPES)) {
    const { fetchImplementation } = scripted([{ content: shape, reply: [{ text: "排在 11 月 18 日。", type: "paragraph" }, { items: [{ text: `周三${SHAPES["a lone invoke"]}` }], type: "points" }] }]);
    const result = await run(fetchImplementation);
    assert.doesNotMatch(result.text, MARKUP, result.text);
    assert.equal((result.blocks[0] as { text: string }).text, "排在 11 月 18 日。");
    assert.doesNotMatch(JSON.stringify(result.blocks), MARKUP);
  }
});

test("markup inside a reply block is stripped; a block left empty is dropped", async () => {
  const { fetchImplementation } = scripted([{ content: "", reply: [{ text: `给小林的修订报价排在 11 月 18 日。${SHAPES["namespaced function_calls block"]}`, type: "conclusion" }, { text: SHAPES["plain function_calls block"], type: "paragraph" }] }]);
  const result = await run(fetchImplementation);
  assert.deepEqual(result.blocks.map((block) => [block.type, (block as { text?: string }).text]), [["conclusion", "给小林的修订报价排在 11 月 18 日。我查一下待办。"]]);
});

test("a call written as plain text is sent back once and never delivered; the next proper reply is", async () => {
  const { fetchImplementation, sent } = scripted([{ content: SHAPES["namespaced function_calls block"] }, { content: "", reply: [{ text: "排在 11 月 18 日。", type: "conclusion" }] }]);
  const result = await run(fetchImplementation);
  assert.equal(result.text, "排在 11 月 18 日。");
  assert.equal(sent.length, 2);
  const second = JSON.stringify(sent[1]);
  assert.match(second, /function call written as text/u);
});

test("a call written as plain text on every call is never delivered", async () => {
  const { fetchImplementation } = scripted([{ content: SHAPES["DeepSeek call tokens"] }]);
  const result = await run(fetchImplementation);
  assert.doesNotMatch(result.text, MARKUP);
  assert.doesNotMatch(result.text, /我来查/u, "the words beside the markup are not passed off as the answer");
});

test("markup in the reply's question is stripped", async () => {
  const { fetchImplementation } = scripted([{ content: "", reply: [{ text: "有两条待办。", type: "conclusion" }], ask: { options: [{ label: "改到周五" }, { label: "先不改" }], question: `要改日期吗？<invoke name="ask_user"></invoke>` } }]);
  const result = await run(fetchImplementation);
  assert.doesNotMatch(result.text, MARKUP);
  assert.match(result.text, /要改日期吗？/u);
});
