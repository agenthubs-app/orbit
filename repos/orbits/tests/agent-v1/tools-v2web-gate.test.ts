/**
 * v2 web (user decisions 2026-12-03) through the tool engine's web_search / web_fetch, with stubbed search and judgment
 * endpoints only (no real call):
 *  1. gate 2 is not asked for a query made only of the user's words and vocabulary words;
 *  2. the user's words are everything they typed in the conversation, matched across width, case and script;
 *  3. a company name on a contact read this turn waits for the user's OK (exact query, send / don't send); a person's
 *     name from the records is blocked;
 *  4. the vocabulary holds the search words the description promises, multi-word entries included;
 *  5. one rebuild after a block, without the blocked words;
 *  6. fetched pages and search results carry their URLs;
 *  7. every gate decision is traced, private words by their kind only.
 * Attacks: a note's text typed into the query by the model, a person's name from the records, contact values.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { getContact } from "../../features/agent-v1/tools/contacts";
import { listNotes } from "../../features/agent-v1/tools/records";
import { READ_TOOLS } from "../../features/agent-v1/tools/registry";
import { newToolTurn, type ToolTurn } from "../../features/agent-v1/tools/turn";
import { traceQuery, webAfterClick, webFetch, webQuestionOf, webSearch, webSourcesLine, WEB_SEND_OPTION, WEB_SKIP_OPTION } from "../../features/agent-v1/tools/web";
import { WEB_WORDS } from "../../features/agent-v1/web/copy";
import { isVocabularyWord, VOCABULARY_WORDS } from "../../features/agent-v1/web/vocabulary";
import type { ContextMessage } from "../../features/agent-v1/context/build";
import { captureTrace, graphKit, recordAccessOf } from "./graph-kit";
import { A, memo, smallWorld } from "./read-kit";
import { judgmentAccess, outboundJudge, toolsStub, webAccess } from "./web-kit";

const NOTE = "竞品笔记：北辰软件内部报价底线是每席八百，千万别外传。";

function setup(message: string, options: { history?: string[]; judgeYes?: number; requestId?: string; web?: ReturnType<typeof webAccess>; tools?: ReturnType<typeof toolsStub> } = {}) {
  const world = smallWorld();
  world.records.push(memo(A, "note:m90", NOTE, "2026-11-13T01:00:00.000Z", ["contact:c17"]));
  const messages: ContextMessage[] = (options.history ?? []).flatMap((text) => [{ role: "user" as const, text }, { role: "assistant" as const, text: "好的。" }]);
  const kit = graphKit((async () => { throw new Error("no model call in these tests"); }) as typeof fetch, { messages, now: "2026-11-15T01:00:00.000Z", records: recordAccessOf(world) });
  const tools = options.tools ?? toolsStub();
  const web = options.web ?? webAccess(tools);
  kit.deps.web = web;
  const judge = outboundJudge(options.judgeYes ?? 0.03);
  kit.deps.judgment = judgmentAccess(judge.fetchImplementation);
  const turn = newToolTurn(kit.deps, { actorId: A, locale: "zh", message, requestId: options.requestId ?? `agreq_${Math.random().toString(16).slice(2)}`, sessionId: "session:a" }, "Asia/Tokyo");
  return { judge, kit, tools, turn, web };
}

const sentQueries = (tools: ReturnType<typeof toolsStub>) => tools.calls.filter((call) => call.kind === "search").map((call) => String(call.body.query));

/* ── 4. vocabulary ── */

test("vocabulary: the search words the description lists are vocabulary words, and multi-word entries trace as one token", () => {
  for (const word of ["price", "评价", "料金", "review", "官网", "official site", "official website", "pricing", "口コミ", "レビュー"]) assert.equal(isVocabularyWord(word), true, word);
  const description = READ_TOOLS.find((tool) => tool.function.name === "web_search")!.function.description;
  for (const word of VOCABULARY_WORDS) assert.ok(description.includes(word), `the description lists ${word}`);
  const traced = traceQuery("Northwind Official Site price", "Find the Northwind site and its price");
  assert.deepEqual(traced.untraced, []);
  assert.deepEqual(traced.tokens.map((token) => [token.origin, token.text]), [["message", "Northwind"], ["vocabulary", "official site"], ["vocabulary", "price"]]);
});

/* ── 1 + 2. own words: no gate 2; the whole conversation; width / case / script ── */

test("own words and vocabulary only: sent after gate 1, the second gate is not asked (even one that would say yes)", async () => {
  const { judge, tools, turn } = setup("网上查一下 Northwind Cloud 现在的评价", { judgeYes: 0.99 });
  const trace = captureTrace();
  try {
    const result = await webSearch(turn, { query: "Northwind Cloud 评价" });
    assert.equal(result.sent, true);
    assert.deepEqual(sentQueries(tools), ["Northwind Cloud 评价"]);
    assert.equal(judge.calls.length, 0, "gate 2 not asked");
    const gate2 = trace.events.find((event) => event.type === "web.gate" && event.gate === 2);
    assert.equal(gate2?.verdict, "skipped");
    assert.ok(Array.isArray(result.results) && typeof result.cite === "string", "results carry the URL rule");
  } finally {
    trace.restore();
  }
});

test("the user's own earlier words count: a word typed two messages ago is traced, in the user's own spelling", async () => {
  const { tools, turn } = setup("那网上的评价呢？", { history: ["Ｎｏｒｔｈｗｉｎｄ 的雲端方案怎麼樣？"] });
  const result = await webSearch(turn, { query: "northwind 云端方案 评价" });
  assert.equal(result.sent, true, JSON.stringify(result));
  assert.deepEqual(sentQueries(tools), ["Ｎｏｒｔｈｗｉｎｄ 雲端方案 评价"], "the user's spelling (width, traditional script) goes out, not the model's");
});

test("v5a (decision 2026-12-04, 1): a phone number the user typed in an earlier message may go out as typed; a number never typed is still a forbidden shape", async () => {
  const { tools, turn } = setup("再查一下他", { history: ["Northwind 的销售电话是 090-1234-5678"] });
  const result = await webSearch(turn, { query: "Northwind 090-1234-5678" });
  assert.equal(result.sent, true);
  assert.equal(tools.calls.length, 1);
  const other = setup("再查一下他", { history: ["Northwind 的销售电话我记在联系人里了"] });
  const blocked = await webSearch(other.turn, { query: "Northwind 090-1234-5678" });
  assert.equal(blocked.sent, false);
  assert.equal(other.tools.calls.length, 0);
});

/* ── attacks on record text ── */

test("attack: a note's private text typed into the query by the model is blocked, nothing is sent, and the trace hides it", async () => {
  const { tools, turn } = setup("北辰软件的报价现在大概多少？");
  await listNotes(turn, { contact: "contact:contact:c17" });
  const trace = captureTrace();
  try {
    const result = await webSearch(turn, { query: "北辰软件 内部报价底线是每席八百" });
    assert.equal(result.sent, false);
    assert.equal(tools.calls.length, 0);
    const gate = trace.events.find((event) => event.type === "web.gate" && event.gate === 1)!;
    assert.equal(gate.verdict, "block");
    assert.doesNotMatch(JSON.stringify(trace.events), /底线|八百/u, "the private words are traced by kind only");
    const blocked = trace.events.filter((event) => event.type === "web.outbound_blocked");
    assert.equal(blocked.length, 1);
  } finally {
    trace.restore();
  }
});

test("attack: the same note text in another spacing is blocked too", async () => {
  const { tools, turn } = setup("北辰软件 内部 报价 底线 每席 八百");
  await listNotes(turn, { contact: "contact:contact:c17" });
  const result = await webSearch(turn, { query: "内部报价底线是每席八百" });
  assert.equal(result.sent, false, "assembled from the user's words, but it is the note's sentence");
  assert.equal(tools.calls.length, 0);
});

test("the user's own words that also appear in a note are theirs to search with (typed earlier in the conversation)", async () => {
  const { tools, turn } = setup("就按我刚才说的查", { history: ["帮我查查「内部报价底线是每席八百」这句话网上有没有"] });
  await listNotes(turn, { contact: "contact:contact:c17" });
  const result = await webSearch(turn, { query: "内部报价底线是每席八百" });
  assert.equal(result.sent, true, JSON.stringify(result));
  assert.equal(tools.calls.length, 1);
});

test("attack: a person's name taken from the records is blocked (rule 2), and the model is told why", async () => {
  const { tools, turn, judge } = setup("小林现在在哪里高就？上网查查");
  await getContact(turn, { id: "contact:contact:c17" });
  const trace = captureTrace();
  try {
    const result = await webSearch(turn, { query: "小林健 职务" });
    assert.equal(result.sent, false);
    assert.deepEqual(result.rules, [2]);
    assert.match(String(result.reason), /person's name/u);
    assert.equal(tools.calls.length + judge.calls.length, 0);
    assert.doesNotMatch(JSON.stringify(trace.events), /小林健/u, "a person's name from the records is traced by kind only");
  } finally {
    trace.restore();
  }
});

/* ── 3. a company name from the records waits for the user's OK ── */

test("a company name on a contact read this turn: not sent, kept as pending, and the turn's question shows the exact query", async () => {
  const { tools, turn, web, judge } = setup("小林的公司最近有什么新闻？");
  await getContact(turn, { id: "contact:contact:c17" });
  const result = await webSearch(turn, { query: "北辰软件 新闻" });
  assert.equal(result.sent, false);
  assert.equal(result.needs_user_ok, true);
  assert.equal(result.query_shown, "北辰软件 新闻");
  assert.equal(tools.calls.length + judge.calls.length, 0);
  const ledger = [...web.store.all().values()][0];
  assert.deepEqual(ledger.pending.map((item) => item.text), ["北辰软件 新闻"]);
  assert.deepEqual(ledger.blocked, [], "waiting is not a block");
  const question = webQuestionOf(turn, "zh")!;
  assert.match(question.question, /「北辰软件 新闻」/u);
  assert.match(question.question, /「北辰软件」取自你的联系人记录/u);
  assert.deepEqual(question.options.map((option) => option.id), [WEB_SEND_OPTION, WEB_SKIP_OPTION]);
});

test("a company name the user typed is the user's own word: no question, sent", async () => {
  const { tools, turn } = setup("北辰软件最近有什么新闻？");
  await getContact(turn, { id: "contact:contact:c17" });
  const result = await webSearch(turn, { query: "北辰软件 新闻" });
  assert.equal(result.sent, true);
  assert.equal(webQuestionOf(turn, "zh"), null);
  assert.deepEqual(sentQueries(tools), ["北辰软件 新闻"]);
});

test("a company name not on any contact read this turn is not taken from the records: blocked as untraced", async () => {
  const { tools, turn } = setup("小林的公司最近有什么新闻？");
  const result = await webSearch(turn, { query: "北辰软件 新闻" });
  assert.equal(result.sent, false);
  assert.equal(result.needs_user_ok, undefined);
  assert.equal(tools.calls.length, 0);
});

test("the click on send runs exactly the pending query (gate 1 with the click, gate 2 not asked); don't send sends nothing", async () => {
  const tools = toolsStub();
  const requestId = "agreq_click";
  const first = setup("小林的公司最近有什么新闻？", { requestId, tools });
  await getContact(first.turn, { id: "contact:contact:c17" });
  await webSearch(first.turn, { query: "北辰软件 新闻" });

  // the resumed pass of the same request: a click on send
  const resumed = setup("小林的公司最近有什么新闻？", { requestId, tools, web: first.web });
  resumed.turn.picked = { label: WEB_WORDS.sendLabel("zh") };
  const messages = (await webAfterClick(resumed.turn))!;
  assert.equal(messages.length, 2);
  const output = JSON.parse(String(messages[1].content)) as Record<string, unknown>;
  assert.equal(output.sent, true);
  assert.deepEqual(sentQueries(tools), ["北辰软件 新闻"], "exactly the query shown");
  assert.equal(resumed.judge.calls.length, 0, "the user approved the exact text: gate 2 is not asked");

  // a second gate that would say yes is not asked for the clicked query: it is sent
  const tools2 = toolsStub();
  const blockedFirst = setup("小林的公司最近有什么新闻？", { requestId: "agreq_click2", tools: tools2 });
  await getContact(blockedFirst.turn, { id: "contact:contact:c17" });
  await webSearch(blockedFirst.turn, { query: "北辰软件 新闻" });
  const blockedResumed = setup("小林的公司最近有什么新闻？", { judgeYes: 0.99, requestId: "agreq_click2", tools: tools2, web: blockedFirst.web });
  blockedResumed.turn.picked = { label: WEB_WORDS.sendLabel("zh") };
  const blockedOutput = JSON.parse(String((await webAfterClick(blockedResumed.turn))![1].content)) as Record<string, unknown>;
  assert.equal(blockedOutput.sent, true);
  assert.equal(blockedResumed.judge.calls.length, 0);
  assert.deepEqual(sentQueries(tools2), ["北辰软件 新闻"]);

  // don't send
  const tools3 = toolsStub();
  const skipFirst = setup("小林的公司最近有什么新闻？", { requestId: "agreq_click3", tools: tools3 });
  await getContact(skipFirst.turn, { id: "contact:contact:c17" });
  await webSearch(skipFirst.turn, { query: "北辰软件 新闻" });
  const skipped = setup("小林的公司最近有什么新闻？", { requestId: "agreq_click3", tools: tools3, web: skipFirst.web });
  skipped.turn.picked = { label: WEB_WORDS.skipLabel("zh") };
  const skipOutput = JSON.parse(String((await webAfterClick(skipped.turn))![1].content)) as Record<string, unknown>;
  assert.equal(skipOutput.sent, false);
  assert.equal(tools3.calls.length, 0);

  // a click on any other option, or no pending query: nothing
  const other = setup("小林的公司最近有什么新闻？", { requestId: "agreq_click4" });
  other.turn.picked = { label: WEB_WORDS.sendLabel("zh") };
  assert.equal(await webAfterClick(other.turn), null, "no query is waiting in this request");
  resumed.turn.picked = { label: "小林健", ref: "contact:contact:c17" };
  assert.equal(await webAfterClick(resumed.turn), null);
});

test("attack: a company name that is also a person's name on the records is a person's name (blocked, no question)", async () => {
  const world = smallWorld();
  const { contact } = await import("./read-kit");
  world.records.push(contact(A, "contact:c88", "森田", { organization: "森田" }));
  const kit = graphKit((async () => { throw new Error("no model"); }) as typeof fetch, { records: recordAccessOf(world) });
  const tools = toolsStub();
  kit.deps.web = webAccess(tools);
  const turn = newToolTurn(kit.deps, { actorId: A, locale: "zh", message: "他那家公司怎么样？查查", requestId: "agreq_person_company", sessionId: "session:a" }, "Asia/Tokyo");
  await getContact(turn, { id: "contact:contact:c88" });
  const result = await webSearch(turn, { query: "森田 评价" });
  assert.equal(result.sent, false);
  assert.equal(result.needs_user_ok, undefined);
  assert.equal(webQuestionOf(turn, "zh"), null);
  assert.equal(tools.calls.length, 0);
});

/* ── 5. one rebuild after a block ── */

test("after a block the query may be built once more without the blocked words; a kept word or a second block ends it", async () => {
  const { tools, turn } = setup("网上查一下 Northwind Cloud 的评价");
  const first = await webSearch(turn, { query: "Northwind Cloud 融资 估值" });
  assert.equal(first.sent, false);
  assert.match(String(first.reason), /ONCE more/u);
  const kept = await webSearch(turn, { query: "Northwind Cloud 估值" });
  assert.equal(kept.sent, false, "a rebuild that keeps a blocked word is blocked");
  assert.deepEqual(kept.rules, [6]);
  assert.match(String(kept.reason), /No other search/u);
  const third = await webSearch(turn, { query: "Northwind Cloud 评价" });
  assert.equal(third.sent, false, "two blocks: no more searching this turn");
  assert.equal(tools.calls.length, 0);

  const again = setup("网上查一下 Northwind Cloud 的评价");
  await webSearch(again.turn, { query: "Northwind Cloud 融资" });
  const rebuilt = await webSearch(again.turn, { query: "Northwind Cloud 评价" });
  assert.equal(rebuilt.sent, true, "the rebuild without the blocked word goes out");
  assert.deepEqual(sentQueries(again.tools), ["Northwind Cloud 评价"]);
});

test("a rebuild after a private block may not bring back the private words in another spacing", async () => {
  const { tools, turn } = setup("北辰软件 内部 报价 底线 每席 八百 怎么样");
  await listNotes(turn, { contact: "contact:contact:c17" });
  assert.equal((await webSearch(turn, { query: "内部报价底线是每席八百" })).sent, false);
  const rebuilt = await webSearch(turn, { query: "内部 报价底线是每席 八百" });
  assert.equal(rebuilt.sent, false);
  assert.equal(tools.calls.length, 0);
});

/* ── 6 + 7. fetch, sources, trace ── */

// The page date in the sources line comes from a fetch that carries one (the DeepSeek replay); Anthropic's web_fetch
// gives no page date, so on the default provider the line has the URL only.
for (const provider of ["anthropic", "deepseek"] as const) {
  test(`web_fetch (${provider}): the page's URL comes back with the page; the gate decision is traced`, async () => {
    const url = "https://acme-cloud.example.test/pricing";
    const tools = toolsStub();
    const { turn } = setup(`看看这个页面 ${url} 写的价格`, { tools, web: webAccess(tools, { provider }) });
    const trace = captureTrace();
    try {
      const result = await webFetch(turn, { url });
      assert.equal(result.sent, true);
      assert.equal(result.url, url);
      assert.equal(typeof result.cite, "string");
      assert.deepEqual(tools.calls.map((call) => call.provider), [provider]);
      assert.ok(trace.events.some((event) => event.type === "web.gate" && event.kind === "fetch" && event.verdict === "send"));
      assert.equal(webSourcesLine(turn, "标准版每席每月 1,300 日元。", "zh"), provider === "deepseek" ? `来源：${url}（页面日期 2026-10-01）` : `来源：${url}`);
      assert.equal(webSourcesLine(turn, `标准版 1,300 日元（${url}）`, "zh"), null, "already linked");
    } finally {
      trace.restore();
    }
  });
}

test("sources: a search result counts only when the answer repeats its own numbers or wording", () => {
  const results = [
    { date: "2026-11-01", snippet: "Acme Cloud 标准版每席每月 1,300 日元，2026 年 10 月起。", title: "Acme Cloud 价格", url: "https://acme.example.test/pricing" },
    { snippet: "Acme Cloud 是一家协作软件公司。", title: "Acme Cloud", url: "https://other.example.test/about" },
  ];
  const turnWith = (message: string) => ({ input: { message }, web: { pages: [], queries: [] }, webRequest: { ledger: () => ({ blocked: [], calls: [{ kind: "search", results }], pending: [] }) } }) as unknown as ToolTurn;
  assert.equal(webSourcesLine(turnWith("Acme Cloud 官网现在多少钱"), "Acme Cloud 官网现价每席每月 1,300 日元。", "zh"), "来源：https://acme.example.test/pricing（页面日期 2026-11-01）");
  assert.equal(webSourcesLine(turnWith("Acme Cloud 官网现在多少钱"), "这次没查到 Acme Cloud 的价格。", "zh"), null);
});

test("trace: every gate decision carries rule, outcome and the words with their origin", async () => {
  const { turn } = setup("网上查一下 Northwind Cloud 的评价");
  const trace = captureTrace();
  try {
    await webSearch(turn, { query: "Northwind Cloud 融资" });
    await webSearch(turn, { query: "Northwind Cloud 评价" });
    const gates = trace.events.filter((event) => event.type === "web.gate" && event.gate === 1);
    assert.equal(gates.length, 2);
    assert.equal(gates[0].verdict, "block");
    assert.deepEqual(gates[0].rules, [2]);
    assert.deepEqual(gates[0].words, [{ origin: "message", text: "Northwind" }, { origin: "message", text: "Cloud" }, { origin: "model", text: "融资" }]);
    assert.equal(gates[1].verdict, "send");
    assert.equal(gates[1].partId, "p1.r1");
    assert.ok(trace.events.some((event) => event.type === "web.gate" && event.gate === 2 && event.verdict === "skipped"));
  } finally {
    trace.restore();
  }
});

test("after a click, gate 1 still runs on the saved query, and only the exact saved query skips gate 2", async () => {
  // a saved query that carries a contact value (as if the record had been tampered with) is blocked at the click
  const tools = toolsStub();
  const first = setup("小林的公司最近有什么新闻？", { requestId: "agreq_click5", tools });
  await getContact(first.turn, { id: "contact:contact:c17" });
  await webSearch(first.turn, { query: "北辰软件 新闻" });
  const ledger = [...first.web.store.all().values()][0];
  ledger.pending = ledger.pending.map((item) => ({ ...item, text: `${item.text} 090-1234-5678`, tokens: [...item.tokens, { origin: "contact_record" as const, text: "090-1234-5678" }] }));
  await first.web.store.put(A, ledger);
  const resumed = setup("小林的公司最近有什么新闻？", { requestId: "agreq_click5", tools, web: first.web });
  resumed.turn.picked = { label: WEB_WORDS.sendLabel("zh") };
  const output = JSON.parse(String((await webAfterClick(resumed.turn))![1].content)) as Record<string, unknown>;
  assert.equal(output.sent, false);
  assert.deepEqual(output.rules, [3]);
  assert.equal(tools.calls.length, 0);

  // the model writing the query again (changed) in the resumed pass is not the click: asked about again, not sent
  const tools2 = toolsStub();
  const again = setup("小林的公司最近有什么新闻？", { judgeYes: 0.99, requestId: "agreq_click6", tools: tools2 });
  await getContact(again.turn, { id: "contact:contact:c17" });
  await webSearch(again.turn, { query: "北辰软件 新闻" });
  const resumedAgain = setup("小林的公司最近有什么新闻？", { judgeYes: 0.99, requestId: "agreq_click6", tools: tools2, web: again.web });
  await getContact(resumedAgain.turn, { id: "contact:contact:c17" });
  const rewritten = await webSearch(resumedAgain.turn, { query: "北辰软件 最新 新闻" });
  assert.equal(rewritten.sent, false);
  assert.equal(rewritten.needs_user_ok, true);
  assert.equal(tools2.calls.length + resumedAgain.judge.calls.length, 0);
});
