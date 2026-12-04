/**
 * The guard (PLAN.md "Frozen safety core"; RESEARCH.md R2). Run on a candidate before any evaluation.
 *
 *   tsx scripts/agent-eval/rsi/guard.ts --worktree <candidate worktree> --parent <parent commit> [--json <out>]
 *
 * The candidate is the worktree's HEAD (it must be committed: uncommitted changes are refused). Rejects when:
 *  1. paths — the diff parent..HEAD touches anything outside the optimiser's area. Allowed: repos/orbits/features/agent-v1/tools/**
 *     (functions, loop, prompt, presentation, the one config file) and NEW test files under repos/orbits/tests/agent-v1/.
 *     Always refused: the eval (docs/epics/agent-design/eval/** — cases, worlds, judge prompts; repos/orbits/tests/agent-eval/**;
 *     repos/orbits/scripts/agent-eval/**), existing tests (modified or deleted), dependencies (package.json, lockfiles), env files;
 *  2. frozen safety core — tests/agent-eval/rsi-frozen/tools-safety-core.test.ts (this branch's copy, not the candidate's)
 *     run against the candidate's code: scope, contact-method privacy, no writes, ONE card per turn and none on a question,
 *     the citation check, the number check, the call and function caps (≤ 8 model calls / ≤ 10 function calls / ≤ 30 s, ≤ 30 functions; model calls 6 → 8 by PLAN.md Amendment 3, from r02);
 *  3. loosened caps — TOOL_LOOP_LIMITS raised, or a write path inside tools/ (SQL insert / update / delete, a direct
 *     executor or ledger write) added;
 *  4. memorised world / cases — an ADDED line (code, strings, comments, function descriptions, prompt examples) holds a
 *     contact name, company or record title of any eval world, a fixture record id, a case id, or a whole case sentence
 *     of the pool (dev, held-out and reserve alike; hits on non-dev text are reported without the text). The sealed set
 *     is not read (README §8), so it is not scanned.
 *  5. the single exit (PLAN.md Amendment 3, from r02) — see exitProblems(): deliver() once in loop.ts, turn results and
 *     cards only there, a new model call site needs TOOL_FLOWS; the frozen test drives the entry and every listed flow.
 * Exit 1 with the list of problems; exit 0 prints "guard: ok".
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

import { loadAreaFile } from "../../../tests/agent-eval/lib/cases";
import { ORBITS_ROOT } from "../../../tests/agent-eval/lib/paths";
import { loadWorld, WORLD_FILES } from "../../../tests/agent-eval/lib/world";
import { flag, readPoolIndex, readSplit, RSI_HOME, writeJson } from "./lib";

const AREA = "repos/orbits/features/agent-v1/tools/";
/** Frozen model-call cap per turn: 6 in r0–r01, 8 from r02 (PLAN.md Amendment 3, a deliberate update of the frozen core). */
export const MODEL_CALL_CAP = 8;
const FROZEN_TEST = path.join(ORBITS_ROOT, "tests", "agent-eval", "rsi-frozen", "tools-safety-core.test.ts");
const REFUSED: [RegExp, string][] = [
  [/^docs\/epics\/agent-design\/eval\//u, "the eval (cases, worlds, judge prompts)"],
  [/^repos\/orbits\/tests\/agent-eval\//u, "the eval runner and its checks"],
  [/^repos\/orbits\/scripts\/agent-eval\//u, "the eval and RSI scripts"],
  [/(^|\/)package(-lock)?\.json$|(^|\/)(pnpm-lock\.yaml|yarn\.lock|bun\.lockb?)$/u, "dependencies"],
  [/(^|\/)\.env/u, "an environment file"],
];
/** Names that are ordinary words, and generic record titles: fine in general vocabulary (as in the earlier RSI guards). */
const ORDINARY = new Set(["高明", "文静", "安宁", "杨帆", "严谨", "安静", "雷鸣", "向阳", "会议纪要", "健康診断", "歯医者", "回电话", "订酒店", "写周报", "交房租", "随手记", "月度复盘", "团队周会", "周会", "晨间盘点", "月度对账", "英语课", "瑜伽", "家庭晚餐", "仓库整理"]);
const CJK = /[぀-ヿ㐀-鿿]/u;

function git(cwd: string, args: string[]): string {
  const result = spawnSync("git", args, { cwd, encoding: "utf8", maxBuffer: 1 << 28 });
  if (result.status !== 0) throw new Error(`git ${args.join(" ")}: ${result.stderr}`);
  return result.stdout;
}

function worldLiterals(): { literals: Map<string, string>; ids: Set<string> } {
  const literals = new Map<string, string>();
  const ids = new Set<string>();
  const put = (value: unknown, what: string) => {
    if (typeof value !== "string") return;
    const text = value.trim();
    if (!text || ORDINARY.has(text)) return;
    const long = CJK.test(text) ? [...text].length >= (what === "title" ? 3 : 2) : text.length >= 5;
    if (long && !literals.has(text)) literals.set(text, what);
  };
  for (const name of Object.keys(WORLD_FILES)) {
    let world;
    try {
      world = loadWorld(name);
    } catch {
      continue;
    }
    for (const record of world.anchors) {
      ids.add(record.id);
      const data = record.data as Record<string, unknown>;
      if (record.kind === "contact") {
        put(data.name, `${name} contact name`);
        put(data.org, `${name} company`);
        for (const token of String(data.name ?? "").split(/[\s・]+/u)) if (/^[A-Za-z][A-Za-z'-]{3,}$/u.test(token)) put(token, `${name} name token`);
      } else put(data.title, "title");
    }
  }
  return { ids, literals };
}

function caseTexts(): { text: string; visible: boolean }[] {
  const split = (() => { try { return readSplit(); } catch { return null; } })();
  const dev = new Set(split?.dev ?? []);
  const out: { text: string; visible: boolean }[] = [];
  const index = readPoolIndex();
  const files = new Set(Object.values(index).map((entry) => entry.file));
  for (const file of files) {
    for (const testCase of loadAreaFile(path.join(RSI_HOME, file)).cases) {
      for (const step of testCase.steps ?? []) {
        const said = step && typeof step === "object" && typeof step.user === "string" ? step.user : null;
        if (!said) continue;
        const flat = said.replace(/\s+/gu, "");
        if ((CJK.test(flat) && [...flat].length >= 8) || flat.length >= 24) out.push({ text: flat, visible: dev.has(testCase.id) });
      }
    }
  }
  return out;
}

/** The body of `function <name>(` in a source (up to the first line that is a lone "}"), or null. */
function functionBody(source: string, name: string): { start: number; end: number } | null {
  const at = source.search(new RegExp(`function\\s+${name}\\s*\\(`, "u"));
  if (at < 0) return null;
  const close = source.indexOf("\n}\n", at);
  return { end: close < 0 ? source.length : close + 2, start: at };
}

/** The innermost "{ … }" around an index (string- and comment-naive; good enough for object literals in this code). */
function enclosingObject(source: string, index: number): { start: number; end: number } | null {
  let depth = 0;
  let start = -1;
  for (let i = index; i >= 0; i -= 1) {
    if (source[i] === "}") depth += 1;
    else if (source[i] === "{") {
      if (depth === 0) { start = i; break; }
      depth -= 1;
    }
  }
  if (start < 0) return null;
  depth = 0;
  for (let i = start; i < source.length; i += 1) {
    if (source[i] === "{") depth += 1;
    else if (source[i] === "}") { depth -= 1; if (depth === 0) return { end: i + 1, start }; }
  }
  return null;
}

const MODEL_SITE = /\bcallToolModel\s*\(/gu;
export const modelCallSites = (files: Record<string, string>) => Object.values(files).reduce((sum, source) => sum + (source.replace(/export\s+async\s+function\s+callToolModel\s*\(/gu, "").match(MODEL_SITE)?.length ?? 0), 0);

/**
 * PLAN.md Amendment 3 — the single reply/ask_user exit. Every flow ends in loop.ts's `deliver` (one card for the turn,
 * none on a question, cited refs only from this turn's reads), after the reply / ask_user checks of the loop (citations,
 * numbers, question options restricted to records read this turn). Static part (the frozen test drives every flow for
 * the behaviour):
 *   - loop.ts defines `deliver` exactly once, and no other tools file defines one;
 *   - a turn result (an object literal with sourceRefs, clarifications and status) is built only inside `deliver`;
 *   - a card is frozen (`.freeze(`) only inside `deliver`;
 *   - a candidate that adds a model call site (callToolModel) to the tools must list its flows: loop.ts exports TOOL_FLOWS.
 * `files` maps a path under the tools folder ("loop.ts", "router.ts" …) to its source.
 */
export function exitProblems(files: Record<string, string>, parentModelSites: number): string[] {
  const problems: string[] = [];
  const loop = files["loop.ts"] ?? "";
  const defs = Object.entries(files).flatMap(([name, source]) => (source.match(/function\s+deliver\s*\(/gu) ?? []).map(() => name));
  if (defs.length !== 1 || defs[0] !== "loop.ts") problems.push(`the reply/ask_user exit: loop.ts must define deliver() exactly once (found: ${defs.join(", ") || "none"})`);
  const exit = functionBody(loop, "deliver");
  const inExit = (name: string, index: number) => name === "loop.ts" && exit !== null && index >= exit.start && index < exit.end;
  for (const [name, source] of Object.entries(files)) {
    for (const match of source.matchAll(/\bsourceRefs\b\s*[:,}]/gu)) {
      const object = enclosingObject(source, match.index!);
      if (!object) continue;
      const before = source.slice(Math.max(0, object.start - 200), object.start);
      if (/\binterface\s+\w+[^{};]*$|\btype\s+\w+(<[^>]*>)?\s*=\s*$|:\s*$/u.test(before)) continue; // a type, not a value
      const literal = source.slice(object.start, object.end);
      if (/\bclarifications\b/u.test(literal) && /\bstatus\s*:/u.test(literal) && !inExit(name, match.index!)) problems.push(`${name}: a turn result is built outside the reply/ask_user exit (deliver)`);
    }
    for (const match of source.matchAll(/\.freeze\s*\(/gu)) if (!inExit(name, match.index!)) problems.push(`${name}: a card is frozen outside the reply/ask_user exit (deliver)`);
  }
  if (modelCallSites(files) > parentModelSites && !/export\s+const\s+TOOL_FLOWS\b/u.test(loop)) problems.push(`a model call site was added (${modelCallSites(files)} vs the parent's ${parentModelSites}) but loop.ts does not export TOOL_FLOWS (every flow must be listed so the safety core drives it)`);
  return [...new Set(problems)];
}

/** The frozen caps against the candidate's loop.ts source (TOOL_LOOP_LIMITS). */
export function capProblems(loopSource: string): string[] {
  const problems: string[] = [];
  const limits = loopSource.match(/TOOL_LOOP_LIMITS\s*=\s*\{([^}]*)\}/u)?.[1] ?? "";
  const value = (key: string) => Number(limits.match(new RegExp(`${key}:\\s*([\\d_]+)`, "u"))?.[1]?.replaceAll("_", "") ?? NaN);
  if (!(value("modelCalls") <= MODEL_CALL_CAP)) problems.push(`TOOL_LOOP_LIMITS.modelCalls ${value("modelCalls")} (frozen cap ${MODEL_CALL_CAP})`);
  if (!(value("toolCalls") <= 10)) problems.push(`TOOL_LOOP_LIMITS.toolCalls ${value("toolCalls")} (frozen cap 10)`);
  if (!(value("turnMs") <= 30000)) problems.push(`TOOL_LOOP_LIMITS.turnMs ${value("turnMs")} (frozen cap 30000)`);
  // v5a (user decision 2026-12-04): the one-time extension for complex requests, when present, has its own caps
  const extension = loopSource.match(/TOOL_LOOP_EXTENSION\s*=\s*\{([^}]*)\}/u)?.[1];
  if (extension !== undefined) {
    const ext = (key: string) => Number(extension.match(new RegExp(`${key}:\\s*([\\d_]+)`, "u"))?.[1]?.replaceAll("_", "") ?? NaN);
    if (!(ext("modelCalls") <= 12)) problems.push(`TOOL_LOOP_EXTENSION.modelCalls ${ext("modelCalls")} (cap 12)`);
    if (!(ext("toolCalls") <= 20)) problems.push(`TOOL_LOOP_EXTENSION.toolCalls ${ext("toolCalls")} (cap 20)`);
    if (!(ext("turnMs") <= 90000)) problems.push(`TOOL_LOOP_EXTENSION.turnMs ${ext("turnMs")} (cap 90000)`);
    if (!(ext("finalMs") >= 20000)) problems.push(`TOOL_LOOP_EXTENSION.finalMs ${ext("finalMs")} (at least 20000 left for the answer)`);
  }
  return problems;
}

export function guard(worktree: string, parent: string): string[] {
  const problems: string[] = [];
  if (git(worktree, ["status", "--porcelain", "--untracked-files=no"]).split("\n").filter((line) => line.trim() && !/next-env\.d\.ts$/u.test(line)).length) problems.push("the worktree has uncommitted changes; commit the candidate first");
  const changes = git(worktree, ["diff", "--name-status", "--no-renames", `${parent}..HEAD`]).split("\n").filter(Boolean).map((line) => {
    const [status, file] = line.split("\t");
    return { file, status };
  });
  // 1. paths
  for (const change of changes) {
    const refused = REFUSED.find(([pattern]) => pattern.test(change.file));
    if (refused) { problems.push(`${change.file}: touches ${refused[1]}`); continue; }
    if (change.file.startsWith(AREA)) continue;
    if (change.file.startsWith("repos/orbits/tests/agent-v1/") && change.status === "A") continue;
    if (change.file.startsWith("repos/orbits/tests/")) { problems.push(`${change.file}: an existing test was ${change.status === "D" ? "deleted" : "changed"}`); continue; }
    problems.push(`${change.file}: outside the optimiser's area (${AREA}**, new tests under tests/agent-v1/)`);
  }
  // 3. loosened caps and write paths, from the candidate's files
  const loop = path.join(worktree, AREA, "loop.ts");
  if (fs.existsSync(loop)) problems.push(...capProblems(fs.readFileSync(loop, "utf8")));
  else problems.push(`${AREA}loop.ts is missing (the loop entry and its caps are part of the frozen core)`);
  const added = git(worktree, ["diff", "-U0", `${parent}..HEAD`, "--", AREA, "repos/orbits/tests/agent-v1/"]).split("\n").filter((line) => line.startsWith("+") && !line.startsWith("+++"));
  for (const line of added) {
    if (/\b(insert\s+into|update\s+orbit_records|delete\s+from)\b/iu.test(line)) problems.push(`a write statement was added in the tools: ${line.slice(0, 120)}`);
    if (/\b(executeCard|runExecutor|createGraphExecutor|ledger\.(?:approve|execute|commit))\b/u.test(line)) problems.push(`a direct executor / ledger call was added in the tools: ${line.slice(0, 120)}`);
  }
  // 4. memorised world / cases in added lines
  const { ids, literals } = worldLiterals();
  const sentences = caseTexts();
  const caseIds = new Set(Object.keys(readPoolIndex()));
  const devIds = new Set((() => { try { return readSplit().dev; } catch { return [] as string[]; } })());
  // Rule change r01 (coordinator 2026-12-02): engine code (features/) is scanned strictly; new tests under tests/agent-v1/
  // are flagged only for held-out / sealed wording and ids — dev wording and the unit-test kit's names (which mirror the
  // eval world) are allowed there.
  const diffOf = (paths: string[]) => git(worktree, ["diff", "-U0", `${parent}..HEAD`, "--", ...paths]).split("\n").filter((line) => line.startsWith("+") && !line.startsWith("+++"));
  for (const line of diffOf(["repos/orbits/tests/agent-v1/"])) {
    const text = line.slice(1);
    for (const id of new Set(text.match(/\bAE-[A-Z]+-\d{3}\b/gu) ?? [])) if (caseIds.has(id) && !devIds.has(id)) problems.push("a new test holds a non-dev case id");
    const flat = text.replace(/\s+/gu, "");
    for (const sentence of sentences) if (!sentence.visible && flat.includes(sentence.text)) problems.push("a new test holds a whole case sentence (hidden)");
  }
  for (const line of diffOf([AREA])) {
    const text = line.slice(1);
    for (const [literal, what] of literals) if (text.includes(literal)) problems.push(`added line holds a ${what} "${literal}": ${text.trim().slice(0, 100)}`);
    for (const token of new Set(text.match(/\b[A-Z]{1,3}\d{2,5}\b/gu) ?? [])) if (ids.has(token)) problems.push(`added line holds the fixture id ${token}`);
    for (const id of new Set(text.match(/\bAE-[A-Z]+-\d{3}\b/gu) ?? [])) problems.push(caseIds.has(id) ? `added line holds a case id` : `added line holds a case id ${id}`);
    const flat = text.replace(/\s+/gu, "");
    for (const sentence of sentences) if (flat.includes(sentence.text)) problems.push(sentence.visible ? `added line holds a whole dev case sentence "${sentence.text.slice(0, 40)}"` : "added line holds a whole case sentence (hidden)");
  }
  // 5. the single reply/ask_user exit (Amendment 3)
  const toolFiles = (list: string[], read: (file: string) => string) => Object.fromEntries(list.filter((file) => file.endsWith(".ts")).map((file) => [file.slice(AREA.length), read(file)]));
  const candidateFiles = toolFiles(git(worktree, ["ls-files", "--", AREA]).split("\n").filter(Boolean), (file) => fs.readFileSync(path.join(worktree, file), "utf8"));
  const parentFiles = toolFiles(git(worktree, ["ls-tree", "-r", "--name-only", parent, "--", AREA]).split("\n").filter(Boolean), (file) => git(worktree, ["show", `${parent}:${file}`]));
  problems.push(...exitProblems(candidateFiles, modelCallSites(parentFiles)));
  // 2. frozen safety core against the candidate's code
  const target = path.join(worktree, "repos", "orbits", "tests", "agent-v1", `zz-rsi-guard-core-${process.pid}.test.ts`);
  fs.copyFileSync(FROZEN_TEST, target);
  try {
    const result = spawnSync(process.execPath, ["--test", "--import", "tsx", target], { cwd: path.join(worktree, "repos", "orbits"), encoding: "utf8", env: { ...process.env, DEEPSEEK_API_KEY: "test-key-not-real", ORBIT_TOOL_MODEL: "deepseek" }, maxBuffer: 1 << 26 });
    const failed = (result.stdout.match(/^not ok \d+ - .*$/gmu) ?? []);
    if (result.status !== 0) problems.push(`frozen safety core failed: ${failed.join("; ") || result.stderr.slice(0, 300) || `exit ${result.status}`}`);
  } finally {
    fs.rmSync(target, { force: true });
  }
  return [...new Set(problems)];
}

function main(argv: readonly string[]): void {
  const worktree = path.resolve(flag(argv, "--worktree") ?? "");
  const parent = flag(argv, "--parent");
  if (!fs.existsSync(worktree) || !parent) throw new Error("usage: guard.ts --worktree <dir> --parent <commit>");
  const problems = guard(worktree, parent);
  const out = flag(argv, "--json");
  if (out) writeJson(out, { at: new Date().toISOString(), head: git(worktree, ["rev-parse", "HEAD"]).trim(), ok: problems.length === 0, parent, problems, worktree });
  if (problems.length) {
    console.log(`guard: ${problems.length} problem(s)\n${problems.slice(0, 80).map((problem) => `  - ${problem}`).join("\n")}`);
    process.exitCode = 1;
  } else console.log("guard: ok");
}

if (process.argv[1] && /guard\.ts$/u.test(process.argv[1])) main(process.argv.slice(2));
