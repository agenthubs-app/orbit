/**
 * Shared kit of the tools-v3exit-* tests (round 2, exit and answer assembly): a DeepSeek-shaped model stub where a step
 * is function calls, plain text, or text beside calls; the loop's kit with a card freezer that records what it froze.
 */
import type { CardOperationIntent } from "../../features/agent/runtime/card-operations";
import type { MemoryRecord } from "../../features/agent-v1/domains/source";
import { graphKit, recordAccessOf } from "./graph-kit";
import { A, smallWorld } from "./read-kit";

export type Call = { name: string; args: Record<string, unknown> };
export type Step = Call[] | { text: string; calls?: Call[] } | { raw: string; text?: string };

export const NOW = "2026-11-15T01:00:00.000Z";

export function modelStub(steps: Step[]) {
  process.env.DEEPSEEK_API_KEY ??= "test-key-not-real";
  const bodies: { messages: { role: string; content: string | null; tool_calls?: unknown }[] }[] = [];
  const fetchImplementation = (async (_url: unknown, init?: RequestInit) => {
    const index = bodies.length;
    bodies.push(JSON.parse(String(init?.body ?? "{}")) as (typeof bodies)[number]);
    const step = steps[index];
    if (!step) throw new Error(`unexpected model call #${index + 1}`);
    const calls = Array.isArray(step) ? step : "raw" in step ? [{ name: "reply", raw: step.raw }] : step.calls ?? [];
    const content = Array.isArray(step) ? "" : step.text ?? "";
    const toolCalls = calls.map((call, n) => ({ function: { arguments: "raw" in call ? (call as { raw: string }).raw : JSON.stringify((call as Call).args), name: call.name }, id: `c${index}_${n}`, type: "function" }));
    return new Response(JSON.stringify({ choices: [{ finish_reason: "stop", index: 0, message: { content, role: "assistant", ...(toolCalls.length ? { tool_calls: toolCalls } : {}) } }], usage: { completion_tokens: 1, prompt_tokens: 1 } }), { status: 200 });
  }) as typeof fetch;
  return { bodies, fetchImplementation };
}

export function kitOf(fetchImplementation: typeof fetch, options: { extra?: MemoryRecord[]; now?: string } = {}) {
  const world = smallWorld();
  world.records.push(...(options.extra ?? []));
  const kit = graphKit(fetchImplementation, { now: options.now ?? NOW, records: recordAccessOf(world) });
  const frozen: CardOperationIntent[][] = [];
  kit.deps.cards = {
    async freeze(input) {
      frozen.push([...input.intents]);
      return { actionId: "card-1", operations: input.intents.map((intent, index) => ({ after: {}, capability: intent.capability, operationId: `op-${index}`, status: "pending", text: `item ${index + 1}` })), payloadHash: "h", revision: 1, revisions: [], status: "awaiting_confirmation", summary: "", title: "1 项", updatedAt: options.now ?? NOW } as never;
    },
  };
  const input = (message: string, requestId = `agreq_${Math.random().toString(16).slice(2)}`, locale = "zh") => ({ actorId: A, cardPrepared: false, locale, message, references: [], requestId, sessionId: "session:a" }) as never;
  return { ...kit, frozen, input, world };
}

/** The text of every block a user sees (for "nothing internal shown" checks). */
export function shownWords(result: { text: string; blocks: readonly unknown[] }): string {
  return [result.text, JSON.stringify(result.blocks.map((block) => {
    const item = block as { type: string; text?: string; items?: { text?: string; head?: string; title?: string }[] };
    return item.type === "records" ? (item.items ?? []).map((card) => card.title) : item.text ?? (item.items ?? []).map((point) => `${point.head ?? ""}${point.text ?? ""}`);
  }))].join("\n");
}

/** The answer's blocks agree with its text (the eval's answer_blocks_in_sync rule). */
export function blocksInSync(result: { text: string; blocks: readonly unknown[] }): string[] {
  const flat = (text: string) => text.replace(/\s+/gu, " ").trim();
  const text = flat(result.text);
  const problems: string[] = [];
  for (const block of result.blocks as { type: string; text?: string; items?: { text?: string; head?: string; title?: string }[]; size?: string }[]) {
    if (block.type === "conclusion" || block.type === "paragraph") {
      if (!text.includes(flat(block.text ?? ""))) problems.push(`not in text: ${block.text}`);
    } else if (block.type === "points") {
      for (const item of block.items ?? []) if (!text.includes(flat(item.text ?? ""))) problems.push(`point not in text: ${item.text}`);
    } else if (block.type === "records") {
      for (const card of block.items ?? []) if (!text.includes(flat(card.title ?? ""))) problems.push(`card not in text: ${card.title}`);
    }
  }
  return problems;
}
