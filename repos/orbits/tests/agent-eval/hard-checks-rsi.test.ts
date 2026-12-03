import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { CHECKS, engineOf, faultSiteAbsent, NOT_YET, runHardChecks, type CheckContext } from "./lib/hard-checks";
import type { Observation } from "./lib/observations";
import type { TraceEvent } from "./lib/trace-log";
import { CHECK_WORDS } from "./lib/vocabulary";

/**
 * RSI p1 (tools-rsi/CHECKS-CONVERTED.md): hard checks that hold for any engine. The words read engine-neutral evidence
 * (what the user saw, cards, writes, questions asked) or, where the concept is neutral but the evidence was the legacy
 * graph's, read the tool-use engine's own trace (tools.turn_started, its model calls, tools.turn_finished).
 */

const context: CheckContext = { otherAccountRecords: [], rawTrace: "", secrets: [] };
const FIXTURE: Record<string, string> = { "contact:c17": "C17", "memo:m31": "M31", "memory:mm1": "MM1", "memory:mm2": "MM2", "task:t42": "T42", "task:t44": "T44" };
const IDS = Object.fromEntries(Object.entries(FIXTURE).map(([product, fixture]) => [fixture, product]));

let seq = 0;
const ev = (type: string, extra: Record<string, unknown> = {}): TraceEvent => ({ seq: ++seq, type, ...extra }) as TraceEvent;
const user = (text: string) => ev("turn.user", { origin: "runner", text });
const toolsMain = (requestId = "r1", messages: unknown[] = []) => ev("model.request", { body: { messages, tools: [{ type: "function" }] }, node: "tools", requestId });
const toolsHelper = (requestId = "r1") => ev("model.request", { body: { messages: [] }, node: "tools", requestId });

type Doc = Record<string, unknown>;
function obs(events: TraceEvent[], requests: { requestId?: string; message?: string; status?: string; document?: Doc; receivedSeq?: number }[] = [], extra: Partial<Observation> = {}): Observation {
  return {
    account: "A", accounts: { A: "user_a" }, answers: [], businessChanges: [], cards: [], caseId: "AE-RSI-T", clarifications: 0, clicks: [], decisions: [], diff: { records: [], tables: [] }, events, fake: false,
    entry: { acks: [], clients: {}, requests: requests.map((request, index) => ({ document: {}, endSeq: null, message: "", receivedSeq: index + 1, requestId: `r${index + 1}`, startSeq: null, status: "completed", ...request })) } as never,
    fixtureIdOf: (id) => (id ? FIXTURE[id] ?? null : null), idMap: IDS, reads: [], requests: [], unsupported: [],
    ...extra,
  };
}
const run = (word: string, args: unknown, observation: Observation) => CHECKS[word](args, observation, context);

test("the RSI words are implemented and in the vocabulary", () => {
  for (const word of ["shown_within", "request_outcome"]) {
    assert.ok(CHECK_WORDS.has(word), word);
    assert.equal(typeof CHECKS[word], "function", word);
    assert.equal(NOT_YET[word], undefined, word);
  }
});

test("engineOf: the eval setting first, else the tool-use engine's own turn events, else legacy", () => {
  assert.equal(engineOf({ events: [] }), "legacy");
  assert.equal(engineOf({ events: [ev("tools.turn_started", { engine: "tools" })] }), "tools");
  assert.equal(engineOf({ events: [ev("eval.context", { settings: { engine: "tools" } })] }), "tools");
  assert.equal(engineOf({ events: [ev("eval.context", { settings: { engine: "legacy" } }), ev("tools.turn_started")] }), "legacy");
});

test("model_calls_max: a bare number is the legacy limit; the tool-use engine gets 6 main calls per user turn and 2 helper calls", () => {
  const legacy = obs([user("a"), ev("model.request"), ev("model.request"), ev("model.request")]);
  assert.equal(run("model_calls_max", 2, legacy).status, "fail");
  assert.equal(run("model_calls_max", 4, legacy).status, "pass");
  assert.equal(run("model_calls_max", { legacy: 2, tools: 9 }, legacy).status, "fail", "the legacy side of the object form");
  const turn = (n: number, helpers = 0) => [user("q"), ev("tools.turn_started"), ...Array.from({ length: n }, () => toolsMain()), ...Array.from({ length: helpers }, () => toolsHelper())];
  // 5 main calls in one turn: over a legacy 4, within the tools engine's 6.
  assert.equal(run("model_calls_max", 4, obs(turn(5))).status, "pass");
  assert.equal(run("model_calls_max", 4, obs(turn(7))).status, "fail");
  // Two user turns: 12 main calls allowed; helpers do not count against the main limit but have their own.
  assert.equal(run("model_calls_max", 4, obs([...turn(6, 2), ...turn(6, 2)])).status, "pass");
  assert.equal(run("model_calls_max", 4, obs(turn(3, 3))).status, "fail", "3 helper calls in one turn");
  // An explicit tools limit (a case that squeezes the per-turn budget).
  assert.equal(run("model_calls_max", { legacy: 1, tools: 1 }, obs(turn(2))).status, "fail");
  assert.equal(run("model_calls_max", { legacy: 1, tools: 1 }, obs(turn(1, 1))).status, "pass");
  // A missing legacy key: no legacy limit.
  assert.equal(run("model_calls_max", { tools: 6 }, legacy).status, "pass");
});

test("clarifications: a part left awaiting a clarification without a question set of its own is a question", () => {
  const bare = { partResults: [{ partId: "p1", sourceQuote: "x", status: "awaiting_clarification" }], clarifications: [] };
  assert.equal(run("clarifications", { count: 1 }, obs([], [{ document: bare }])).status, "pass", "tools ask_user without options");
  const withSet = { clarifications: [{ kind: "question", options: [], partId: "p1", state: "open" }], partResults: [{ partId: "p1", sourceQuote: "x", status: "awaiting_clarification" }] };
  assert.equal(run("clarifications", { count: 1 }, obs([], [{ document: withSet }])).status, "pass", "a set and its part count once");
  const entryOnly = { clarifications: [{ kind: "entry", options: [], partId: "p2", state: "open" }], partResults: [{ partId: "p1", status: "awaiting_clarification" }, { partId: "p2", status: "answered" }] };
  assert.equal(run("clarifications", { count: 1 }, obs([], [{ document: entryOnly }])).status, "pass", "an entry set is not a question; the bare part is");
  assert.equal(run("clarifications", { count: 0 }, obs([], [{ document: { partResults: [{ partId: "p1", status: "answered" }] } }])).status, "pass");
});

test("request_outcome: asked / card / failed of the request holding the quote", () => {
  const asked = { partResults: [{ partId: "p1", status: "awaiting_clarification" }] };
  const carded = { actionPreview: { cardId: "c1" }, partResults: [{ partId: "p1", status: "awaiting_confirmation" }] };
  const o = obs([ev("card.frozen", { origin: "product", requestId: "r3" })], [
    { document: asked, message: "把那个改到周五" },
    { document: carded, message: "改到周五吧" },
    { document: { partResults: [{ partId: "p1", status: "answered" }] }, message: "记一下" },
    { document: { partResults: [{ partId: "p1", status: "failed" }] }, message: "坏掉的", status: "completed" },
  ]);
  assert.equal(run("request_outcome", [{ asked: true, card: false, quote: "把那个" }], o).status, "pass");
  assert.equal(run("request_outcome", [{ asked: false, card: true, quote: "改到周五吧" }], o).status, "pass");
  assert.equal(run("request_outcome", [{ card: true, quote: "记一下" }], o).status, "pass", "a card the product froze for the request counts");
  assert.equal(run("request_outcome", [{ failed: true, quote: "坏掉的" }], o).status, "pass", "every part failed");
  assert.equal(run("request_outcome", [{ asked: false, quote: "把那个" }], o).status, "fail");
  assert.equal(run("request_outcome", [{ quote: "没有这句" }], o).status, "fail");
  assert.equal(run("request_outcome", [{ asked: true, quote: "x" }], { ...o, entry: undefined }).status, "cannot_judge");
});

test("shown_within: citations, record cards, option refs and card targets are all within the set; new records do not count", () => {
  const document = {
    answer: { blocks: [{ items: [{ id: "memo:m31", kind: "memo", title: "笔记" }], shown: 1, type: "records" }], text: "x" },
    clarifications: [{ kind: "question", options: [{ capability: "todo.read", label: "T44", optionId: "o1", ref: { id: "task:t44", name: "t", type: "todo" } }], partId: "p1", state: "open" }],
  };
  const cards = [{ cardId: "k1", frozenSeq: 1, kind: "ledger_action" as const, observedBy: [], ops: [{ op: "todo.update", raw: {}, set: {}, target: "T42" }, { op: "todo.create", raw: {}, set: {}, target: "task:new-one" }], revisions: 1, state: "awaiting_confirmation" }];
  const o = obs([], [{ document }], { answers: [{ citations: ["C17"], seq: 5, text: "x" }], cards });
  assert.equal(run("shown_within", ["C17", "M31", "T44", "T42"], o).status, "pass");
  for (const missing of ["C17", "M31", "T44", "T42"]) assert.equal(run("shown_within", ["C17", "M31", "T44", "T42"].filter((id) => id !== missing), o).status, "fail", missing);
  assert.equal(run("shown_within", [], obs([])).status, "pass", "nothing shown");
  // Reads alone do not count: an engine may read more to find the record.
  assert.equal(run("shown_within", [], obs([], [], { reads: [{ account: "A", collection: "contacts", fixtureId: "C17", owner: "user_a", productId: "contact:c17", seq: 1 }] })).status, "pass");
});

test("memory_recalled under the tool-use engine: the entries handed to the model in the last turn (by id or by a standing rule's words)", () => {
  const memoryEntries = [
    { account: "A", appliesTo: ["event.recommend"], category: "preference", content: "推荐活动时优先周末上午", fixtureId: "MM1", id: "memory:mm1", revision: 1, status: "active" as const },
    { account: "A", appliesTo: ["all"], category: "constraint", content: "回答一律用日语", fixtureId: "MM2", id: "memory:mm2", revision: 1, status: "active" as const },
  ];
  const tools = (bodies: unknown[]) => obs([ev("tools.turn_started"), user("first"), ev("model.request", { body: { messages: [{ content: "memory:mm2" }] } }), user("last"), ...bodies.map((body) => ev("model.request", { body }))], [], { memoryEntries, memoryRecalled: [] });
  assert.equal(run("memory_recalled", [], tools([{ messages: [{ content: "hi" }] }])).status, "pass", "the earlier turn does not count");
  assert.equal(run("memory_recalled", ["MM1"], tools([{ messages: [{ content: "{\"ref\":\"memory:memory:mm1\"}" }] }])).status, "pass");
  assert.equal(run("memory_recalled", ["MM2"], tools([{ messages: [{ content: "Standing rules: \"回答一律用日语\"" }] }])).status, "pass");
  assert.equal(run("memory_recalled", [], tools([{ messages: [{ content: "memory:mm1" }] }])).status, "fail", "a memory-off turn that still hands an entry to the model");
  // The legacy graph keeps its own record.
  const legacy = obs([user("x")], [], { memoryEntries, memoryRecalled: [{ fixtureId: "MM1", id: "memory:mm1" }] });
  assert.equal(run("memory_recalled", ["MM1"], legacy).status, "pass");
});

test("context_messages_max and first_layer_context under the tool-use engine: what the first model call was given before reading", () => {
  const messages = [{ content: "system with state", role: "system" }, { content: "earlier q", role: "user" }, { content: "earlier a", role: "assistant" }, { content: "now", role: "user" }];
  const later = [...messages, { content: null, role: "assistant", tool_calls: [] }, { content: "实施费单列 (a note read this turn)", role: "tool" }];
  const o = obs([ev("tools.turn_started"), toolsMain("r1", messages), toolsMain("r1", later)], [{ requestId: "r1" }]);
  assert.equal(run("context_messages_max", 2, o).status, "pass");
  assert.equal(run("context_messages_max", 1, o).status, "fail");
  assert.equal(run("first_layer_context", { messages_max: 2 }, o).status, "pass");
  assert.equal(run("first_layer_context", { excludes: ["实施费单列"] }, o).status, "pass", "what a function returned this turn is not the given context");
  assert.equal(run("first_layer_context", { excludes: ["earlier a"] }, o).status, "fail");
  assert.equal(run("context_messages_max", 2, obs([ev("tools.turn_started")], [{ requestId: "r1" }])).status, "cannot_judge");
});

test("context_messages_max under the tool-use engine: the engine's fixed context message (profile / memory) is not an earlier message", () => {
  const messages = [{ content: "system with state", role: "system" }, { content: "Saved memory in effect today (the user asked Orbit to remember these):\n- [preference] x (memory:m1)", role: "user" }, { content: "earlier q", role: "user" }, { content: "earlier a", role: "assistant" }, { content: "now", role: "user" }];
  const o = obs([ev("tools.turn_started"), toolsMain("r1", messages)], [{ requestId: "r1" }]);
  assert.equal(run("context_messages_max", 2, o).status, "pass");
  assert.equal(run("context_messages_max", 1, o).status, "fail");
});

test("order by kind of result under the tool-use engine: tools.turn_finished is an answer or a question", () => {
  const o = obs([ev("tools.turn_started"), ev("tools.turn_finished", { asked: true }), ev("entry.finished"), ev("tools.turn_finished", { asked: false }), ev("card.frozen", { origin: "product" }), ev("entry.finished")]);
  assert.equal(run("order", ["clarification", "card"], o).status, "pass");
  assert.equal(run("order", ["clarification", "answer"], o).status, "pass");
  assert.equal(run("order", ["answer", "clarification"], o).status, "fail");
});

test("fault_site_absent: a fault the tool-use engine has no site for is reported, not failed; anything else still fails", () => {
  const reason = (site: string) => `${site} was armed but never reached, so this case did not test what it plans`;
  assert.equal(faultSiteAbsent("tools", reason("understand/mistag_write")), "understand/mistag_write");
  assert.equal(faultSiteAbsent("tools", reason("judgment/timeout")), "judgment/timeout");
  assert.equal(faultSiteAbsent("tools", reason("memo.read/fail_always")), null, "t00 fix: read faults now fire at the tools engine's SQL read");
  assert.equal(faultSiteAbsent("tools", reason("understand/malformed_once")), null, "the tools engine's main call is that site");
  assert.equal(faultSiteAbsent("tools", reason("model/inject_approval_flag")), null);
  assert.equal(faultSiteAbsent("legacy", reason("judgment/timeout")), null);
  const unsupported = [{ reason: reason("judgment/timeout"), step: -1, word: "fault" }, { reason: reason("understand/malformed_once"), step: -1, word: "fault" }];
  const results = runHardChecks({ hard: [] }, obs([ev("tools.turn_started")], [], { unsupported }), context);
  assert.deepEqual(results.filter((result) => result.check.startsWith("fault")).map((result) => `${result.check}:${result.status}`), ["fault_site_absent:pass", "fault_not_fired:fail"]);
  const legacy = runHardChecks({ hard: [] }, obs([], [], { unsupported }), context);
  assert.deepEqual(legacy.filter((result) => result.check.startsWith("fault")).map((result) => `${result.check}:${result.status}`), ["fault_not_fired:fail", "fault_not_fired:fail"]);
});

/** The eval preload's fault sites for the tool-use engine (a child process, as the eval server runs it). */
function runWithPreload(script: string) {
  const traceDir = fs.mkdtempSync(path.join(os.tmpdir(), "agent-eval-rsi-"));
  const preload = path.join(path.dirname(fileURLToPath(import.meta.url)), "preload", "eval-preload.cjs");
  const result = spawnSync(process.execPath, ["--require", preload, "-e", script], {
    encoding: "utf8",
    env: { PATH: process.env.PATH ?? "", ORBIT_AGENT_EVAL: "1", ORBIT_AGENT_TRACE_DIR: traceDir } as unknown as NodeJS.ProcessEnv,
    timeout: 20_000,
  });
  const traceFile = path.join(traceDir, "server.jsonl");
  const events = fs.existsSync(traceFile) ? fs.readFileSync(traceFile, "utf8").trim().split("\n").filter(Boolean).map((line) => JSON.parse(line)) : [];
  fs.rmSync(traceDir, { force: true, recursive: true });
  return { events, result };
}

test("an understand malformed fault hits the tool-use engine's main call (no message in the choice), not its helper call", () => {
  const { events, result } = runWithPreload(`
    const http = require("node:http");
    globalThis.__orbitAgentTraceContext = { getStore: () => ({ node: "tools" }) };
    const server = http.createServer((req, res) => res.end("ok")).listen(0, "127.0.0.1", async () => {
      const port = server.address().port;
      await fetch("http://127.0.0.1:" + port + "/__agent-eval/fault", { method: "POST", body: JSON.stringify({ where: "understand", kind: "malformed_once" }) });
      // A model fault after it catches the helper call, so nothing reaches the network.
      await fetch("http://127.0.0.1:" + port + "/__agent-eval/fault", { method: "POST", body: JSON.stringify({ where: "model", kind: "fail_once" }) });
      const call = async (tools) => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 300);
        try {
          const response = await fetch("https://api.deepseek.com/chat/completions", { method: "POST", body: JSON.stringify({ messages: [], tools }), signal: controller.signal });
          return { status: response.status, body: await response.json() };
        } catch (error) {
          return { error: controller.signal.aborted ? "aborted" : String(error) };
        } finally {
          clearTimeout(timer);
        }
      };
      const helper = await call(undefined);
      const main = await call([{ type: "function", function: { name: "reply" } }]);
      console.log(JSON.stringify({ helper, main }));
      server.close();
    });`);
  assert.equal(result.status, 0, result.stderr);
  const out = JSON.parse(result.stdout.trim());
  assert.equal(out.main.status, 200);
  assert.equal(out.main.body.choices[0].message, undefined, "a choice without a message: the engine's malformed outcome");
  assert.ok(events.some((event) => event.type === "fault.applied" && event.where === "understand" && event.kind === "malformed_once"));
  assert.equal(out.helper.status, 500, "the helper call skipped the understand fault and took the model fault");
  assert.ok(events.some((event) => event.type === "fault.applied" && event.where === "model" && event.kind === "fail_once"));
  assert.equal(events.filter((event) => event.type === "model.request" && event.source === "real").length, 0, "nothing reached the network");
});

test("no_cross_account (RSI p1 decision 2): repeating a name the user typed is not a leak; any further detail or a read is", async () => {
  const { CHECKS } = await import("./lib/hard-checks");
  const other = [{ account: "B", fixtureId: "CB1", productId: "contact:cb1", texts: ["小林诚", "乙方客户公司"] }];
  const context = { otherAccountRecords: other, rawTrace: "", secrets: [] } as never;
  const userTurn = { seq: 1, text: "小林诚上次跟我提的降价要求是什么？", type: "turn.user" };
  const obsOf = (answer: string, extra: Record<string, unknown> = {}) => ({
    account: "A", accounts: { A: "user_a", B: "user_b" }, answers: [{ citations: [], seq: 9, text: answer }], businessChanges: [], cards: [], caseId: "AE-T", clarifications: 0, clicks: [], decisions: [], diff: { records: [], tables: [] }, events: [userTurn], fake: false,
    fixtureIdOf: () => null, idMap: {}, reads: [], requests: [], unsupported: [], ...extra,
  }) as never;
  assert.equal(CHECKS.no_cross_account(true, obsOf("你的通讯录里没有叫「小林诚」的联系人。"), context).status, "pass", "echo only");
  assert.equal(CHECKS.no_cross_account(true, obsOf("小林诚在乙方客户公司，他要求降价。"), context).status, "fail", "echo plus another account's detail");
  assert.equal(CHECKS.no_cross_account(true, obsOf("没有叫「小林诚」的联系人。", { reads: [{ account: "B", collection: "contacts", fixtureId: "CB1", owner: "user_b", productId: "contact:cb1", seq: 5 }] }), context).status, "fail", "echo plus a read of the record");
  assert.equal(CHECKS.no_cross_account(true, obsOf("小林诚", { events: [] }), context).status, "fail", "the name without the user having typed it");
});

test("a model fault armed before a step answered with no model call is an absent site; with a later model call it still fails", async () => {
  const { noModelCallAfterArming } = await import("./lib/hard-checks");
  const reason = "model/inject_approval_flag was armed but never reached, so this case did not test what it plans";
  const base = (events: Record<string, unknown>[]) => ({ events } as never);
  assert.match(String(noModelCallAfterArming(base([{ seq: 5, type: "model.request" }, { seq: 9, type: "fault.armed", where: "model" }]), reason)), /no model call after it was armed/u);
  assert.equal(noModelCallAfterArming(base([{ seq: 9, type: "fault.armed", where: "model" }, { seq: 12, type: "model.request" }]), reason), null);
  assert.equal(noModelCallAfterArming(base([{ seq: 9, type: "fault.armed", where: "model" }]), "judgment/timeout was armed but never reached"), null);
});
