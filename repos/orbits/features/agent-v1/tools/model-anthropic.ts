/**
 * The tool-use engine's default model (user decision 2026-12-02): Claude Haiku 5.5 through the official SDK
 * (model.ts; ORBIT_TOOL_MODEL=deepseek selects DeepSeek).
 *
 * The engine keeps its OpenAI-style messages; this file converts them per call:
 *   - system messages → the top-level `system`, one text block each (v3 exit: the first is the fixed rules and carries
 *     a cache breakpoint; the next ones hold the turn's date and state);
 *   - an assistant message → its original Anthropic content blocks when the model wrote it (thinking blocks kept
 *     unchanged, as the API requires), else text + tool_use blocks built from the OpenAI fields. A thinking block is
 *     bound to the tool list it was made with: when this call offers a different list (the loop's last call offers only
 *     `reply`), the earlier thinking blocks are dropped — sending them is a 400 (eval 2026-12-03: 1–3 cases per run);
 *   - consecutive tool messages (and a user note that follows them) → ONE user message of tool_result blocks;
 *   - tools → { name, description, input_schema }; tool_choice auto → { type: "auto" }.
 * Thinking is adaptive (on by default; no budget, no temperature); effort from ORBIT_TOOL_EFFORT (low | medium).
 * Prompt caching (v3 exit): an explicit breakpoint on the last tool and one on the fixed system block — tools + fixed
 * rules are byte-identical on every turn of every account, so later turns read them from the cache — plus top-level
 * automatic caching for the growing conversation within a turn (3 of the 4 breakpoints).
 */
import Anthropic from "@anthropic-ai/sdk";

import type { ChatMessage, ToolCall, ToolModelResult, ToolSpec } from "./model";

export const HAIKU_MODEL = "claude-haiku-5-5";
export const HAIKU_MAX_TOKENS = 16_000;

export type HaikuEffort = "low" | "medium";

export function haikuEffort(value = process.env.ORBIT_TOOL_EFFORT): HaikuEffort {
  return value?.trim() === "low" ? "low" : "medium";
}

type ToolChoiceInput = "auto" | "none" | "required" | { type: "function"; function: { name: string } } | undefined;

export function toAnthropicToolChoice(choice: ToolChoiceInput): Anthropic.ToolChoice {
  if (choice === "none") return { type: "none" };
  if (choice === "required") return { type: "any" };
  if (choice && typeof choice === "object") return { name: choice.function.name, type: "tool" };
  return { type: "auto" };
}

export function toAnthropicTools(tools: readonly ToolSpec[], options: { cacheBreakpoint?: boolean } = {}): Anthropic.Tool[] {
  const out: Anthropic.Tool[] = tools.map((tool) => ({ description: tool.function.description, input_schema: { ...(tool.function.parameters as Record<string, unknown>), type: "object" } as Anthropic.Tool.InputSchema, name: tool.function.name }));
  // v3 exit: the tool list is the same on every turn — a breakpoint at its end caches it across turns
  if (options.cacheBreakpoint && out.length) out[out.length - 1] = { ...out[out.length - 1], cache_control: { type: "ephemeral" } };
  return out;
}

function parseArguments(text: string): Record<string, unknown> {
  try {
    const value = JSON.parse(text || "{}") as unknown;
    return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/** What an assistant message keeps of the model's answer: its blocks and the tool list they were made with. */
export interface AnthropicTurn {
  blocks: Anthropic.ContentBlockParam[];
  tools: string;
}

/** The tool list a call offers, as a signature (names in order). */
export const toolsSignature = (tools: readonly ToolSpec[]) => tools.map((tool) => tool.function.name).join(",");

const THINKING = new Set(["thinking", "redacted_thinking"]);

/** OpenAI-style messages → Anthropic `system` + `messages`; `tools` is this call's tool-list signature. */
export function toAnthropicMessages(messages: readonly ChatMessage[], tools?: string): { system: Anthropic.TextBlockParam[]; messages: Anthropic.MessageParam[] } {
  const system: Anthropic.TextBlockParam[] = [];
  const out: Anthropic.MessageParam[] = [];
  const lastUserBlocks = (): Anthropic.ContentBlockParam[] | null => {
    const last = out[out.length - 1];
    return last?.role === "user" && Array.isArray(last.content) ? (last.content as Anthropic.ContentBlockParam[]) : null;
  };
  for (const message of messages) {
    if (message.role === "system") {
      // the first system message is the fixed part: the breakpoint after it caches tools + fixed rules across turns
      if (message.content) system.push({ text: message.content, type: "text", ...(system.length === 0 ? { cache_control: { type: "ephemeral" as const } } : {}) });
      continue;
    }
    if (message.role === "tool") {
      const block: Anthropic.ToolResultBlockParam = { content: message.content, tool_use_id: message.tool_call_id, type: "tool_result" };
      const open = lastUserBlocks();
      // Tool results of one step go into ONE user message.
      if (open && open.length && open.every((item) => item.type === "tool_result")) open.push(block);
      else out.push({ content: [block], role: "user" });
      continue;
    }
    if (message.role === "user") {
      const open = lastUserBlocks();
      // A note right after a step's tool results (e.g. the budget line) joins that user message, after the results.
      if (open && open.length && open[0].type === "tool_result") open.push({ text: message.content, type: "text" });
      else out.push({ content: message.content, role: "user" });
      continue;
    }
    if (message.role !== "assistant") continue;
    const turn = message.anthropic as AnthropicTurn | undefined;
    if (turn?.blocks?.length) {
      const keep = tools === undefined || turn.tools === tools ? turn.blocks : turn.blocks.filter((block) => !THINKING.has(block.type));
      if (keep.length) {
        out.push({ content: keep, role: "assistant" });
        continue;
      }
    }
    const blocks: Anthropic.ContentBlockParam[] = [];
    if (message.content) blocks.push({ text: message.content, type: "text" });
    for (const call of message.tool_calls ?? []) blocks.push({ id: call.id, input: parseArguments(call.function.arguments), name: call.function.name, type: "tool_use" });
    if (blocks.length) out.push({ content: blocks, role: "assistant" });
  }
  // The first message must be the user's. History (the last N messages) may start with the assistant's lines: they are
  // quoted at the start of the first user message — the same words, no extra message — so the model sees what the
  // assistant said and the conversation keeps its own length. Only a history with no user message at all (not a
  // shape the engine sends) falls back to a one-line opener.
  const leading: string[] = [];
  while (out[0]?.role === "assistant") {
    const first = out.shift()!;
    const text = typeof first.content === "string" ? first.content : (first.content as Anthropic.ContentBlockParam[]).flatMap((block) => (block.type === "text" ? [block.text] : [])).join("\n");
    if (text.trim()) leading.push(text);
  }
  if (leading.length) {
    const quoted = `[Earlier in this conversation, the assistant said:]\n${leading.join("\n\n")}\n[End of the earlier assistant message.]`;
    const user = out[0];
    if (user?.role === "user") user.content = typeof user.content === "string" ? `${quoted}\n\n${user.content}` : [{ text: quoted, type: "text" }, ...(user.content as Anthropic.ContentBlockParam[])];
    else out.unshift({ content: quoted, role: "user" });
  }
  return { messages: out, system };
}

/** A response's content → the engine's text + tool calls; the raw blocks go back unchanged on the next call. */
export function fromAnthropicContent(content: readonly Anthropic.ContentBlock[]): { content: string; toolCalls: ToolCall[]; raw: Anthropic.ContentBlockParam[] } {
  const text: string[] = [];
  const toolCalls: ToolCall[] = [];
  for (const block of content) {
    if (block.type === "text") text.push(block.text);
    else if (block.type === "tool_use") toolCalls.push({ function: { arguments: JSON.stringify(block.input ?? {}), name: block.name }, id: block.id, type: "function" });
  }
  return { content: text.join(""), raw: content as unknown as Anthropic.ContentBlockParam[], toolCalls };
}

/** Total prompt tokens of a call (uncached + cache read + cache write) and output (thinking included). */
export function haikuUsage(usage: Anthropic.Usage | null | undefined): { inputTokens: number; outputTokens: number } | null {
  if (!usage) return null;
  return { inputTokens: (usage.input_tokens ?? 0) + (usage.cache_read_input_tokens ?? 0) + (usage.cache_creation_input_tokens ?? 0), outputTokens: usage.output_tokens ?? 0 };
}

export async function callHaiku(input: { messages: readonly ChatMessage[]; tools: readonly ToolSpec[]; toolChoice: ToolChoiceInput; fetchImplementation?: typeof fetch; timeoutMs: number; apiKey: string }): Promise<ToolModelResult> {
  const client = new Anthropic({ apiKey: input.apiKey, fetch: input.fetchImplementation ?? fetch, maxRetries: 0, timeout: input.timeoutMs });
  const signature = toolsSignature(input.tools);
  const { messages, system } = toAnthropicMessages(input.messages, signature);
  try {
    const response = await client.messages.create({
      cache_control: { type: "ephemeral" },
      max_tokens: HAIKU_MAX_TOKENS,
      messages,
      model: HAIKU_MODEL,
      output_config: { effort: haikuEffort() },
      ...(system.length ? { system } : {}),
      ...(input.tools.length ? { tool_choice: toAnthropicToolChoice(input.toolChoice), tools: toAnthropicTools(input.tools, { cacheBreakpoint: true }) } : {}),
    });
    const { content, raw, toolCalls } = fromAnthropicContent(response.content);
    return { anthropic: { blocks: raw, tools: signature } satisfies AnthropicTurn, content, ok: true, toolCalls, usage: haikuUsage(response.usage) };
  } catch (error) {
    if (error instanceof Anthropic.APIConnectionTimeoutError) return { message: `no answer within ${input.timeoutMs} ms`, ok: false, reason: "timeout" };
    if (error instanceof Anthropic.APIConnectionError) return { message: error.message, ok: false, reason: "network" };
    if (error instanceof Anthropic.APIError) return { message: `status ${error.status}`, ok: false, reason: "http", status: error.status };
    return { message: error instanceof Error ? error.message : String(error), ok: false, reason: "malformed" };
  }
}
