/**
 * The tool-use model adapter (tool-use rewrite r0): DeepSeek chat/completions with `tools` and `tool_choice: "auto"`
 * (OpenAI-compatible; the model may ask for several tool calls in one reply). One HTTP per call, a per-call timeout,
 * the round's usage meter (models/usage-meter.ts) and the trace context with node `tools`, so the eval preload records
 * and prices the call like every other model call. Contact methods the user did not type never reach the model
 * (scrubModelInput on every text sent).
 */
import { scrubModelInput } from "../domains/contact/field-grants";
import { mainModelName } from "../models/main";
import { meteredModelCall } from "../models/usage-meter";
import { emitTrace, runWithTraceContext } from "../observability/trace";
import { callHaiku, HAIKU_MODEL } from "./model-anthropic";

export const DEEPSEEK_CHAT_ENDPOINT = "https://api.deepseek.com/chat/completions";
export const TOOL_MODEL_TIMEOUT_MS = 20_000;

/**
 * The tool engine's model (user decision 2026-12-02): Claude Haiku 5.5 by default; ORBIT_TOOL_MODEL=deepseek selects
 * DeepSeek. Production configuration is not changed by this code alone (deploying it needs the user's approval).
 */
export function toolModelProvider(value = process.env.ORBIT_TOOL_MODEL): "deepseek" | "haiku" {
  return value?.trim() === "deepseek" ? "deepseek" : "haiku";
}

export interface ToolCall {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
}

export type ChatMessage =
  | { role: "system" | "user"; content: string }
  | { role: "assistant"; content: string | null; tool_calls?: ToolCall[]; /** Haiku only: the model's own content blocks, sent back unchanged. */ anthropic?: unknown }
  | { role: "tool"; tool_call_id: string; content: string };

export interface ToolSpec {
  type: "function";
  function: { name: string; description: string; parameters: Record<string, unknown> };
}

export type ToolModelResult =
  | { ok: true; content: string; toolCalls: ToolCall[]; usage: { inputTokens: number; outputTokens: number } | null; anthropic?: unknown }
  | { ok: false; reason: "timeout" | "http" | "network" | "malformed" | "no_key"; message: string; status?: number };

export interface ToolModelCall {
  requestId: string;
  messages: readonly ChatMessage[];
  tools: readonly ToolSpec[];
  fetchImplementation?: typeof fetch;
  timeoutMs?: number;
  /** The turn's deadline (epoch ms): the call's timeout never runs past it. */
  deadline?: number;
  apiKey?: string | null;
  /** "auto" by default; "none" or a named function to force the last answer. */
  toolChoice?: "auto" | "none" | "required" | { type: "function"; function: { name: string } };
}

function scrubbed(messages: readonly ChatMessage[], requestId: string): { messages: ChatMessage[]; withheld: number } {
  let withheld = 0;
  const scrub = (text: string) => {
    const out = scrubModelInput(text, requestId);
    withheld += out.withheld;
    return out.text;
  };
  const out = messages.map((message): ChatMessage => {
    if (message.role === "assistant") return { ...message, content: message.content === null ? null : scrub(message.content) };
    return { ...message, content: scrub(message.content) } as ChatMessage;
  });
  return { messages: out, withheld };
}

/** v3 exit: the system parts (fixed rules, then the turn's state) as ONE system message for an OpenAI-style endpoint. */
export function joinedSystem(messages: readonly ChatMessage[]): ChatMessage[] {
  const system = messages.filter((message) => message.role === "system").map((message) => message.content as string).filter(Boolean);
  const rest = messages.filter((message) => message.role !== "system");
  return system.length ? [{ content: system.join("\n\n"), role: "system" }, ...rest] : rest;
}

function parseToolCalls(value: unknown): ToolCall[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item, index) => {
    const call = item as { id?: unknown; function?: { name?: unknown; arguments?: unknown } };
    if (!call?.function || typeof call.function.name !== "string") return [];
    const args = typeof call.function.arguments === "string" ? call.function.arguments : JSON.stringify(call.function.arguments ?? {});
    return [{ function: { arguments: args, name: call.function.name }, id: typeof call.id === "string" && call.id ? call.id : `call_${index}`, type: "function" as const }];
  });
}

export async function callToolModel(call: ToolModelCall): Promise<ToolModelResult> {
  if (toolModelProvider() === "haiku") return callToolModelHaiku(call);
  const apiKey = call.apiKey === undefined ? process.env.DEEPSEEK_API_KEY?.trim() || null : call.apiKey;
  if (!apiKey) return { message: "DEEPSEEK_API_KEY is not set", ok: false, reason: "no_key" };
  const model = mainModelName();
  const { messages, withheld } = scrubbed(call.messages, call.requestId);
  if (withheld) emitTrace({ node: "tools", requestId: call.requestId, type: "model.contact_methods_withheld", withheld });
  const body = { messages: joinedSystem(messages), model, stream: false, temperature: 0.2, ...(call.tools.length ? { tool_choice: call.toolChoice ?? "auto", tools: call.tools } : {}) };
  const fetchImplementation = call.fetchImplementation ?? fetch;
  const left = call.deadline ? Math.max(1_000, call.deadline - Date.now()) : Number.POSITIVE_INFINITY;
  const timeoutMs = Math.min(call.timeoutMs ?? TOOL_MODEL_TIMEOUT_MS, left);
  return meteredModelCall({ model, provider: "deepseek" }, () => runWithTraceContext({ node: "tools", requestId: call.requestId }, async (): Promise<ToolModelResult> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      let response: Response;
      try {
        response = await fetchImplementation(DEEPSEEK_CHAT_ENDPOINT, { body: JSON.stringify(body), headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" }, method: "POST", signal: controller.signal });
      } catch (error) {
        if (controller.signal.aborted) return { message: `no answer within ${timeoutMs} ms`, ok: false, reason: "timeout" };
        return { message: error instanceof Error ? error.message : String(error), ok: false, reason: "network" };
      }
      if (!response.ok) return { message: `status ${response.status}`, ok: false, reason: "http", status: response.status };
      let json: { choices?: { message?: { content?: unknown; tool_calls?: unknown } }[]; usage?: { prompt_tokens?: unknown; completion_tokens?: unknown } };
      try {
        json = (await response.json()) as typeof json;
      } catch {
        if (controller.signal.aborted) return { message: `no answer within ${timeoutMs} ms`, ok: false, reason: "timeout" };
        return { message: "unreadable response", ok: false, reason: "malformed" };
      }
      const message = json.choices?.[0]?.message;
      if (!message) return { message: "no choice in the response", ok: false, reason: "malformed" };
      const usage = typeof json.usage?.prompt_tokens === "number" ? { inputTokens: json.usage.prompt_tokens, outputTokens: typeof json.usage.completion_tokens === "number" ? json.usage.completion_tokens : 0 } : null;
      return { content: typeof message.content === "string" ? message.content : "", ok: true, toolCalls: parseToolCalls(message.tool_calls), usage };
    } finally {
      clearTimeout(timer);
    }
  }), (result) => (result.ok ? result.usage : null));
}

async function callToolModelHaiku(call: ToolModelCall): Promise<ToolModelResult> {
  const apiKey = call.apiKey === undefined ? process.env.ANTHROPIC_API_KEY?.trim() || null : call.apiKey;
  if (!apiKey) return { message: "ANTHROPIC_API_KEY is not set", ok: false, reason: "no_key" };
  const { messages, withheld } = scrubbed(call.messages, call.requestId);
  if (withheld) emitTrace({ node: "tools", requestId: call.requestId, type: "model.contact_methods_withheld", withheld });
  const left = call.deadline ? Math.max(1_000, call.deadline - Date.now()) : Number.POSITIVE_INFINITY;
  const timeoutMs = Math.min(call.timeoutMs ?? TOOL_MODEL_TIMEOUT_MS, left);
  return meteredModelCall({ model: HAIKU_MODEL, provider: "anthropic" }, () => runWithTraceContext({ node: "tools", requestId: call.requestId }, () => callHaiku({ apiKey, fetchImplementation: call.fetchImplementation, messages, timeoutMs, toolChoice: call.toolChoice, tools: call.tools })), (result) => (result.ok ? result.usage : null));
}
