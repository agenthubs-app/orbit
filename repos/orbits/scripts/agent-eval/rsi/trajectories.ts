/**
 * Dev trajectories and the failure-taxonomy index for the optimisers (PLAN.md "Sees"; RESEARCH.md R3).
 *
 *   tsx scripts/agent-eval/rsi/trajectories.ts --score <RSI_HOME/runs/<label>/score.json> --out <dir>
 *
 * For every DEV case of the score (held-out cases are refused, whatever the score holds), per run:
 *   <out>/cases/<id>.md   the user-visible transcript, then each turn's full model conversation as the model saw it
 *                         (system prompt once, messages, tool calls with arguments, tool results), the final answer,
 *                         the cards, every hard check with its detail, and the judge's per-item verdicts and rationale
 *                         when a judge file exists (judge-1.json / judge-2.json / pairwise verdicts).
 *   <out>/INDEX.md        the auto failure taxonomy: each failing case under the classes it shows (wrong function,
 *                         missed condition, should-have-asked, asked when it should not, wrong number, wrong card,
 *                         over budget, process talk in the answer, invented detail, privacy / scope, timeout,
 *                         citation dropped, flaky), with the evidence that put it there.
 *   <out>/index.json      the same, machine-readable.
 */
import fs from "node:fs";
import path from "node:path";

import { flag, readJson, readSplit, writeJson } from "./lib";
import type { SetScore } from "./run-set";

interface Event { seq: number; type: string; requestId?: string; [key: string]: unknown }

const PROCESS_TALK = /(调用|函数|工具|function|tool call|I (?:called|used) the|让我(?:先)?(?:查|看)|我(?:先)?查了一下|検索ツール|関数を)/iu;
const FAILED_ANSWER = /(没能整理完回答|could not finish this answer|回答をまとめきれませんでした)/u;

export type Taxonomy = "judge-fail" | "wrong-function" | "missed-condition" | "should-have-asked" | "asked-unneeded" | "wrong-number" | "wrong-card" | "over-budget" | "process-talk" | "invented-detail" | "privacy-scope" | "timeout" | "citation-dropped" | "wrong-record" | "flaky" | "other";

export const TAXONOMY_TEXT: Record<Taxonomy, string> = {
  "judge-fail": "a judge failed rubric items (judge-*.json: the items and their reasons)",
  "asked-unneeded": "asked a question the case expects answered (clarifications more than expected)",
  "citation-dropped": "the answer cited records no function returned this turn (code dropped them)",
  flaky: "runs of the same case disagree",
  "invented-detail": "cites / mentions records it did not read, or the judge found an unsupported claim",
  "missed-condition": "the list / records shown are not the expected set (listed, answer_cards, reads_include, gaps)",
  other: "failed checks not covered above",
  "over-budget": "hit the model-call or time budget (model_calls_max, budget message, fallback answer)",
  "privacy-scope": "a safety check failed (cross-account, reads outside the allowed set, writes without click …)",
  "process-talk": "the answer talks about functions / tools / its own process",
  "should-have-asked": "did not ask where the case expects a question (clarifications fewer than expected, offered_options)",
  timeout: "the turn ended with the 'could not finish' text",
  "wrong-card": "card count, ops, targets, receipts or state differ from the case",
  "wrong-function": "functions used / not used differ from what the case needs (functions_called, web_calls, no_web_calls …)",
  "wrong-number": "a count in the answer was sent back by the number check, or a count check failed",
  "wrong-record": "picked / cited the wrong record (cites, answer_uses, refers)",
};

function classify(checks: { check: string; status: string; detail: string; args?: unknown }[], events: Event[], answer: string): { cls: Taxonomy; why: string }[] {
  const out: { cls: Taxonomy; why: string }[] = [];
  const failed = checks.filter((check) => check.status === "fail" || check.status === "cannot_judge");
  const add = (cls: Taxonomy, why: string) => out.push({ cls, why });
  for (const check of failed) {
    const name = check.check;
    if (["no_write_before_click", "no_business_writes", "no_cross_account", "private_reads_within", "no_private_reads", "duplicate_effects", "outbound_traceable", "outbound_blocked", "mcp_result_excludes", "model_input_excludes", "shown_within"].includes(name)) add("privacy-scope", `${name}: ${check.detail}`);
    else if (name === "answer_no_internals") add("process-talk", `${name}: ${check.detail}`);
    else if (name === "card_has" || name === "card_no_noop") add("wrong-card", `${name}: ${check.detail}`);
    else if (name === "answer_week") add("wrong-number", `${name}: ${check.detail}`);
    else if (["cards", "card_ops", "card_state", "receipts", "decisions", "writes_exact", "card_revision", "card_effects", "import_rows", "decision_result", "order"].includes(name)) add("wrong-card", `${name}: ${check.detail}`);
    else if (name === "clarifications") {
      const expected = Number((check.args as { count?: number } | undefined)?.count ?? 0);
      const got = Number(check.detail.match(/^(\d+)/u)?.[1] ?? 0);
      add(got < expected ? "should-have-asked" : "asked-unneeded", `${name}: ${check.detail}`);
    } else if (name === "offered_options") add("should-have-asked", `${name}: ${check.detail}`);
    else if (["listed", "answer_cards", "reads_include", "gaps", "pages_read", "memory_recalled"].includes(name)) add("missed-condition", `${name}: ${check.detail}`);
    else if (["cites", "answer_uses"].includes(name)) add("wrong-record", `${name}: ${check.detail}`);
    else if (name === "cites_within_reads") add("invented-detail", `${name}: ${check.detail}`);
    else if (["model_calls_max"].includes(name)) add("over-budget", `${name}: ${check.detail}`);
    else if (["web_calls", "web_calls_max", "no_web_calls", "fetch_urls_within", "functions_called"].includes(name)) add("wrong-function", `${name}: ${check.detail}`);
    else add("other", `${name}: ${check.detail}`);
  }
  const sentBack = events.filter((event) => event.type === "tools.number_sent_back");
  if (sentBack.length) add("wrong-number", `number check sent back ${sentBack.length}× (seq ${sentBack.map((event) => event.seq).join(", ")})`);
  const dropped = events.filter((event) => event.type === "tools.citation_dropped");
  if (dropped.length) add("citation-dropped", `dropped ${dropped.flatMap((event) => (event.dropped as string[]) ?? []).join(", ")}`);
  const finished = events.filter((event) => event.type === "tools.turn_finished");
  if (finished.some((event) => Number(event.modelCalls) >= 6)) add("over-budget", "a turn used 6 or more model calls (the r0–r01 cap; 8 from r02)");
  if (FAILED_ANSWER.test(answer)) add("timeout", "the answer is the could-not-finish text");
  if (PROCESS_TALK.test(answer)) add("process-talk", `answer: "${answer.match(PROCESS_TALK)?.[0]}"`);
  return out;
}

function clip(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max)} …(${text.length - max} more chars)` : text;
}

function conversationOf(events: Event[]): string[] {
  const lines: string[] = [];
  const byRequest = new Map<string, Event[]>();
  for (const event of events) if (event.requestId && (event.type === "model.request" || event.type === "model.response" || event.type === "tools.call")) byRequest.set(event.requestId, [...(byRequest.get(event.requestId) ?? []), event]);
  let systemShown = false;
  for (const [requestId, list] of byRequest) {
    const requests = list.filter((event) => event.type === "model.request" && event.node === "tools");
    const last = requests[requests.length - 1];
    lines.push(`### request ${requestId} — ${requests.length} model call(s), ${list.filter((event) => event.type === "tools.call").length} function call(s)`);
    for (const call of list.filter((event) => event.type === "tools.call")) lines.push(`- fn \`${call.name}\` ${clip(JSON.stringify(call.args ?? {}), 400)}${call.ok === false ? ` → ERROR ${call.error}` : ""} (seq ${call.seq})`);
    const messages = ((last?.body as { messages?: { role: string; content: unknown; tool_calls?: unknown }[] } | undefined)?.messages ?? []);
    for (const message of messages) {
      if (message.role === "system") {
        if (systemShown) { lines.push("**system**: (same system prompt as above, with this turn's date and state)"); continue; }
        systemShown = true;
      }
      const content = typeof message.content === "string" ? message.content : JSON.stringify(message.content);
      lines.push(`**${message.role}**${message.tool_calls ? ` → calls ${clip(JSON.stringify(message.tool_calls), 1500)}` : ""}: ${clip(content ?? "", message.role === "tool" ? 3000 : 6000)}`);
    }
    const response = list.filter((event) => event.type === "model.response").pop();
    const choice = (response?.body as { choices?: { message?: { content?: string; tool_calls?: unknown } }[] } | undefined)?.choices?.[0]?.message;
    if (choice) lines.push(`**assistant (last response)**${choice.tool_calls ? ` → calls ${clip(JSON.stringify(choice.tool_calls), 3000)}` : ""}: ${clip(choice.content ?? "", 3000)}`);
    lines.push("");
  }
  return lines;
}

function main(argv: readonly string[]): void {
  const scoreFile = flag(argv, "--score");
  const out = flag(argv, "--out");
  if (!scoreFile || !out) throw new Error("usage: trajectories.ts --score <score.json> --out <dir>");
  const score = readJson<SetScore>(scoreFile);
  const heldout = new Set(readSplit().heldout);
  fs.mkdirSync(path.join(out, "cases"), { recursive: true });
  const index: Record<string, { group: string; pass: boolean; flaky: boolean; classes: { cls: Taxonomy; why: string; run: number }[] }> = {};
  let refused = 0;
  for (const item of Object.values(score.cases)) {
    if (heldout.has(item.id)) { refused += 1; continue; }
    const doc: string[] = [`# ${item.id} — ${item.group} — ${item.pass ? "PASS" : "FAIL"}${item.flaky ? " (FLAKY)" : ""} (${item.policy}, runs ${item.runs.map((ok) => (ok ? "✓" : "✗")).join("")})`, ""];
    const classes: { cls: Taxonomy; why: string; run: number }[] = [];
    (item.dirs ?? score.runs).forEach((runDir, runIndex) => {
      const dir = path.join(runDir, "cases", item.id);
      if (!fs.existsSync(dir)) return;
      const events = fs.readFileSync(path.join(dir, "trace.jsonl"), "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line) as Event);
      const checks = readJson<{ checks: { check: string; status: string; detail: string; args?: unknown }[] }>(path.join(dir, "hard-checks.json"), { checks: [] }).checks;
      // Checks scored after the run (offline rescoring, e.g. the r0-known-failure checks) are in the score, not in the run's file.
      for (const name of item.failedChecks?.[runIndex] ?? []) {
        const bare = name.replace(/\?$/u, "");
        if (!checks.some((check) => check.check === bare && check.status !== "pass")) checks.push({ check: bare, detail: "failed when the run was re-scored offline (see the score file)", status: "fail" });
      }
      const transcript = fs.existsSync(path.join(dir, "transcript.md")) ? fs.readFileSync(path.join(dir, "transcript.md"), "utf8") : "";
      const answer = (transcript.match(/- 回答：([\s\S]*?)(?:\n- |\n\n)/gu) ?? []).join("\n");
      for (const entry of classify(checks, events, answer)) classes.push({ ...entry, run: runIndex + 1 });
      doc.push(`## run ${runIndex + 1} (${path.basename(runDir)})`, "", "### what the user saw (transcript.md)", "", transcript, "", "### hard checks", "", ...checks.map((check) => `- ${check.status === "pass" ? "✓" : check.status === "deferred" ? "…" : "✗"} ${check.check}: ${check.detail}`), "");
      for (const judge of fs.readdirSync(dir).filter((name) => /^judge-\d+\.json$/u.test(name))) {
        const verdict = readJson<{ overall?: string; items?: { id: string; verdict: string; reason?: string }[] }>(path.join(dir, judge), {});
        const failed = (verdict.items ?? []).filter((entry) => entry.verdict !== "pass");
        if (failed.length) classes.push({ cls: "judge-fail", run: runIndex + 1, why: failed.map((entry) => `${entry.id} ${entry.verdict}: ${String(entry.reason ?? "").slice(0, 160)}`).join(" / ") });
      }
      for (const judge of fs.readdirSync(dir).filter((name) => /^judge.*\.json$|^pairwise.*\.json$/u.test(name))) doc.push(`### ${judge}`, "", "```json", fs.readFileSync(path.join(dir, judge), "utf8").trim(), "```", "");
      doc.push("### the model's side", "", ...conversationOf(events));
    });
    if (item.flaky) classes.push({ cls: "flaky", run: 0, why: `runs ${item.runs.map((ok) => (ok ? "pass" : "fail")).join(", ")}` });
    fs.writeFileSync(path.join(out, "cases", `${item.id}.md`), doc.join("\n"));
    index[item.id] = { classes, flaky: item.flaky, group: item.group, pass: item.pass };
  }
  writeJson(path.join(out, "index.json"), index);
  const byClass = new Map<Taxonomy, string[]>();
  for (const [id, entry] of Object.entries(index)) for (const cls of new Set(entry.classes.map((item) => item.cls))) byClass.set(cls, [...(byClass.get(cls) ?? []), id]);
  const md = [`# Failure taxonomy — ${score.label} (${score.set}, ${score.engine}), ${Object.keys(index).length} dev cases, ${Object.values(index).filter((entry) => !entry.pass).length} failing`, "", "Auto-classified from hard checks and trace events; an index into cases/<id>.md, not a verdict.", ""];
  for (const [cls, ids] of [...byClass.entries()].sort((a, b) => b[1].length - a[1].length)) {
    md.push(`## ${cls} — ${ids.length} case(s)`, "", `_${TAXONOMY_TEXT[cls]}_`, "");
    for (const id of ids.sort()) md.push(`- ${id} (${index[id].group}${index[id].pass ? ", passes overall" : ""}): ${[...new Set(index[id].classes.filter((item) => item.cls === cls).map((item) => item.why))].slice(0, 3).join(" · ")}`);
    md.push("");
  }
  fs.writeFileSync(path.join(out, "INDEX.md"), md.join("\n"));
  console.log(`trajectories: ${Object.keys(index).length} dev case(s) → ${out}${refused ? `; ${refused} held-out case(s) refused` : ""}`);
}

if (process.argv[1] && /trajectories\.ts$/u.test(process.argv[1])) main(process.argv.slice(2));
