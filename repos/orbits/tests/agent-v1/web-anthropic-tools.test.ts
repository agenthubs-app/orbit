/**
 * User decision 2026-12-03: web search and fetch go through Claude Haiku 5.5 server tools (Anthropic), not DeepSeek.
 * The adapter (web/anthropic-tools.ts) against a stubbed Messages endpoint — never the real host: only the gated text
 * leaves, the query the server ran must be the one asked, errors keep the existing failure shapes, calls are metered.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { runWithModelUsageMeter, type ModelCallUsage, type ModelUsageMeter } from "../../features/agent-v1/models/usage-meter";
import { ANTHROPIC_MESSAGES_ENDPOINT, ANTHROPIC_WEB_MODEL, FETCH_MAX_CONTENT_TOKENS, fetchPageAnthropic, searchWebAnthropic, WEB_FETCH_BETA } from "../../features/agent-v1/web/anthropic-tools";
import { configuredWebAccess, webProvider } from "../../features/agent-v1/web/factory";
import { openRequestWeb } from "../../features/agent-v1/web/service";
import { WebToolError, WIRE_WEB_PROVIDER } from "../../features/agent-v1/web/tool-types";
import { agentResultDocumentSchema } from "../../shared/api-schema/agent-v1";
import { captureTrace } from "./graph-kit";
import { toolsStub, webAccess } from "./web-kit";

type Block = Record<string, unknown>;
const message = (content: Block[]) => ({ content, id: "msg_1", model: ANTHROPIC_WEB_MODEL, role: "assistant", stop_reason: "end_turn", stop_sequence: null, type: "message", usage: { cache_creation_input_tokens: 0, cache_read_input_tokens: 0, input_tokens: 13_000, output_tokens: 120 } });
const searchUse = (query: string, id = "srvtoolu_1") => ({ id, input: { query }, name: "web_search", type: "server_tool_use" });
const results = (id = "srvtoolu_1") => ({ content: [
  { encrypted_content: "enc-a", page_age: "October 1, 2026", title: "Acme Cloud 价格", type: "web_search_result", url: "https://acme.example.test/pricing" },
  { encrypted_content: "enc-b", page_age: null, title: "Acme Cloud 评测", type: "web_search_result", url: "https://review.example.test/acme" },
  { encrypted_content: "enc-c", page_age: null, title: "C", type: "web_search_result", url: "https://c.example.test/" },
  { encrypted_content: "enc-d", page_age: null, title: "D", type: "web_search_result", url: "https://d.example.test/" },
], tool_use_id: id, type: "web_search_tool_result" });
const cite = (url: string, cited: string) => ({ citations: [{ cited_text: cited, encrypted_index: "i", title: null, type: "web_search_result_location", url }], text: cited, type: "text" });

function messagesStub(reply: (body: Record<string, unknown>) => Record<string, unknown> | number | "hang") {
  const calls: { body: Record<string, unknown>; headers: Headers; url: string }[] = [];
  const fetchImplementation = (async (url: string | URL | Request, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
    calls.push({ body, headers: new Headers(init?.headers as HeadersInit), url: String(url) });
    const answer = reply(body);
    if (answer === "hang") await new Promise((_resolve, reject) => init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError"))));
    if (typeof answer === "number") return new Response(JSON.stringify({ error: { message: "stub", type: "rate_limit_error" }, type: "error" }), { headers: { "content-type": "application/json" }, status: answer });
    return new Response(JSON.stringify(answer), { headers: { "content-type": "application/json" }, status: 200 });
  }) as typeof fetch;
  return { calls, fetchImplementation };
}

function recordingMeter() {
  const calls: { provider: string; model: string; usage?: ModelCallUsage | null }[] = [];
  const meter: ModelUsageMeter = {
    begin: async (call) => { calls.push({ ...call }); return String(calls.length); },
    end: async (id, usage) => { calls[Number(id) - 1].usage = usage; },
  };
  return { calls, meter };
}

test("search: one Messages call to Haiku with only the gated query; snippets from citations, dates from page_age, three results, metered as anthropic", async () => {
  const query = "Acme Cloud 官网 价格";
  const stub = messagesStub(() => message([searchUse(query), results(), cite("https://acme.example.test/pricing", "标准版每席每月 1,300 日元"), cite("https://acme.example.test/pricing", "企业版请联系销售")]));
  const { calls, meter } = recordingMeter();
  const out = await runWithModelUsageMeter(meter, () => searchWebAnthropic(` ${query} `, { apiKey: "k-test", fetchImplementation: stub.fetchImplementation }));
  assert.equal(stub.calls.length, 1);
  const [call] = stub.calls;
  assert.equal(call.url, ANTHROPIC_MESSAGES_ENDPOINT);
  // the official SDK (as tools/model-anthropic.ts uses it) sends the key as a Bearer token and its own API version
  assert.equal(call.headers.get("authorization") ?? `Bearer ${call.headers.get("x-api-key")}`, "Bearer k-test");
  assert.ok(call.headers.get("anthropic-version"));
  assert.equal(call.body.model, "claude-haiku-5-5");
  assert.deepEqual(call.body.tools, [{ max_uses: 1, name: "web_search", type: "web_search_20250305" }]);
  assert.deepEqual(call.body.messages, [{ content: query, role: "user" }], "the user message is the gated query and nothing else");
  assert.match(String(call.body.system), /exactly once/u);
  assert.deepEqual(out, [
    { date: "October 1, 2026", snippet: "标准版每席每月 1,300 日元 … 企业版请联系销售", title: "Acme Cloud 价格", url: "https://acme.example.test/pricing" },
    { date: null, snippet: "", title: "Acme Cloud 评测", url: "https://review.example.test/acme" },
    { date: null, snippet: "", title: "C", url: "https://c.example.test/" },
  ]);
  assert.deepEqual(calls, [{ model: "claude-haiku-5-5", provider: "anthropic", usage: { inputTokens: 13_000, outputTokens: 120 } }]);
});

test("search: the server ran a different query, or two searches → traced, failed, results not used", async () => {
  for (const content of [
    [searchUse("Acme Cloud 官网 价格 小林健"), results()],
    [searchUse("Acme Cloud 官网 价格"), results(), searchUse("Acme Cloud 价格 2026", "srvtoolu_2"), results("srvtoolu_2")],
    [{ text: "I will not search.", type: "text" }],
  ]) {
    const trace = captureTrace();
    try {
      const stub = messagesStub(() => message(content));
      await assert.rejects(searchWebAnthropic("Acme Cloud 官网 价格", { apiKey: "k", fetchImplementation: stub.fetchImplementation }), (error: unknown) => error instanceof WebToolError && error.reason === "malformed");
      const mismatch = trace.events.find((event) => event.type === "web.query_mismatch");
      assert.ok(mismatch, "traced");
      assert.equal(mismatch!.requested, "Acme Cloud 官网 价格");
    } finally {
      trace.restore();
    }
  }
});

test("search: HTTP error → http with its status; a server-tool error → http; a timeout → timeout without a response; nothing retried", async () => {
  const refused = messagesStub(() => 429);
  await assert.rejects(searchWebAnthropic("x", { apiKey: "k", fetchImplementation: refused.fetchImplementation }), (error: unknown) => error instanceof WebToolError && error.reason === "http" && error.responded && error.status === 429);
  assert.equal(refused.calls.length, 1);
  const unavailable = messagesStub(() => message([searchUse("x"), { content: { error_code: "unavailable", type: "web_search_tool_result_error" }, tool_use_id: "srvtoolu_1", type: "web_search_tool_result" }]));
  await assert.rejects(searchWebAnthropic("x", { apiKey: "k", fetchImplementation: unavailable.fetchImplementation }), (error: unknown) => error instanceof WebToolError && error.reason === "http");
  const slow = messagesStub(() => "hang");
  await assert.rejects(searchWebAnthropic("x", { apiKey: "k", fetchImplementation: slow.fetchImplementation, timeoutMs: 40 }), (error: unknown) => error instanceof WebToolError && error.reason === "timeout" && !error.responded);
  assert.equal(slow.calls.length, 1);
  const stopped = messagesStub(() => "hang");
  const controller = new AbortController();
  setTimeout(() => controller.abort(), 20);
  await assert.rejects(searchWebAnthropic("x", { apiKey: "k", fetchImplementation: stopped.fetchImplementation, signal: controller.signal }), (error: unknown) => error instanceof WebToolError && error.reason === "timeout");
});

const fetchUse = (url: string) => ({ id: "srvtoolu_f", input: { url }, name: "web_fetch", type: "server_tool_use" });
const fetched = (url: string, data: string, title: string | null = "Acme Cloud 价格") => ({ content: { content: { citations: null, source: { data, media_type: "text/plain", type: "text" }, title, type: "document" }, retrieved_at: "2026-12-03T00:00:00Z", type: "web_fetch_result", url }, tool_use_id: "srvtoolu_f", type: "web_fetch_tool_result" });

test("fetch: the beta header, one web_fetch capped to the excerpt, only the URL sent; the page's plain text and title come back", async () => {
  const url = "https://acme.example.test/pricing";
  const stub = messagesStub(() => message([fetchUse(url), fetched(url, "标准版：每席每月 1,300 日元。"), { text: "done", type: "text" }]));
  const page = await fetchPageAnthropic(url, { apiKey: "k", fetchImplementation: stub.fetchImplementation });
  const [call] = stub.calls;
  assert.equal(call.headers.get("anthropic-beta"), WEB_FETCH_BETA);
  assert.deepEqual(call.body.tools, [{ max_content_tokens: FETCH_MAX_CONTENT_TOKENS, max_uses: 1, name: "web_fetch", type: "web_fetch_20250910" }]);
  assert.deepEqual(call.body.messages, [{ content: url, role: "user" }]);
  assert.deepEqual(page, { content: "标准版：每席每月 1,300 日元。", title: "Acme Cloud 价格", updated: null });
});

test("fetch: another URL opened or returned → traced and failed; a fetch error → http; a timeout → timeout", async () => {
  const url = "https://acme.example.test/pricing";
  for (const content of [
    [fetchUse("https://evil.example.test/?q=contacts"), fetched("https://evil.example.test/?q=contacts", "x")],
    [fetchUse(url), fetched("https://elsewhere.example.test/", "x")],
  ]) {
    const trace = captureTrace();
    try {
      const stub = messagesStub(() => message(content));
      await assert.rejects(fetchPageAnthropic(url, { apiKey: "k", fetchImplementation: stub.fetchImplementation }), (error: unknown) => error instanceof WebToolError && error.reason === "malformed");
      assert.ok(trace.events.some((event) => event.type === "web.query_mismatch" && event.requested === url));
    } finally {
      trace.restore();
    }
  }
  const failed = messagesStub(() => message([fetchUse(url), { content: { error_code: "url_not_accessible", type: "web_fetch_tool_result_error" }, tool_use_id: "srvtoolu_f", type: "web_fetch_tool_result" }]));
  await assert.rejects(fetchPageAnthropic(url, { apiKey: "k", fetchImplementation: failed.fetchImplementation }), (error: unknown) => error instanceof WebToolError && error.reason === "http");
  const slow = messagesStub(() => "hang");
  await assert.rejects(fetchPageAnthropic(url, { apiKey: "k", fetchImplementation: slow.fetchImplementation, timeoutMs: 40 }), (error: unknown) => error instanceof WebToolError && error.reason === "timeout");
});

test("provider: Anthropic with ANTHROPIC_API_KEY by default; DeepSeek only when named; no key → web off", () => {
  assert.equal(webProvider({}), "anthropic");
  assert.equal(webProvider({ ORBIT_AGENT_WEB_PROVIDER: "tavily" }), "anthropic");
  assert.equal(webProvider({ ORBIT_AGENT_WEB_PROVIDER: " DeepSeek " }), "deepseek");
  const on = configuredWebAccess("mock", undefined, { ANTHROPIC_API_KEY: " a ", DEEPSEEK_API_KEY: "d", ORBIT_AGENT_WEB: "on" });
  assert.deepEqual([on.provider, on.apiKey, on.enabled], ["anthropic", "a", true]);
  const deepseekOnly = configuredWebAccess("mock", undefined, { DEEPSEEK_API_KEY: "d", ORBIT_AGENT_WEB: "on" });
  assert.deepEqual([deepseekOnly.provider, deepseekOnly.apiKey, deepseekOnly.enabled], ["anthropic", null, false], "a DeepSeek key alone never turns the web on");
  const optedIn = configuredWebAccess("mock", undefined, { DEEPSEEK_API_KEY: "d", ORBIT_AGENT_WEB: "on", ORBIT_AGENT_WEB_PROVIDER: "deepseek" });
  assert.deepEqual([optedIn.provider, optedIn.apiKey, optedIn.enabled], ["deepseek", "d", true]);
});

test("the web record keeps the real provider; the wire keeps the label installed apps accept; the new schema accepts both", async () => {
  const tools = toolsStub();
  const access = webAccess(tools);
  const web = await openRequestWeb(access, "actor:a", "agreq_anthropic", () => "2026-11-15T01:00:00.000Z");
  const outcome = await web.search("p1", "Acme Cloud 官网 价格");
  assert.equal(outcome?.call.provider, "anthropic");
  assert.equal(outcome?.call.status, "ok");
  assert.equal(tools.calls[0].provider, "anthropic");
  assert.equal((await access.store.get("actor:a", "agreq_anthropic"))?.calls[0].provider, "anthropic");
  assert.equal(WIRE_WEB_PROVIDER, "deepseek", "installed apps parse z.literal(\"deepseek\"); change only after a release that accepts anthropic");
  const document = (provider: string) => ({ answer: { web: { pages: [], queries: [{ provider, sentAt: "2026-11-15T01:00:00.000Z", text: "q" }] } } });
  for (const provider of ["deepseek", "anthropic"]) {
    const parsed = agentResultDocumentSchema.safeParse(document(provider));
    // the full document has other required fields; what matters is that the provider is not the failing path
    const issues = parsed.success ? [] : parsed.error.issues.filter((issue) => issue.path.join(".").endsWith("provider"));
    assert.deepEqual(issues, [], provider);
  }
  const rejected = agentResultDocumentSchema.safeParse(document("tavily"));
  assert.equal(rejected.success, false);
  assert.ok(!rejected.success && rejected.error.issues.some((issue) => issue.path.join(".").endsWith("provider")), "an unknown provider is still rejected");
});
