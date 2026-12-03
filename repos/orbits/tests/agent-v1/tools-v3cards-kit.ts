/**
 * v3 cards test kit (not a test file): the tool-use loop over a memory world (read-kit) with the REAL ledger
 * (agent-ledger-card-kit: runtime, card executors, to-do service) behind the conversation's cards — freeze, supersede,
 * revise and the card history exactly as the product wires them (graph/executor.ts) — and a scripted model, turn by turn.
 */
import type { ContextMessage } from "../../features/agent-v1/context/build";
import { conversationCardId } from "../../features/agent-v1/entry/confirm-boundary";
import { cardHistoryOf, ledgerCardAccess } from "../../features/agent-v1/graph/executor";
import { runToolsTurn, type ToolsTurnResult } from "../../features/agent-v1/tools/loop";
import { createCardKit, decide } from "../services/agent-ledger-card-kit";
import { graphKit, recordAccessOf } from "./graph-kit";
import { A, smallWorld } from "./read-kit";

export const NOW = "2026-11-15T01:00:00.000Z";

export type Call = { name: string; args: Record<string, unknown> };

/** A DeepSeek-shaped stub: each model call answers with the next step's function calls (or text for a helper call). */
export function scripted(steps: (Call[] | string)[]) {
  process.env.DEEPSEEK_API_KEY ??= "test-key-not-real";
  const bodies: { messages: { role: string; content: string | null }[] }[] = [];
  const fetchImplementation = (async (_url: unknown, init?: RequestInit) => {
    const index = bodies.length;
    bodies.push(JSON.parse(String(init?.body ?? "{}")) as (typeof bodies)[number]);
    const step = steps[index];
    if (step === undefined) throw new Error(`unexpected model call #${index + 1}`);
    const message = typeof step === "string" ? { content: step, role: "assistant" } : { content: "", role: "assistant", tool_calls: step.map((call, n) => ({ function: { arguments: JSON.stringify(call.args), name: call.name }, id: `c${index}_${n}`, type: "function" })) };
    return new Response(JSON.stringify({ choices: [{ finish_reason: "stop", index: 0, message }], usage: { completion_tokens: 1, prompt_tokens: 1 } }), { status: 200 });
  }) as typeof fetch;
  return { bodies, fetchImplementation };
}

export const reply = (text: string, extra: Record<string, unknown> = {}): Call[] => [{ args: { blocks: [{ text, type: "conclusion" }], language: "zh", ...extra }, name: "reply" }];

export function conversation(world = smallWorld()) {
  const kit = createCardKit({ start: NOW });
  const graph = graphKit((async () => new Response("{}")) as typeof fetch, { now: NOW, records: recordAccessOf(world) });
  graph.deps.cards = ledgerCardAccess(kit.runtime, kit.now);
  graph.deps.cardHistory = cardHistoryOf(kit.runtime, kit.now);
  graph.deps.now = () => NOW;
  const messages: ContextMessage[] = [];
  graph.deps.loadMessages = async () => [...messages];
  let n = 0;
  const bodies: { messages: { role: string; content: string | null }[] }[][] = [];
  async function turn(message: string, steps: (Call[] | string)[], options: { requestId?: string; picked?: { label: string; ref?: string } } = {}): Promise<ToolsTurnResult & { requestId: string }> {
    n += 1;
    const requestId = options.requestId ?? `agreq_v3_${n}`;
    const stub = scripted(steps);
    bodies.push(stub.bodies);
    graph.deps.fetchImplementation = stub.fetchImplementation;
    if (!options.picked) messages.push({ createdAt: NOW, role: "user", text: message });
    const result = await runToolsTurn(graph.deps, { actorId: A, cardPrepared: false, locale: "zh", message, references: [], requestId, sessionId: "session:a" } as never, options.picked ? { picked: options.picked } : {});
    messages.push({ createdAt: NOW, id: `assistant:${requestId}`, role: "assistant", text: result.text });
    return { ...result, requestId };
  }
  const card = (requestId: string) => kit.runtime.getAction(conversationCardId(requestId));
  async function confirm(requestId: string, id: string, revision?: number) {
    const action = (await card(requestId))!;
    const result = await decide(kit, action, "confirm", id, revision ? { payloadHash: action.revisions?.find((item) => item.revision === revision)?.payloadHash ?? "", revision } : {});
    await kit.runtime.processOutbox({ actionId: action.actionId });
    return result;
  }
  return { bodies, card, confirm, graph, kit, messages, turn, world };
}
