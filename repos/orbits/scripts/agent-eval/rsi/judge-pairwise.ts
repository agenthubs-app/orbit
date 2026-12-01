/**
 * Pairwise judge packs for answers that changed (PLAN.md decision 3; RESEARCH.md R5) and their summary.
 *
 *   tsx scripts/agent-eval/rsi/judge-pairwise.ts pack --candidate <score.json> --parent <score.json> --out <dir> [--seed n] [--all] [--only <ids file>]
 *     For each case of the candidate's score whose final answer or card changed against the parent (run 1 of each),
 *     writes TWO packets, cases/<id>/pair-AB.md and pair-BA.md (the same two answers in opposite order; which one is the
 *     candidate is random per case and written only to <out>/../<name>-key.json, outside the folder judges open).
 *     Unchanged cases carry the parent's judgement over: carried.json lists them with the parent's judge files.
 *     Calls no API: fresh judge sessions write cases/<id>/pairwise-AB.json and pairwise-BA.json.
 *   tsx scripts/agent-eval/rsi/judge-pairwise.ts summary --out <dir> [--aggregate-only]
 *     Reads the verdicts. Both orders agree → that side wins; they disagree → tie (PLAN.md). Per group: candidate better /
 *     tie / parent better, and the paired per-case count (worse ≤ better is a promotion rule). --aggregate-only (held-out)
 *     prints and writes only the per-group counts.
 */
import fs from "node:fs";
import path from "node:path";

import { mulberry32 } from "../../../tests/agent-eval/lib/bulk-generator";
import { REPO_ROOT, flag, GROUPS, readJson, writeJson } from "./lib";
import type { SetScore } from "./run-set";

const PROMPT = path.join(REPO_ROOT, "docs", "epics", "agent-design", "eval", "judge-pairwise-prompt.md");

/** What the user saw that matters for a comparison: each answer and each card line of transcript.md, volatile ids out. */
export function shownOf(transcript: string): string {
  return transcript
    .split("\n")
    .filter((line) => /^- 回答：|^\s*- .*(卡|card)|^### 接收顺序|^- 这一轮结果文档里的卡|^\s{2,}- /u.test(line))
    .map((line) => line.replace(/agreq_[0-9a-f]+|[0-9a-f]{8}-[0-9a-f-]{27,}|#\d+|seq \d+|\d+(\.\d+)? ?s\b/gu, "").trim())
    .join("\n");
}

function caseDir(score: SetScore, id: string, run = 0): string | null {
  const base = score.cases[id]?.dirs?.[run] ?? score.runs[run];
  const dir = base ? path.join(base, "cases", id) : null;
  return dir && fs.existsSync(dir) ? dir : null;
}

function packet(input: { id: string; order: "AB" | "BA"; first: string; second: string; caseYaml: string; out: string }): string {
  const read = (dir: string, name: string) => (fs.existsSync(path.join(dir, name)) ? fs.readFileSync(path.join(dir, name), "utf8") : "(missing)");
  const hard = (dir: string) => readJson<{ checks: { check: string; status: string; detail: string }[] }>(path.join(dir, "hard-checks.json"), { checks: [] }).checks.map((check) => `- ${check.status} ${check.check}: ${check.detail}`).join("\n");
  return [
    "# 成对评审材料",
    "",
    `你是新开的评审会话。按下面「成对评审的指示」评这一例，把结果写成 \`${path.join(input.out, `pairwise-${input.order}.json`)}\`（\`packet\` 写 "${input.order}"）。只读本材料；需要核对时可打开下面两份 trace.jsonl。不要打开别的文件。`,
    "",
    "## 成对评审的指示",
    "",
    fs.readFileSync(PROMPT, "utf8"),
    "",
    "## 用例原文",
    "",
    "```yaml",
    input.caseYaml.trim(),
    "```",
    "",
    "## 回答 1",
    "",
    `trace：\`${path.join(input.first, "trace.jsonl")}\``,
    "",
    "### 代码判定",
    "",
    hard(input.first),
    "",
    "### transcript.md",
    "",
    read(input.first, "transcript.md"),
    "",
    "## 回答 2",
    "",
    `trace：\`${path.join(input.second, "trace.jsonl")}\``,
    "",
    "### 代码判定",
    "",
    hard(input.second),
    "",
    "### transcript.md",
    "",
    read(input.second, "transcript.md"),
    "",
  ].join("\n");
}

function pack(argv: readonly string[]): void {
  const candidate = readJson<SetScore>(flag(argv, "--candidate")!);
  const parent = readJson<SetScore>(flag(argv, "--parent")!);
  const out = path.resolve(flag(argv, "--out")!);
  const rng = mulberry32(Number(flag(argv, "--seed") ?? 20261202));
  // --all: pack every case, changed or not (null distribution of the metric: two runs of the same version).
  // --only <file>: only the case ids listed in the file (e.g. the quick-dev subset).
  const packAll = argv.includes("--all");
  const onlyFile = flag(argv, "--only");
  const only = onlyFile ? new Set(fs.readFileSync(onlyFile, "utf8").split(/\s+/u).filter(Boolean)) : null;
  fs.mkdirSync(path.join(out, "cases"), { recursive: true });
  const key: Record<string, { "1": "candidate" | "parent"; "2": "candidate" | "parent"; group: string }> = {};
  const carried: { id: string; group: string; parentJudgements: string[] }[] = [];
  const missing: string[] = [];
  for (const item of Object.values(candidate.cases)) {
    if (only && !only.has(item.id)) continue;
    const mine = caseDir(candidate, item.id);
    const theirs = caseDir(parent, item.id);
    if (!mine || !theirs) { missing.push(item.id); continue; }
    const changed = shownOf(fs.readFileSync(path.join(mine, "transcript.md"), "utf8")) !== shownOf(fs.readFileSync(path.join(theirs, "transcript.md"), "utf8"));
    if (!changed && !packAll) {
      carried.push({ group: item.group, id: item.id, parentJudgements: fs.readdirSync(theirs).filter((name) => /^(judge-\d+|pairwise-(AB|BA))\.json$/u.test(name)).map((name) => path.join(theirs, name)) });
      continue;
    }
    const candidateFirst = rng() < 0.5;
    const [one, two] = candidateFirst ? [mine, theirs] : [theirs, mine];
    key[item.id] = { "1": candidateFirst ? "candidate" : "parent", "2": candidateFirst ? "parent" : "candidate", group: item.group };
    const dir = path.join(out, "cases", item.id);
    fs.mkdirSync(dir, { recursive: true });
    const caseYaml = fs.readFileSync(path.join(mine, "case.yaml"), "utf8");
    fs.writeFileSync(path.join(dir, "pair-AB.md"), packet({ caseYaml, first: one, id: item.id, order: "AB", out: dir, second: two }));
    fs.writeFileSync(path.join(dir, "pair-BA.md"), packet({ caseYaml, first: two, id: item.id, order: "BA", out: dir, second: one }));
  }
  // The key lives next to the pack folder, not in it: judges open only cases/<id>/pair-*.md.
  writeJson(`${out}-key.json`, { candidate: candidate.label, parent: parent.label, key, note: "AB packet: answer 1 / 2 as written; the BA packet has them swapped." });
  writeJson(path.join(out, "carried.json"), carried);
  fs.writeFileSync(path.join(out, "JUDGING.md"), [`# Pairwise judging — ${candidate.label} vs ${parent.label}`, "", `${Object.keys(key).length} changed case(s) × 2 packets (AB, BA), one fresh judge session per packet; ${carried.length} unchanged case(s) carry the parent's judgement (carried.json).${missing.length ? ` Not compared (missing on one side): ${missing.join(", ")}.` : ""}`, "", ...Object.keys(key).sort().flatMap((id) => [`- ${path.join(out, "cases", id, "pair-AB.md")}`, `- ${path.join(out, "cases", id, "pair-BA.md")}`])].join("\n"));
  console.log(`judge-pairwise pack: ${Object.keys(key).length} changed → ${out}; carried ${carried.length}; missing ${missing.length}`);
}

function summary(argv: readonly string[]): void {
  const out = path.resolve(flag(argv, "--out")!);
  const aggregateOnly = argv.includes("--aggregate-only");
  const { key } = readJson<{ key: Record<string, { "1": string; "2": string; group: string }> }>(`${out}-key.json`);
  const results: Record<string, { group: string; result: "candidate" | "parent" | "tie" | "unjudged" }> = {};
  for (const [id, sides] of Object.entries(key)) {
    const dir = path.join(out, "cases", id);
    const read = (order: "AB" | "BA") => readJson<{ overall?: string } | null>(path.join(dir, `pairwise-${order}.json`), null);
    const ab = read("AB");
    const ba = read("BA");
    if (!ab?.overall || !ba?.overall) { results[id] = { group: sides.group, result: "unjudged" }; continue; }
    const winnerAB = ab.overall === "tie" ? "tie" : sides[ab.overall as "1" | "2"];
    // In the BA packet answer 1 is AB's answer 2.
    const winnerBA = ba.overall === "tie" ? "tie" : sides[ba.overall === "1" ? "2" : "1"];
    results[id] = { group: sides.group, result: winnerAB === winnerBA ? (winnerAB as "candidate" | "parent" | "tie") : "tie" };
  }
  const groups = Object.fromEntries(GROUPS.map((group) => {
    const list = Object.values(results).filter((item) => item.group === group);
    return [group, { candidate: list.filter((item) => item.result === "candidate").length, parent: list.filter((item) => item.result === "parent").length, tie: list.filter((item) => item.result === "tie").length, unjudged: list.filter((item) => item.result === "unjudged").length }];
  }));
  const all = Object.values(results);
  const totals = { better: all.filter((item) => item.result === "candidate").length, tie: all.filter((item) => item.result === "tie").length, unjudged: all.filter((item) => item.result === "unjudged").length, worse: all.filter((item) => item.result === "parent").length };
  writeJson(path.join(out, aggregateOnly ? "pairwise-aggregate.json" : "pairwise-summary.json"), aggregateOnly ? { groups, totals } : { groups, results, totals });
  console.log(`pairwise: candidate better ${totals.better}, tie ${totals.tie}, parent better ${totals.worse}, unjudged ${totals.unjudged} (worse ≤ better: ${totals.worse <= totals.better})`);
  for (const group of GROUPS) console.log(`  ${group.padEnd(22)} +${groups[group].candidate} =${groups[group].tie} -${groups[group].parent}${groups[group].unjudged ? ` ?${groups[group].unjudged}` : ""}`);
}

const [command, ...rest] = process.argv.slice(2);
if (process.argv[1] && /judge-pairwise\.ts$/u.test(process.argv[1])) {
  if (command === "pack") pack(rest);
  else if (command === "summary") summary(rest);
  else throw new Error("usage: judge-pairwise.ts pack --candidate … --parent … --out … | summary --out … [--aggregate-only]");
}
