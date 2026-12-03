/**
 * v3 merge (exit + cards): deliver() keeps the assembled answer's web sources as its last line — code's lines about the
 * card (the card line, what changed, the next batch) follow the answer, then the question, then the sources.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { runToolsTurn } from "../../features/agent-v1/tools/loop";
import { WEB_WORDS } from "../../features/agent-v1/web/copy";
import { graphKit, recordAccessOf } from "./graph-kit";
import { A, smallWorld } from "./read-kit";
import { judgmentAccess, outboundJudge, toolsStub, webAccess } from "./web-kit";

type Call = { name: string; args: Record<string, unknown> };

function modelStub(steps: Call[][]) {
  process.env.DEEPSEEK_API_KEY ??= "test-key-not-real";
  let index = 0;
  const fetchImplementation = (async () => {
    const step = steps[index];
    index += 1;
    if (!step) throw new Error(`unexpected model call #${index}`);
    const message = { content: "", role: "assistant", tool_calls: step.map((call, n) => ({ function: { arguments: JSON.stringify(call.args), name: call.name }, id: `call_${index}_${n}`, type: "function" })) };
    return new Response(JSON.stringify({ choices: [{ finish_reason: "stop", index: 0, message }], usage: { completion_tokens: 10, prompt_tokens: 100 } }), { headers: { "content-type": "application/json" }, status: 200 });
  }) as typeof fetch;
  return { fetchImplementation };
}

const NEWS = { results: [{ date: "2026-11-02", snippet: "北辰软件 11 月发布边缘网关新品，起售价 4,800 元。", title: "北辰软件发布边缘网关", url: "https://news.example.test/beichen" }] };

test("a card and web sources in one answer: the card line follows the answer and the sources stay last", async () => {
  const tools = toolsStub({ search: () => NEWS });
  const web = webAccess(tools);
  const judge = outboundJudge(0.03);
  const input = { actorId: A, cardPrepared: false, locale: "zh", message: "小林的公司最近有什么新闻？上网查查，再提醒我周五跟进", references: [], requestId: "agreq_v3merge_sources", sessionId: "session:a" };
  const first = modelStub([
    [{ args: { ref: "contact:contact:c17" }, name: "about_person" }],
    [{ args: { query: "北辰软件 新闻" }, name: "web_search" }],
    [{ args: { language: "zh", text: "小林在北辰软件。" }, name: "reply" }],
  ]);
  const kit = graphKit(first.fetchImplementation, { now: "2026-11-15T01:00:00.000Z", records: recordAccessOf(smallWorld()) });
  kit.deps.web = web;
  kit.deps.judgment = judgmentAccess(judge.fetchImplementation);
  await runToolsTurn(kit.deps, input);

  const second = modelStub([
    [{ args: { ops: [{ action: "create", planned_day: "2026-11-20", title: "跟进北辰软件新品" }] }, name: "propose_todo" }],
    [{ args: { language: "zh", text: "北辰软件 11 月发布了边缘网关新品，起售价 4,800 元。跟进的待办放在确认卡上了。" }, name: "reply" }],
  ]);
  const kit2 = graphKit(second.fetchImplementation, { now: "2026-11-15T01:01:00.000Z", records: recordAccessOf(smallWorld()) });
  kit2.deps.web = web;
  kit2.deps.judgment = judgmentAccess(judge.fetchImplementation);
  kit2.deps.cards = {
    async freeze(card) {
      return { actionId: "card-1", operations: card.intents.map((intent, index) => ({ after: {}, capability: intent.capability, operationId: `op-${index}`, status: "pending", text: `item ${index + 1}` })), payloadHash: "h", revision: 1, revisions: [], status: "awaiting_confirmation", summary: "", title: "1 项", updatedAt: "2026-11-15T01:01:00.000Z" } as never;
    },
  };
  const answered = await runToolsTurn(kit2.deps, input, { picked: { label: WEB_WORDS.sendLabel("zh") } });
  assert.ok(answered.actionPreview, `the to-do is on a card: ${answered.text}`);
  assert.ok(answered.cardLine);
  const last = answered.blocks.at(-1)!;
  assert.equal(last.type, "paragraph");
  assert.match((last as { text: string }).text, /^来源：https:\/\/news\.example\.test\/beichen/u, "the sources are the last block");
  assert.match(answered.text, /\n来源：https:\/\/news\.example\.test\/beichen[^\n]*$/u, "and the last line");
  const lines = answered.text.split("\n");
  assert.ok(lines.indexOf(answered.cardLine!.split("\n")[0]) < lines.length - 1, "the card line comes before the sources");
  assert.equal(answered.blocks[0].type, "conclusion");
});
