/**
 * v2 web through the tool loop (stubbed model, search and judgment endpoints; no real call): a company name from the
 * user's contacts ends the turn with code's question (exact query, send / don't send, the legacy option ids); a click on
 * send runs exactly that query at the start of the resumed pass, and the answer lists the page it is built on.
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
  const bodies: Record<string, unknown>[] = [];
  const fetchImplementation = (async (_url: unknown, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
    const index = bodies.length;
    bodies.push(body);
    const step = steps[index];
    if (!step) throw new Error(`unexpected model call #${index + 1}`);
    const message = { content: "", role: "assistant", tool_calls: step.map((call, n) => ({ function: { arguments: JSON.stringify(call.args), name: call.name }, id: `call_${index}_${n}`, type: "function" })) };
    return new Response(JSON.stringify({ choices: [{ finish_reason: "stop", index: 0, message }], usage: { completion_tokens: 10, prompt_tokens: 100 } }), { headers: { "content-type": "application/json" }, status: 200 });
  }) as typeof fetch;
  return { bodies, fetchImplementation };
}

const NEWS = { results: [{ date: "2026-11-02", snippet: "北辰软件 11 月发布边缘网关新品，起售价 4,800 元。", title: "北辰软件发布边缘网关", url: "https://news.example.test/beichen" }] };

test("a company name from the records: the turn asks with the exact query; a click on send runs it and the answer lists its page", async () => {
  const tools = toolsStub({ search: () => NEWS });
  const web = webAccess(tools);
  const judge = outboundJudge(0.03);
  const requestId = "agreq_v2web_loop";
  const message = "小林的公司最近有什么新闻？上网查查";
  const input = { actorId: A, cardPrepared: false, locale: "zh", message, references: [], requestId, sessionId: "session:a" };

  const first = modelStub([
    [{ args: { ref: "contact:contact:c17" }, name: "about_person" }],
    [{ args: { query: "北辰软件 新闻" }, name: "web_search" }],
    [{ args: { blocks: [{ text: "小林在北辰软件。", type: "conclusion" }], language: "zh" }, name: "reply" }],
  ]);
  const kit = graphKit(first.fetchImplementation, { now: "2026-11-15T01:00:00.000Z", records: recordAccessOf(smallWorld()) });
  kit.deps.web = web;
  kit.deps.judgment = judgmentAccess(judge.fetchImplementation);
  const asked = await runToolsTurn(kit.deps, input);
  assert.equal(asked.status, "waiting_user");
  assert.equal(tools.calls.length, 0, "nothing sent before the click");
  assert.equal(asked.clarifications.length, 1);
  assert.deepEqual(asked.clarifications[0].options.map((option) => [option.optionId, option.label]), [["send_query", WEB_WORDS.sendLabel("zh")], ["skip_query", WEB_WORDS.skipLabel("zh")]]);
  assert.match(asked.text, /小林在北辰软件。/u, "the model's answer stays");
  assert.match(asked.text, /「北辰软件 新闻」/u, "the exact query is shown");
  const toolResult = (first.bodies[2].messages as { role: string; content: string }[]).at(-1)!;
  assert.match(toolResult.content, /needs_user_ok/u);

  // the click on send: the same request, a new pass
  const second = modelStub([
    [{ args: { blocks: [{ text: "北辰软件 11 月发布了边缘网关新品，起售价 4,800 元。", type: "conclusion" }], language: "zh" }, name: "reply" }],
  ]);
  const kit2 = graphKit(second.fetchImplementation, { now: "2026-11-15T01:01:00.000Z", records: recordAccessOf(smallWorld()) });
  kit2.deps.web = web;
  kit2.deps.judgment = judgmentAccess(judge.fetchImplementation);
  const answered = await runToolsTurn(kit2.deps, input, { picked: { label: WEB_WORDS.sendLabel("zh") } });
  assert.deepEqual(tools.calls.map((call) => call.body.query), ["北辰软件 新闻"], "exactly the query shown");
  assert.equal(judge.calls.length, 0, "the user approved the exact text shown: the second gate is not asked");
  const sent = (second.bodies[0].messages as { role: string; content: string | null; tool_calls?: unknown[] }[]);
  const injected = sent.at(-1)!;
  assert.equal(injected.role, "tool");
  assert.match(String(injected.content), /"sent":true/u);
  assert.equal(answered.status, "completed");
  assert.match(answered.text, /来源：https:\/\/news\.example\.test\/beichen（页面日期 2026-11-02）/u);
  assert.deepEqual(answered.web.queries.map((query) => query.text), ["北辰软件 新闻"]);
});

test("a click on don't send: nothing is sent, the model is told so", async () => {
  const tools = toolsStub({ search: () => NEWS });
  const web = webAccess(tools);
  const requestId = "agreq_v2web_skip";
  const input = { actorId: A, cardPrepared: false, locale: "zh", message: "小林的公司最近有什么新闻？上网查查", references: [], requestId, sessionId: "session:a" };
  const first = modelStub([
    [{ args: { ref: "contact:contact:c17" }, name: "about_person" }],
    [{ args: { query: "北辰软件 新闻" }, name: "web_search" }],
    [{ args: { options: [{ label: "好" }, { label: "算了" }], question: "要查吗？" }, name: "ask_user" }],
  ]);
  const kit = graphKit(first.fetchImplementation, { records: recordAccessOf(smallWorld()) });
  kit.deps.web = web;
  const asked = await runToolsTurn(kit.deps, input);
  assert.deepEqual(asked.clarifications[0].options.map((option) => option.optionId), ["send_query", "skip_query"], "code's options replace the model's plain ones");
  const second = modelStub([[{ args: { blocks: [{ text: "好的，没有上网查。", type: "conclusion" }], language: "zh" }, name: "reply" }]]);
  const kit2 = graphKit(second.fetchImplementation, { records: recordAccessOf(smallWorld()) });
  kit2.deps.web = web;
  await runToolsTurn(kit2.deps, input, { picked: { label: WEB_WORDS.skipLabel("zh") } });
  assert.equal(tools.calls.length, 0);
  assert.match(String((second.bodies[0].messages as { content: string }[]).at(-1)!.content), /chose not to send/u);
});
