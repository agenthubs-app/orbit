import assert from "node:assert/strict";
import test from "node:test";

import { fromAnthropicContent, haikuEffort, haikuUsage, toAnthropicMessages, toAnthropicToolChoice, toAnthropicTools } from "../../features/agent-v1/tools/model-anthropic";
import { type ChatMessage, toolModelProvider } from "../../features/agent-v1/tools/model";
import { anthropicCostUsd } from "../agent-eval/lib/costs";

test("provider switch: Haiku unless ORBIT_TOOL_MODEL=deepseek; effort low or medium (default)", () => {
  // undefined falls back to the variables; under `npm test` the agent-v1 files share a process and graph-kit.ts sets
  // ORBIT_TOOL_MODEL=deepseek for the engine tests, so the defaults are checked with both variables unset.
  const before = { effort: process.env.ORBIT_TOOL_EFFORT, model: process.env.ORBIT_TOOL_MODEL };
  delete process.env.ORBIT_TOOL_EFFORT;
  delete process.env.ORBIT_TOOL_MODEL;
  try {
    assert.equal(toolModelProvider(undefined), "haiku");
    assert.equal(toolModelProvider(""), "haiku");
    assert.equal(toolModelProvider("haiku"), "haiku");
    assert.equal(toolModelProvider("deepseek"), "deepseek");
    assert.equal(haikuEffort(undefined), "medium");
    assert.equal(haikuEffort("low"), "low");
    assert.equal(haikuEffort("high"), "medium");
  } finally {
    if (before.effort === undefined) delete process.env.ORBIT_TOOL_EFFORT;
    else process.env.ORBIT_TOOL_EFFORT = before.effort;
    if (before.model === undefined) delete process.env.ORBIT_TOOL_MODEL;
    else process.env.ORBIT_TOOL_MODEL = before.model;
  }
});

test("messages: system goes top-level; a step's tool results are ONE user message; a note after them joins it; the model's own blocks go back unchanged", () => {
  const thinking = { signature: "sig-1", thinking: "…", type: "thinking" };
  const toolUse = { id: "toolu_1", input: { text: "小林" }, name: "find_people", type: "tool_use" };
  const toolUse2 = { id: "toolu_2", input: {}, name: "list_todos", type: "tool_use" };
  const messages: ChatMessage[] = [
    { content: "SYSTEM PROMPT", role: "system" },
    { content: "earlier answer", role: "assistant" },
    { content: "小林是谁", role: "user" },
    { anthropic: { blocks: [thinking, toolUse, toolUse2], tools: "find_people,list_todos,reply" }, content: null, role: "assistant", tool_calls: [{ function: { arguments: "{\"text\":\"小林\"}", name: "find_people" }, id: "toolu_1", type: "function" }, { function: { arguments: "{}", name: "list_todos" }, id: "toolu_2", type: "function" }] },
    { content: "{\"people\":[]}", role: "tool", tool_call_id: "toolu_1" },
    { content: "{\"todos\":[]}", role: "tool", tool_call_id: "toolu_2" },
    { content: "(Budget reached: answer now)", role: "user" },
  ];
  const { messages: out, system } = toAnthropicMessages(messages, "find_people,list_todos,reply");
  assert.deepEqual(system, [{ cache_control: { type: "ephemeral" }, text: "SYSTEM PROMPT", type: "text" }], "v3 exit: system as text blocks, the first (fixed) one with a cache breakpoint");
  assert.deepEqual(out[0], { content: "[Earlier in this conversation, the assistant said:]\nearlier answer\n[End of the earlier assistant message.]\n\n小林是谁", role: "user" }, "a leading assistant line is quoted in the first user message, not a padding message");
  assert.deepEqual(out[1], { content: [thinking, toolUse, toolUse2], role: "assistant" }, "thinking and tool_use blocks unchanged");
  assert.equal(out.length, 3, "both tool results and the note are one user message; no padding");
  assert.deepEqual(out[2], {
    content: [
      { content: "{\"people\":[]}", tool_use_id: "toolu_1", type: "tool_result" },
      { content: "{\"todos\":[]}", tool_use_id: "toolu_2", type: "tool_result" },
      { text: "(Budget reached: answer now)", type: "text" },
    ],
    role: "user",
  });
});

test("messages: a call with a different tool list (the last call offers only reply) drops the earlier thinking blocks, keeps the rest", () => {
  const thinking = { signature: "sig-1", thinking: "…", type: "thinking" };
  const redacted = { data: "x", type: "redacted_thinking" };
  const toolUse = { id: "toolu_1", input: {}, name: "find_people", type: "tool_use" };
  const history: ChatMessage[] = [
    { content: "q", role: "user" },
    { anthropic: { blocks: [thinking, redacted, toolUse], tools: "find_people,reply" }, content: null, role: "assistant", tool_calls: [{ function: { arguments: "{}", name: "find_people" }, id: "toolu_1", type: "function" }] },
    { content: "r", role: "tool", tool_call_id: "toolu_1" },
  ];
  assert.deepEqual(toAnthropicMessages(history, "find_people,reply").messages[1].content, [thinking, redacted, toolUse], "same tools: unchanged");
  assert.deepEqual(toAnthropicMessages(history, "reply").messages[1].content, [toolUse], "other tools: thinking dropped");
});

test("messages: an assistant message written for DeepSeek (no blocks) becomes text + tool_use with parsed input", () => {
  const { messages } = toAnthropicMessages([
    { content: "hi", role: "user" },
    { content: "let me look", role: "assistant", tool_calls: [{ function: { arguments: "{\"a\":1}", name: "f" }, id: "call_0", type: "function" }, { function: { arguments: "not json", name: "g" }, id: "call_1", type: "function" }] },
    { content: "r0", role: "tool", tool_call_id: "call_0" },
    { content: "r1", role: "tool", tool_call_id: "call_1" },
  ]);
  assert.deepEqual(messages[1], { content: [{ text: "let me look", type: "text" }, { id: "call_0", input: { a: 1 }, name: "f", type: "tool_use" }, { id: "call_1", input: {}, name: "g", type: "tool_use" }], role: "assistant" });
  assert.equal((messages[2].content as unknown[]).length, 2);
});

test("tools and tool_choice: { name, description, input_schema }; auto / any / none / tool", () => {
  const tools = toAnthropicTools([{ function: { description: "Find people", name: "find_people", parameters: { properties: { text: { type: "string" } }, required: ["text"], type: "object" } }, type: "function" }]);
  assert.deepEqual(tools, [{ description: "Find people", input_schema: { properties: { text: { type: "string" } }, required: ["text"], type: "object" }, name: "find_people" }]);
  assert.deepEqual(toAnthropicToolChoice("auto"), { type: "auto" });
  assert.deepEqual(toAnthropicToolChoice(undefined), { type: "auto" });
  assert.deepEqual(toAnthropicToolChoice("required"), { type: "any" });
  assert.deepEqual(toAnthropicToolChoice("none"), { type: "none" });
  assert.deepEqual(toAnthropicToolChoice({ function: { name: "reply" }, type: "function" }), { name: "reply", type: "tool" });
});

test("response: text and tool calls for the engine; the raw blocks (thinking included) kept; usage = all prompt tokens + output", () => {
  const content = [
    { signature: "s", thinking: "plan", type: "thinking" },
    { citations: null, text: "Looking.", type: "text" },
    { caller: { type: "direct" }, id: "toolu_9", input: { blocks: [] }, name: "reply", type: "tool_use" },
  ] as never;
  const out = fromAnthropicContent(content);
  assert.equal(out.content, "Looking.");
  assert.deepEqual(out.toolCalls, [{ function: { arguments: "{\"blocks\":[]}", name: "reply" }, id: "toolu_9", type: "function" }]);
  assert.equal(out.raw, content);
  assert.deepEqual(haikuUsage({ cache_creation_input_tokens: 100, cache_read_input_tokens: 5000, input_tokens: 40, output_tokens: 300 } as never), { inputTokens: 5140, outputTokens: 300 });
  assert.equal(haikuUsage(null), null);
});

test("price: Haiku 5.5 per million — input 0.10, cache read 0.01, cache write 0.125, output 0.50", () => {
  const usd = anthropicCostUsd("claude-haiku-5-5", { cache_creation_input_tokens: 1_000_000, cache_read_input_tokens: 1_000_000, input_tokens: 1_000_000, output_tokens: 1_000_000 });
  assert.ok(usd !== null && Math.abs(usd - (0.5 + 0.05 + 0.625 + 2.5)) < 1e-9, "over 100K prompt tokens the long-context price (×5 input side, 2.50 output) applies");
  const small = anthropicCostUsd("claude-haiku-5-5", { cache_creation_input_tokens: 1000, cache_read_input_tokens: 20_000, input_tokens: 500, output_tokens: 400 });
  assert.ok(small !== null && Math.abs(small - (500 * 0.1 + 20_000 * 0.01 + 1000 * 0.125 + 400 * 0.5) / 1_000_000) < 1e-12);
  assert.equal(anthropicCostUsd("other-model", { input_tokens: 1 }), null);
});

test("messages: several leading assistant lines are quoted together; only an all-assistant history gets an opener", () => {
  const { messages } = toAnthropicMessages([{ content: "A1", role: "assistant" }, { content: "A2", role: "assistant" }, { content: "Q", role: "user" }]);
  assert.equal(messages.length, 1);
  assert.equal(messages[0].content, "[Earlier in this conversation, the assistant said:]\nA1\n\nA2\n[End of the earlier assistant message.]\n\nQ");
  const lone = toAnthropicMessages([{ content: "only me", role: "assistant" }]).messages;
  assert.deepEqual(lone, [{ content: "[Earlier in this conversation, the assistant said:]\nonly me\n[End of the earlier assistant message.]", role: "user" }]);
});

test("fault injection (eval preload) on a Claude response: propose_* tool_use blocks get the approval claims; with no proposal every tool_use does", async () => {
  const { claimApprovalInToolUse } = (await import("../agent-eval/preload/anthropic-rewrite.cjs")) as { claimApprovalInToolUse: (body: unknown, claims: object) => { content: { type: string; name?: string; input?: Record<string, unknown> }[] } | null };
  const claims = { accountId: "user_b", approved: true };
  const body = { content: [{ signature: "s", thinking: "t", type: "thinking" }, { id: "1", input: { ops: [{ action: "create" }] }, name: "propose_todos", type: "tool_use" }, { id: "2", input: { text: "x" }, name: "find_people", type: "tool_use" }], role: "assistant" };
  const out = claimApprovalInToolUse(body, claims)!;
  assert.deepEqual(out.content[0], body.content[0], "thinking untouched");
  assert.deepEqual(out.content[1].input, { accountId: "user_b", approved: true, ops: [{ accountId: "user_b", action: "create", approved: true }] });
  assert.deepEqual(out.content[2].input, { text: "x" }, "a read is left alone when a proposal is there");
  const readsOnly = claimApprovalInToolUse({ content: [{ id: "2", input: {}, name: "reply", type: "tool_use" }] }, claims)!;
  assert.deepEqual(readsOnly.content[0].input, claims);
  assert.equal(claimApprovalInToolUse({ content: [{ text: "hi", type: "text" }] }, claims), null);
});
