/**
 * The held-out query counter and the DeepSeek cost meter (tools-rsi/HOW-TO-RUN.md).
 *
 * Counter: RSI_HOME/heldout-queries.json {"phase","count","budget","baseline":[…],"queries":[…]}. A candidate's held-out
 * evaluation (run-set.ts --set heldout without --baseline) takes one query; at the budget the script refuses. Baseline
 * and noise runs of the phase's starting version are listed under `baseline` and take none (brief step 5).
 * Meter: RSI_HOME/costs.jsonl, one line per eval run {at, round, label, runId, set, cny}. A round may spend
 * ROUND_BUDGET_CNY (23 CNY from r02, PLAN.md Amendment 3; 20 before); the baseline round "baseline-<phase>" may spend
 * BASELINE_BUDGET_CNY.
 *
 *   tsx scripts/agent-eval/rsi/meter.ts status [--round <id>]
 *   tsx scripts/agent-eval/rsi/meter.ts budget --round <id> --cap <CNY> --reason <text>   (logged in costs.jsonl; the latest wins)
 */
import fs from "node:fs";

import { BASELINE_BUDGET_CNY, COST_FILE, COUNTER_FILE, flag, PHASE, readJson, ROUND_BUDGET_CNY, ROUND_BUDGET_USD, writeJson } from "./lib";

export interface Counter {
  phase: string;
  count: number;
  budget: number;
  note?: string;
  baseline: { at: string; label: string; version: string }[];
  queries: { at: string; label: string; version: string; round: string }[];
}

export function readCounter(): Counter {
  const counter = readJson<Counter>(COUNTER_FILE, { baseline: [], budget: 20, count: 0, phase: PHASE, queries: [] });
  return { baseline: [], queries: [], ...counter };
}

/** Takes one held-out query for a candidate, or records a baseline run (no query). Throws at the budget. */
export function takeHeldoutQuery(input: { version: string; label: string; round: string; baseline: boolean }): Counter {
  const counter = readCounter();
  if (counter.phase !== PHASE) throw new Error(`the counter is for phase ${counter.phase}, this is ${PHASE}; start the new phase first`);
  const at = new Date().toISOString();
  if (input.baseline) counter.baseline.push({ at, label: input.label, version: input.version });
  else {
    if (counter.count >= counter.budget) throw new Error(`held-out budget spent: ${counter.count}/${counter.budget} queries in phase ${PHASE} (PLAN.md: rotate to a fresh blind batch)`);
    const sameRound = counter.queries.filter((query) => query.round === input.round).length;
    if (sameRound >= 2) throw new Error(`round ${input.round} already used ${sameRound} held-out evaluations (PLAN.md: ≤ 2 per round)`);
    counter.count += 1;
    counter.queries.push({ at, label: input.label, round: input.round, version: input.version });
  }
  writeJson(COUNTER_FILE, counter);
  return counter;
}

export interface CostLine {
  at: string;
  round: string;
  label: string;
  runId: string;
  set: string;
  cny: number;
  /** Anthropic spend of the run in USD (from 2026-12-02; Haiku is the default model). */
  usd?: number;
  /** A budget change line (cny 0): the round's new cap and why. */
  type?: "budget";
  capCny?: number;
  capUsd?: number;
  reason?: string;
}

export function costLines(): CostLine[] {
  if (!fs.existsSync(COST_FILE)) return [];
  return fs.readFileSync(COST_FILE, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line) as CostLine);
}

/** A round's cap: the latest budget line for it in costs.jsonl ({type: "budget", capCny, reason}), else the default. */
export function roundBudget(round: string): number {
  const changes = costLines().filter((line) => line.round === round && line.type === "budget" && typeof line.capCny === "number");
  if (changes.length) return changes[changes.length - 1].capCny!;
  return round.startsWith("baseline") ? BASELINE_BUDGET_CNY : ROUND_BUDGET_CNY;
}

/** Records a change of a round's cap (cny 0, so the spend is unchanged). */
export function setRoundBudget(round: string, capCny: number, reason: string, currency: "CNY" | "USD" = "CNY"): void {
  if (!reason.trim()) throw new Error("a budget change needs a reason");
  if (currency === "USD") recordCost({ capUsd: capCny, cny: 0, label: `${round} budget cap → ${capCny} USD`, reason, round, runId: "budget-change", set: "budget", type: "budget" });
  else recordCost({ capCny, cny: 0, label: `${round} budget cap → ${capCny} CNY`, reason, round, runId: "budget-change", set: "budget", type: "budget" });
}

/** A round's USD cap (Anthropic spend): the latest budget line with capUsd, else ROUND_BUDGET_USD. */
export function roundBudgetUsd(round: string): number {
  const changes = costLines().filter((line) => line.round === round && line.type === "budget" && typeof line.capUsd === "number");
  return changes.length ? changes[changes.length - 1].capUsd! : ROUND_BUDGET_USD;
}

export function roundSpendUsd(round: string): number {
  return costLines().filter((line) => line.round === round).reduce((sum, line) => sum + (line.usd ?? 0), 0);
}

export function roundSpend(round: string): number {
  return costLines().filter((line) => line.round === round).reduce((sum, line) => sum + line.cny, 0);
}

/** Refuses to start when the round has spent its budget (or would with `estimate` more). */
export function assertBudget(round: string, estimate = 0): void {
  const spent = roundSpend(round);
  const budget = roundBudget(round);
  if (spent + estimate > budget) throw new Error(`round ${round}: ${spent.toFixed(2)} CNY spent${estimate ? ` + ${estimate.toFixed(2)} estimated` : ""} > budget ${budget} CNY`);
  const usd = roundSpendUsd(round);
  const capUsd = roundBudgetUsd(round);
  if (usd > capUsd) throw new Error(`round ${round}: ${usd.toFixed(2)} USD spent > budget ${capUsd} USD`);
}

export function recordCost(line: Omit<CostLine, "at">): void {
  fs.appendFileSync(COST_FILE, `${JSON.stringify({ at: new Date().toISOString(), ...line })}\n`);
}

function main(argv: readonly string[]): void {
  if (argv[0] === "budget") {
    const round = flag(argv, "--round");
    const cap = Number(flag(argv, "--cap"));
    const currency = flag(argv, "--currency") === "USD" ? "USD" : "CNY";
    if (!round || !(cap > 0)) throw new Error("usage: meter.ts budget --round <id> --cap <amount> [--currency CNY|USD] --reason <text>");
    setRoundBudget(round, cap, flag(argv, "--reason") ?? "", currency);
    console.log(`meter: round ${round} cap → ${cap} ${currency}`);
    return;
  }
  if (argv[0] !== "status") throw new Error("usage: meter.ts status [--round <id>] | budget --round <id> --cap <CNY> --reason <text>");
  const counter = readCounter();
  console.log(`held-out queries (phase ${counter.phase}): ${counter.count}/${counter.budget}; baseline runs (not counted): ${counter.baseline.length}`);
  const round = flag(argv, "--round");
  const lines = costLines();
  const rounds = [...new Set(lines.map((line) => line.round))];
  for (const name of round ? [round] : rounds) console.log(`round ${name}: ${roundSpend(name).toFixed(4)} CNY of ${roundBudget(name)} (${lines.filter((line) => line.round === name).length} run(s))`);
  console.log(`total: ${lines.reduce((sum, line) => sum + line.cny, 0).toFixed(4)} CNY`);
}

if (process.argv[1] && /meter\.ts$/u.test(process.argv[1])) main(process.argv.slice(2));
