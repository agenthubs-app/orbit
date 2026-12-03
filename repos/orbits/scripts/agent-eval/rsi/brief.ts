/**
 * Renders an optimiser brief from a template (PLAN.md Amendment 3: one structure optimiser per round, the others content).
 *
 *   tsx scripts/agent-eval/rsi/brief.ts --kind structure|content --round r02 --name a --line opta --parent t01b
 *       [--focus <file with the focus-area text>] --out <BRIEF-a.md>
 *
 * Budgets: structure ≈ 5 CNY and ≤ 10 dev runs; content ≈ 3 CNY and ≤ 8 dev runs.
 */
import fs from "node:fs";
import path from "node:path";

import { flag, PHASE } from "./lib";

export const BRIEF_BUDGETS = { content: { cny: 3, runs: 8 }, structure: { cny: 5, runs: 10 } } as const;
const DIR = path.join(__dirname, "briefs");

export function renderBrief(input: { kind: "structure" | "content"; round: string; name: string; line: string; parent: string; focus?: string }): string {
  const budget = BRIEF_BUDGETS[input.kind];
  if (input.kind === "content" && !input.focus?.trim()) throw new Error("a content brief needs --focus");
  const rules = fs.readFileSync(path.join(DIR, "common-rules.md"), "utf8");
  const values: Record<string, string> = { CNY: String(budget.cny), FOCUS: input.focus?.trim() ?? "", LINE: input.line, NAME: input.name, PARENT: input.parent, PHASE, ROUND: input.round, RUNS: String(budget.runs) };
  const out = fs.readFileSync(path.join(DIR, `${input.kind}.template.md`), "utf8").replace("{{RULES}}", rules).replace(/\{\{([A-Z]+)\}\}/gu, (whole, key: string) => values[key] ?? whole);
  const left = out.match(/\{\{[A-Z]+\}\}/gu);
  if (left) throw new Error(`unfilled placeholders: ${[...new Set(left)].join(", ")}`);
  return out;
}

function main(argv: readonly string[]): void {
  const kind = flag(argv, "--kind");
  if (kind !== "structure" && kind !== "content") throw new Error("--kind structure | content");
  const need = (name: string) => flag(argv, name) ?? (() => { throw new Error(`${name} is required`); })();
  const focusFile = flag(argv, "--focus");
  const text = renderBrief({ focus: focusFile ? fs.readFileSync(focusFile, "utf8") : undefined, kind, line: need("--line"), name: need("--name"), parent: need("--parent"), round: need("--round") });
  fs.writeFileSync(need("--out"), text);
  console.log(`brief: ${kind} brief for ${need("--name")} (${need("--round")}, parent ${need("--parent")}) → ${need("--out")}`);
}

if (process.argv[1] && /brief\.ts$/u.test(process.argv[1])) main(process.argv.slice(2));
