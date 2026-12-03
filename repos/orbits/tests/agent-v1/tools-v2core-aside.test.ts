/**
 * v2 core — the model's own text beside the reply call: kept as the conclusion when the reply has no conclusion
 * block; the conclusion block always comes first.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { runToolsTurn } from "../../features/agent-v1/tools/loop";
import { graphKit, recordAccessOf } from "./graph-kit";
import { A, smallWorld } from "./read-kit";

function stub(content: string, blocks: unknown[]) {
  process.env.DEEPSEEK_API_KEY ??= "test-key-not-real";
  return (async () => new Response(JSON.stringify({ choices: [{ finish_reason: "stop", index: 0, message: { content, role: "assistant", tool_calls: [{ function: { arguments: JSON.stringify({ blocks, language: "zh" }), name: "reply" }, id: "c0", type: "function" }] } }], usage: { completion_tokens: 1, prompt_tokens: 1 } }), { status: 200 })) as typeof fetch;
}

const run = (fetchImplementation: typeof fetch) => {
  const kit = graphKit(fetchImplementation, { now: "2026-11-15T01:00:00.000Z", records: recordAccessOf(smallWorld()) });
  return runToolsTurn(kit.deps, { actorId: A, cardPrepared: false, locale: "zh", message: "东京的人", references: [], requestId: "agreq_aside", sessionId: "session:a" } as never);
};

test("text beside reply becomes the conclusion when the reply has none", async () => {
  const result = await run(stub("东京做零售的联系人只有两位。", [{ text: "细节如下。", type: "paragraph" }]));
  assert.deepEqual(result.blocks.map((block) => block.type), ["conclusion", "paragraph"]);
  assert.equal((result.blocks[0] as { text: string }).text, "东京做零售的联系人只有两位。");
});

test("a conclusion block the model put later is moved first; the side text is not added then", async () => {
  const result = await run(stub("（旁白）", [{ text: "细节如下。", type: "paragraph" }, { text: "答案是两位。", type: "conclusion" }]));
  assert.deepEqual(result.blocks.map((block) => [block.type, (block as { text?: string }).text]), [["conclusion", "答案是两位。"], ["paragraph", "细节如下。"]]);
  assert.doesNotMatch(result.text, /旁白/u);
});
