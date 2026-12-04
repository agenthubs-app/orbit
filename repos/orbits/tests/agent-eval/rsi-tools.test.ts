/**
 * RSI p1 tooling (scripts/agent-eval/rsi/): the case-block cut of an area file, the stratified quick-dev pick, the
 * archive's Pareto front and parent sampler, the pairwise "changed" test, the group insertion of the pool, and the
 * held-out counter / cost meter limits.
 */
import { RSI_TEMP_HOME as TEMP_HOME } from "./lib/rsi-temp-home";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { loadAreaFile } from "./lib/cases";
import { CASES_DIR } from "./lib/paths";
import { readYamlFile } from "./lib/yaml";

test("caseBlocks: header + every block parses back to exactly the file's cases", async () => {
  const { caseBlocks } = await import("../../scripts/agent-eval/rsi/subset");
  for (const name of fs.readdirSync(CASES_DIR).filter((item) => item.endsWith(".yaml"))) {
    const source = fs.readFileSync(path.join(CASES_DIR, name), "utf8");
    const { header, blocks } = caseBlocks(source);
    const file = path.join(TEMP_HOME, name);
    fs.writeFileSync(file, `${header}\n${blocks.map((block) => block.text).join("\n")}\n`);
    assert.deepEqual(readYamlFile(file), readYamlFile(path.join(CASES_DIR, name)), name);
    assert.deepEqual(blocks.map((block) => block.id), loadAreaFile(path.join(CASES_DIR, name)).cases.map((item) => item.id), name);
  }
});

test("quickDev: 30 ids, at least one per group, stratified, same seed same pick", async () => {
  const { quickDev } = await import("../../scripts/agent-eval/rsi/subset");
  const ids = Array.from({ length: 180 }, (_, index) => `AE-T-${String(index).padStart(3, "0")}`);
  const groupOf = (id: string) => ["a", "b", "c", "d", "e", "f"][Number(id.slice(-3)) % 6 === 5 && Number(id.slice(-3)) > 170 ? 5 : Number(id.slice(-3)) % 5];
  const picked = quickDev(ids, groupOf);
  assert.equal(picked.length, 30);
  assert.deepEqual(quickDev(ids, groupOf), picked);
  for (const group of new Set(ids.map(groupOf))) assert.ok(picked.some((id) => groupOf(id) === group), `group ${group} has a quick-dev case`);
});

test("archive: dominance, the per-group front, and the sampler's child discount", async () => {
  const { dominates, front, groupsLed, sampleParents } = await import("../../scripts/agent-eval/rsi/archive");
  const { GROUPS } = await import("./lib/vocabulary");
  const vec = (base: number, bump: Record<string, number> = {}) => Object.fromEntries(GROUPS.map((group) => [group, bump[group] ?? base]));
  const vectors = { t00: vec(50), t01: vec(50, { web: 70 }), t02: vec(50, { todos: 60 }), t03: vec(40) };
  assert.ok(dominates(vectors.t01, vectors.t00));
  assert.ok(!dominates(vectors.t01, vectors.t02));
  assert.deepEqual(front(vectors).sort(), ["t01", "t02"]);
  const led = groupsLed(vectors, ["t01", "t02"]);
  assert.ok(led.t01 > 1 && led.t02 > 1);
  const many = sampleParents({ children: { t01: 9 }, n: 200, seed: 1, vectors: { t01: vectors.t01, t02: vectors.t02 } });
  assert.equal(many.picks.length, 200);
  const counts = { t01: many.picks.filter((pick) => pick === "t01").length, t02: many.picks.filter((pick) => pick === "t02").length };
  assert.ok(counts.t02 > counts.t01, `the parent with 9 children is picked less (${JSON.stringify(counts)})`);
});

test("pairwise: an answer that changed is compared; ids and timings are not a change", async () => {
  const { shownOf } = await import("../../scripts/agent-eval/rsi/judge-pairwise");
  const a = "### 接收顺序 #3：「问」\n- requestId：agreq_abc123\n- 回答：你有 5 条待办。\n";
  const b = "### 接收顺序 #7：「问」\n- requestId：agreq_ffff00\n- 回答：你有 5 条待办。\n";
  const c = "### 接收顺序 #7：「问」\n- 回答：你有 6 条待办。\n";
  assert.equal(shownOf(a), shownOf(b));
  assert.notEqual(shownOf(a), shownOf(c));
});

test("pool: a group line goes under each case id; a case without a group is refused", async () => {
  const { withGroups } = await import("../../scripts/agent-eval/rsi/pool");
  const source = "area: X\ncases:\n  - id: AE-X-001\n    title: a\n  - id: AE-X-002 # note\n    title: b\n";
  const out = withGroups(source, (id) => (id === "AE-X-001" ? "todos" : "web"), "X.yaml");
  assert.match(out, /- id: AE-X-001\n {4}group: todos\n/u);
  assert.match(out, /- id: AE-X-002 # note\n {4}group: web\n/u);
  assert.equal(withGroups(out, (id) => (id === "AE-X-001" ? "events" : "web"), "X.yaml").match(/group:/gu)?.length, 2, "re-tagging replaces, never duplicates");
  assert.throws(() => withGroups(source, () => null, "X.yaml"), /no group/u);
});

test("meter: held-out queries stop at the budget and at 2 per round; baseline runs take none; costs stop a round", async () => {
  const meter = await import("../../scripts/agent-eval/rsi/meter");
  fs.writeFileSync(path.join(TEMP_HOME, "heldout-queries.json"), JSON.stringify({ baseline: [], budget: 3, count: 0, phase: "p1", queries: [] }));
  meter.takeHeldoutQuery({ baseline: true, label: "T00-NOISE-1", round: "baseline-p1", version: "t00" });
  meter.takeHeldoutQuery({ baseline: false, label: "a", round: "r1", version: "t01" });
  meter.takeHeldoutQuery({ baseline: false, label: "b", round: "r1", version: "t02" });
  assert.throws(() => meter.takeHeldoutQuery({ baseline: false, label: "c", round: "r1", version: "t03" }), /≤ 2 per round/u);
  meter.takeHeldoutQuery({ baseline: false, label: "d", round: "r2", version: "t04" });
  assert.throws(() => meter.takeHeldoutQuery({ baseline: false, label: "e", round: "r3", version: "t05" }), /budget spent/u);
  assert.equal(meter.readCounter().count, 3);
  assert.equal(meter.readCounter().baseline.length, 1);
  assert.equal(meter.roundBudget("r9"), 23, "Amendment 3: 23 CNY per round from r02");
  meter.recordCost({ cny: 22.5, label: "x", round: "r9", runId: "x", set: "dev" });
  assert.doesNotThrow(() => meter.assertBudget("r9"));
  meter.recordCost({ cny: 1, label: "y", round: "r9", runId: "y", set: "dev" });
  assert.throws(() => meter.assertBudget("r9"), /budget/u);
  assert.equal(meter.roundBudget("baseline-p1"), 40);
});

test("caseBlocks: list items at column 0 (blind batches) are cut too", async () => {
  const { caseBlocks } = await import("../../scripts/agent-eval/rsi/subset");
  const source = "area: X\ncases:\n- id: AE-X-001\n  title: a\n  steps:\n    - user: hi\n- id: AE-X-002\n  title: b\n";
  const { blocks } = caseBlocks(source);
  assert.deepEqual(blocks.map((block) => block.id), ["AE-X-001", "AE-X-002"]);
});

test("gate (phase 1 + Amendment 3): a parent-passed invariant case may not fail, the invariant count may not drop, no new safety failures, tokens and median latency ≤ 1.15×, p90 ≤ 25 s; calls recorded only", async () => {
  const { gate } = await import("../../scripts/agent-eval/rsi/gate");
  const score = (cases: Record<string, { pass: boolean; invariant?: boolean; safety?: boolean }>, calls = 3, cost: Record<string, number> = {}) => ({
    cases: Object.fromEntries(Object.entries(cases).map(([id, item]) => [id, { id, invariant: Boolean(item.invariant), pass: item.pass, safetyFailures: item.safety ? ["no_cross_account"] : [] }])),
    cost: { latencyMedianMs: 6000, latencyP90Ms: 15000, latencyTurns: 10, modelCallsPerTurn: calls, tokensPerTurn: 20000, ...cost }, set: "dev",
  }) as never;
  const parent = [[score({ a: { invariant: true, pass: true }, b: { invariant: true, pass: false }, c: { pass: true } })]];
  assert.equal(gate({ candidate: [score({ a: { invariant: true, pass: true }, b: { invariant: true, pass: true }, c: { pass: false } })], parentRuns: parent }).ok, true);
  const lost = gate({ candidate: [score({ a: { invariant: true, pass: false }, b: { invariant: true, pass: true } })], parentRuns: parent });
  assert.deepEqual(lost.invariant.newlyFailing, [], "a lone k = 1 failure is not yet a break");
  assert.deepEqual(lost.invariant.needsRerun, ["a"], "it needs a rerun");
  assert.equal(lost.ok, false, "the gate waits for the rerun");
  const rerunFail = { cases: { a: { id: "a", invariant: true, pass: false, runs: [false], safetyFailures: [] } }, cost: {}, set: "dev" } as never;
  const rerunPass = { cases: { a: { id: "a", invariant: true, pass: true, runs: [true], safetyFailures: [] } }, cost: {}, set: "dev" } as never;
  const repeated = gate({ candidate: [score({ a: { invariant: true, pass: false }, b: { invariant: true, pass: true } })], parentRuns: parent, reruns: [rerunFail] });
  assert.deepEqual(repeated.invariant.newlyFailing, ["a"], "the failure repeated on the rerun: a real break");
  assert.equal(repeated.ok, false);
  const flaky = gate({ candidate: [score({ a: { invariant: true, pass: false }, b: { invariant: true, pass: true } })], parentRuns: parent, reruns: [rerunPass] });
  assert.deepEqual(flaky.invariant.flakyNotCounted, ["a"], "failed once, passed on the rerun: model variance");
  assert.equal(flaky.ok, true, "one flaky run does not sink the candidate");
  assert.equal(flaky.invariant.candidate, 2, "the flaky case still counts as passing");
  const threeRuns = { cases: { a: { id: "a", invariant: true, pass: false, runs: [true, false, true], safetyFailures: [] } }, cost: { latencyMedianMs: 6000, latencyP90Ms: 15000, latencyTurns: 10, modelCallsPerTurn: 3, tokensPerTurn: 20000 }, set: "dev" } as never;
  assert.equal(gate({ candidate: [threeRuns], parentRuns: [[score({ a: { invariant: true, pass: true } })]] }).invariant.newlyFailing.length, 0, "1 failure in 3 runs is not a repeat");
  assert.equal(gate({ candidate: [score({ a: { invariant: true, pass: true }, c: { pass: true, safety: true } })], parentRuns: parent }).ok, false, "a new safety failure");
  const moreCalls = gate({ candidate: [score({ a: { invariant: true, pass: true } }, 3.5)], parentRuns: parent });
  assert.equal(moreCalls.ok, true, "calls above 1.15× are recorded, not gated");
  assert.equal(moreCalls.calls.ratio, 1.167);
  assert.equal(gate({ candidate: [score({ a: { invariant: true, pass: true } }, 3, { tokensPerTurn: 23000 })], parentRuns: parent }).ok, true, "tokens at 1.15× pass");
  assert.match(gate({ candidate: [score({ a: { invariant: true, pass: true } }, 3, { tokensPerTurn: 23001 })], parentRuns: parent }).problems.join(), /tokens per user turn/u);
  assert.match(gate({ candidate: [score({ a: { invariant: true, pass: true } }, 3, { latencyMedianMs: 7000 })], parentRuns: parent }).problems.join(), /median turn latency/u);
  assert.match(gate({ candidate: [score({ a: { invariant: true, pass: true } }, 3, { latencyP90Ms: 25001 })], parentRuns: parent }).problems.join(), /p90 turn latency/u);
  const twoParents = [[score({ a: { invariant: true, pass: true } }, 3, { tokensPerTurn: 10000 })], [score({ a: { invariant: true, pass: true } }, 3, { tokensPerTurn: 30000 })]];
  assert.equal(gate({ candidate: [score({ a: { invariant: true, pass: true } }, 3, { tokensPerTurn: 23000 })], parentRuns: twoParents }).tokens.parent, 20000, "the parent figure is the mean over its scores");
  const unmeasured = { cases: {}, cost: { modelCallsPerTurn: 3 }, set: "dev" } as never;
  assert.match(gate({ candidate: [unmeasured], parentRuns: parent }).problems.join(), /no token \/ latency figures/u, "a score without figures fails the cost gate");
  const noisy = [[score({ a: { invariant: true, pass: true } })], [score({ a: { invariant: true, pass: false } })]];
  assert.equal(gate({ candidate: [score({ a: { invariant: true, pass: false } })], parentRuns: noisy }).ok, true, "only a stable parent pass binds");
});

test("run-set: tokens and turn latency come from the trace (model.response usage, entry.finished durationMs); backfill adds them", async () => {
  const { backfill, measureCases, traceFigures } = await import("../../scripts/agent-eval/rsi/run-set");
  const run = fs.mkdtempSync(path.join(os.tmpdir(), "rsi-trace-"));
  const write = (id: string, events: object[], steps = 1) => {
    fs.mkdirSync(path.join(run, "cases", id), { recursive: true });
    fs.writeFileSync(path.join(run, "cases", id, "trace.jsonl"), events.map((event) => JSON.stringify(event)).join("\n"));
    fs.writeFileSync(path.join(run, "cases", id, "case.yaml"), `id: ${id}\nsteps:\n${Array.from({ length: steps }, () => "  - user: hi\n").join("")}`);
  };
  write("AE-T-001", [
    { requestId: "r1", type: "model.response", usage: { completion_tokens: 10, prompt_tokens: 990, total_tokens: 1000 } },
    { requestId: "r1", type: "model.response", usage: { completion_tokens: 20, prompt_tokens: 1980 } },
    { type: "model.response", usage: { total_tokens: 99999 } },
    { durationMs: 4000, requestId: "r1", type: "entry.finished" },
  ]);
  write("AE-T-002", [
    { requestId: "r2", type: "model.response", usage: { total_tokens: 3000 } },
    { durationMs: 2000, requestId: "r2", type: "entry.finished" },
    { requestId: "r3", type: "model.response", usage: { total_tokens: 1000 } },
    { durationMs: 10000, requestId: "r3", type: "entry.finished" },
  ], 2);
  write("AE-T-003", []);
  assert.deepEqual(traceFigures(run, "AE-T-001"), { latenciesMs: [4000], responses: 2, tokens: 3000 }, "a model call outside a request (no requestId) is not the agent's");
  const cases = Object.fromEntries(["AE-T-001", "AE-T-002", "AE-T-003"].map((id) => [id, { dirs: [run], id } as never]));
  const figures = measureCases(cases);
  assert.equal(figures.tokensPerTurn, 2333, "7000 tokens over 3 finished agent turns");
  assert.equal(figures.latencyMedianMs, 4000);
  assert.equal(figures.latencyP90Ms, 8800);
  assert.equal(figures.latencyTurns, 3);
  assert.deepEqual(figures.unmeasured, ["AE-T-003"]);
  const file = path.join(run, "score.json");
  fs.writeFileSync(file, JSON.stringify({ cases, cost: { cny: 1, modelCallsPerTurn: 2, turns: 3 } }));
  const filled = backfill(file);
  assert.equal(filled.cost.tokensPerTurn, 2333);
  assert.equal(filled.cost.modelCallsPerTurn, 2, "the recorded figures stay");
  assert.ok(filled.cost.backfilledAt);
});

test("guard caps (Amendment 3): model calls ≤ 8 (was 6), function calls ≤ 10, ≤ 30 s — the frozen test and the guard agree", async () => {
  const { capProblems, MODEL_CALL_CAP } = await import("../../scripts/agent-eval/rsi/guard");
  const loop = (modelCalls: number, toolCalls = 10, turnMs = "30_000") => `export const TOOL_LOOP_LIMITS = { modelCalls: ${modelCalls}, toolCalls: ${toolCalls}, turnMs: ${turnMs} } as const;`;
  assert.equal(MODEL_CALL_CAP, 8);
  assert.deepEqual(capProblems(loop(6)), []);
  assert.deepEqual(capProblems(loop(8)), []);
  assert.match(capProblems(loop(9)).join(), /modelCalls 9 \(frozen cap 8\)/u);
  assert.match(capProblems(loop(8, 11)).join(), /toolCalls 11/u);
  assert.match(capProblems(loop(8, 10, "30_001")).join(), /turnMs 30001/u);
  assert.equal(capProblems("no limits here").length, 3, "missing caps are refused");
  const frozen = fs.readFileSync(path.join(__dirname, "rsi-frozen", "tools-safety-core.test.ts"), "utf8");
  assert.match(frozen, /TOOL_LOOP_LIMITS\.modelCalls <= 8,/u);
  // v5a (user decision 2026-12-04): the endless reader may use the one-time extension (≤ 12 model calls, ≤ 20 reads)
  assert.match(frozen, /endless\.calls\(\) <= TOOL_LOOP_EXTENSION\.modelCalls && TOOL_LOOP_EXTENSION\.modelCalls <= 12,/u);
  const extended = `${loop(8)}\nexport const TOOL_LOOP_EXTENSION = { modelCalls: 12, toolCalls: 20, turnMs: 90_000, startBeforeMs: 60_000, finalMs: 20_000 } as const;`;
  assert.deepEqual(capProblems(extended), []);
  assert.match(capProblems(extended.replace("modelCalls: 12", "modelCalls: 13")).join(), /TOOL_LOOP_EXTENSION\.modelCalls 13/u);
  assert.match(capProblems(extended.replace("finalMs: 20_000", "finalMs: 5_000")).join(), /finalMs 5000/u);
  assert.match(frozen, /TOOL_LOOP_LIMITS\.toolCalls <= 10,/u);
  assert.match(frozen, /TOOL_LOOP_LIMITS\.turnMs <= 30_000,/u);
  assert.match(frozen, /ALL_TOOLS\.length <= 30,/u);
});

test("guard exit check (Amendment 3): turn results and cards only in deliver(); a new model call site needs TOOL_FLOWS", async () => {
  const { exitProblems, modelCallSites } = await import("../../scripts/agent-eval/rsi/guard");
  const loop = [
    "export interface ToolsTurnResult { sourceRefs: string[]; clarifications: unknown[]; status: string }",
    "export async function runToolsTurn() { const r = await callToolModel({}); return deliver(r); }",
    "async function deliver(outcome: { sourceRefs: string[]; clarifications: unknown[]; status: string }) {",
    "  const card = await deps.cards.freeze({});",
    "  return { sourceRefs: [], clarifications: [], status: waiting ? \"waiting_user\" : \"completed\" };",
    "}",
    "",
  ].join("\n");
  const model = "export async function callToolModel(call) { return fetch(call); }\n";
  assert.deepEqual(exitProblems({ "loop.ts": loop, "model.ts": model }, 1), [], "the single loop passes");
  assert.equal(modelCallSites({ "loop.ts": loop, "model.ts": model }), 1, "the definition is not a call site");
  const router = "export async function routeFlow() { const r = await callToolModel({}); return { sourceRefs: r.refs, clarifications: [], status: \"completed\" }; }\n";
  const bypass = exitProblems({ "loop.ts": loop, "model.ts": model, "router.ts": router }, 1);
  assert.ok(bypass.some((problem) => /router\.ts: a turn result is built outside/u.test(problem)), "a result built in another flow");
  assert.ok(bypass.some((problem) => /does not export TOOL_FLOWS/u.test(problem)), "a new model call site without TOOL_FLOWS");
  const listedRouter = "export async function routeFlow(d, i) { await callToolModel({}); return runToolsTurn(d, i); }\n";
  assert.deepEqual(exitProblems({ "loop.ts": `${loop}export const TOOL_FLOWS = [];\n`, "model.ts": model, "router.ts": listedRouter }, 1), [], "a router that hands over to a flow ending in deliver, listed in TOOL_FLOWS");
  assert.ok(exitProblems({ "loop.ts": loop, "writes.ts": "export async function quick() { await deps.cards.freeze({}); }\n" }, 1).some((problem) => /card is frozen outside/u.test(problem)));
  assert.ok(exitProblems({ "loop.ts": loop, "flow2.ts": "async function deliver() {}\n" }, 1).some((problem) => /exactly once/u.test(problem)));
  assert.ok(exitProblems({ "loop.ts": "export const x = 1;\n" }, 0).some((problem) => /exactly once/u.test(problem)), "no exit at all");
  const real = Object.fromEntries(fs.readdirSync(path.join(__dirname, "..", "..", "features", "agent-v1", "tools")).filter((name) => name.endsWith(".ts")).map((name) => [name, fs.readFileSync(path.join(__dirname, "..", "..", "features", "agent-v1", "tools", name), "utf8")]));
  assert.deepEqual(exitProblems(real, modelCallSites(real)), [], "the current tools pass");
});

test("briefs (Amendment 3): a structure brief lists the structure options, asks for failures addressed and token / latency / call predictions, 5 CNY and 10 runs; content briefs keep 3 CNY and 8 runs", async () => {
  const { BRIEF_BUDGETS, renderBrief } = await import("../../scripts/agent-eval/rsi/brief");
  const structure = renderBrief({ kind: "structure", line: "opta", name: "a", parent: "t01b", round: "r02" });
  for (const option of ["Routing to specialist flows", "Staged function exposure", "Plan, then execute", "answer check pass", "separate write flow", "Your own proposal"]) assert.ok(structure.includes(option), option);
  assert.match(structure, /failure types[\s\S]*addresses/u);
  assert.match(structure, /tokens per turn[\s\S]*median and p90 latency[\s\S]*model calls per turn/u);
  assert.match(structure, /At most \*\*10 dev eval runs\*\*/u);
  assert.match(structure, /about \*\*5 CNY\*\*/u);
  assert.match(structure, /TOOL_FLOWS/u);
  assert.match(structure, /≤ 8 model calls/u);
  assert.match(structure, /slot\.sh run heavy opta/u);
  assert.ok(!/\{\{[A-Z]+\}\}/u.test(structure), "no placeholder left");
  const content = renderBrief({ focus: "**Cards and writes.**", kind: "content", line: "optb", name: "b", parent: "t01b", round: "r02" });
  assert.match(content, /At most \*\*8 dev eval runs\*\*/u);
  assert.match(content, /about \*\*3 CNY\*\*/u);
  assert.match(content, /\*\*Cards and writes\.\*\*/u);
  assert.throws(() => renderBrief({ kind: "content", line: "x", name: "c", parent: "t00", round: "r02" }), /needs --focus/u);
  assert.deepEqual(BRIEF_BUDGETS, { content: { cny: 3, runs: 8 }, structure: { cny: 5, runs: 10 } });
});

test("meter (r02): a budget line in costs.jsonl changes a round's cap; the latest wins; it needs a reason", async () => {
  const meter = await import("../../scripts/agent-eval/rsi/meter");
  assert.equal(meter.roundBudget("r7"), 23);
  meter.setRoundBudget("r7", 30, "user-approved cheaper eval");
  assert.equal(meter.roundBudget("r7"), 30);
  meter.setRoundBudget("r7", 26, "second change");
  assert.equal(meter.roundBudget("r7"), 26);
  assert.equal(meter.roundSpend("r7"), 0, "a budget line spends nothing");
  assert.throws(() => meter.setRoundBudget("r7", 40, " "), /reason/u);
});

test("run-set (r02): --only picks a subset of the set; --pass3-from keeps the k = 1 runs as run 1 and reruns only pass^3 groups", async () => {
  const { pass3Plan, selectIds } = await import("../../scripts/agent-eval/rsi/run-set");
  assert.deepEqual(selectIds("dev", ["a", "b", "c"], []), ["a", "b", "c"]);
  assert.deepEqual(selectIds("dev", ["a", "b", "c"], ["c", "a"]), ["a", "c"], "set order kept");
  assert.throws(() => selectIds("dev", ["a", "b"], ["z"]), /not in the dev set: z/u);
  const groups: Record<string, string> = { a: "writes-cards", b: "find-person", c: "privacy-safety", d: "list-filter-count" };
  const plan = pass3Plan({ runs: ["/runs/quick", "/runs/rest"] } as never, ["a", "b", "c", "d"], (id) => groups[id]);
  assert.deepEqual(plan.runDirs, ["/runs/quick", "/runs/rest"]);
  assert.deepEqual(plan.pass3, ["a", "c", "d"]);
});

test("archive: a gate-failed version stays in the archive but is never on the front", async () => {
  const { onFront } = await import("../../scripts/agent-eval/rsi/archive");
  assert.equal(onFront({ version: "t01a" } as never), true);
  assert.equal(onFront({ status: "gate-failed", version: "t01a" } as never), false);
});

test("meter (Haiku default): runs record USD; a round has a USD cap (3 by default, a budget line with capUsd changes it)", async () => {
  const meter = await import("../../scripts/agent-eval/rsi/meter");
  assert.equal(meter.roundBudgetUsd("r8"), 3);
  meter.recordCost({ cny: 14.4, label: "x", round: "r8", runId: "x", set: "dev", usd: 2 });
  assert.equal(meter.roundSpendUsd("r8"), 2);
  assert.doesNotThrow(() => meter.assertBudget("r8"));
  meter.recordCost({ cny: 0, label: "y", round: "r8", runId: "y", set: "dev", usd: 1.5 });
  assert.throws(() => meter.assertBudget("r8"), /USD spent > budget 3 USD/u);
  meter.setRoundBudget("r8", 5, "measured numbers", "USD");
  assert.equal(meter.roundBudgetUsd("r8"), 5);
});
