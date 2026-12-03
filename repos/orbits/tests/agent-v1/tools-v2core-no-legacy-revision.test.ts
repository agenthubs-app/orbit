/**
 * v2 core — a turn handled by the tool engine is not intercepted by the old word-based card revision
 * (entry/card-revision.ts reviseCardByWords): the words go to the model, the waiting card is left as it was.
 * Under the legacy engine the old path still answers (ag20a-card-revision.test.ts).
 */
import assert from "node:assert/strict";
import test from "node:test";

import { acceptMessage, getRequestResult, settleSession, type AgentEntryDependencies } from "../../features/agent-v1/entry/service";
import { createMemoryAgentEntryStore } from "../../features/agent-v1/entry/store";
import { createGraphExecutor } from "../../features/agent-v1/graph/executor";
import { createCardKit } from "../services/agent-ledger-card-kit";
import { graphKit, recordAccessOf } from "./graph-kit";

const SESSION = "session:v2-no-legacy";

test("tool engine: words about a waiting card reach the model; the old revision path does not change the card", async () => {
  const before = process.env.ORBIT_AGENT_ENGINE;
  process.env.ORBIT_AGENT_ENGINE = "tools";
  try {
    const kit = createCardKit();
    const card = (await kit.runtime.freezeCard!({ actionId: "card:req:v2-1", intents: [{ capability: "todo.create", set: { plannedDate: "2026-11-19", title: "订展台搭建公司" } }, { capability: "todo.create", set: { plannedDate: "2026-11-20", title: "整理音响设备清单" } }], locale: "zh", origin: { conversationId: SESSION, kind: "conversation", requestId: "req:v2-1" } })).action!;
    process.env.DEEPSEEK_API_KEY ??= "test-key-not-real";
    let modelCalls = 0;
    const fetchImplementation = (async () => {
      modelCalls += 1;
      const calls = [{ function: { arguments: JSON.stringify({ blocks: [{ text: "好的，我来处理。", type: "conclusion" }], language: "zh" }), name: "reply" }, id: "c0", type: "function" }];
      return new Response(JSON.stringify({ choices: [{ finish_reason: "stop", index: 0, message: { content: "", role: "assistant", tool_calls: calls } }], usage: { completion_tokens: 1, prompt_tokens: 1 } }), { status: 200 });
    }) as typeof fetch;
    const graph = graphKit(fetchImplementation, { records: recordAccessOf({ events: [], records: [] }) });
    const store = createMemoryAgentEntryStore();
    const deps: AgentEntryDependencies = { execute: createGraphExecutor("mock", { ...graph.deps, account: undefined, cardHistory: async () => [], entryStore: store, runtime: kit.runtime }), schedule: (task) => { void task(); }, sessions: null, store };
    const { receipt } = await acceptMessage(deps, { actorId: "actor:a", body: { clientMessageId: "m:1", locale: "zh", message: "设备清单那项不要了", protocolVersion: 3, references: [], sessionId: SESSION } });
    await settleSession("actor:a", SESSION);
    const result = (await getRequestResult(deps, { actorId: "actor:a", requestId: receipt.requestId }))!;
    assert.ok(modelCalls >= 1, "the tool engine's model saw the words");
    assert.equal((await kit.runtime.getAction(card.actionId))!.revision ?? 1, 1, "the waiting card was not revised by the old path");
    assert.ok(JSON.stringify(result.answer ?? result).includes("好的，我来处理。"));
  } finally {
    if (before === undefined) delete process.env.ORBIT_AGENT_ENGINE;
    else process.env.ORBIT_AGENT_ENGINE = before;
  }
});
