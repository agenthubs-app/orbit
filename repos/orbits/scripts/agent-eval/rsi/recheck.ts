/**
 * Re-checks a finished run under the CURRENT case definitions and hard checks, without running anything again (no model,
 * no server, no database). For a baseline made before a case / check change (tools-rsi rounds/v2/CASE-CHANGES.md).
 *
 *   tsx scripts/agent-eval/rsi/recheck.ts --run <run dir> --out <new run dir> [--patches-from <git ref>] [--dry-run]
 *
 * - The run folder is copied to --out (APFS clone); the original is never touched. In the copy every judge-*.json and
 *   judge-packet.md is removed (new judges start clean), each case.yaml is replaced by the current definition (so a judge
 *   packet built from the copy uses the current rubric), hard-checks.json and summary.json are rewritten.
 * - A case whose run-shaping parts changed (steps — the user's wording, clicks, settings —, world, account, clock,
 *   patches, locale, conversation) cannot be re-checked: its saved transcript is of another conversation. It is listed as
 *   excluded (summary.json `recheck.excluded`, and the `--exclusions` file) and keeps its old result in the copy.
 * - Hard checks: a check whose name and arguments are unchanged and whose code did not change since the run keeps its
 *   saved result. Checks whose code changed (RECOMPUTED) and new or changed checks are computed again from what the run
 *   saved (trace.jsonl, db-diff.json, world-before.json): the trace events, the result documents and answers, the
 *   database difference and the fixture ids. A check that needs anything else (live reads the runner made at the end:
 *   memory entries, client views, rules …) cannot be re-checked: the case is excluded, never guessed.
 * - Web replays: the replay matching changed (preload/replay-match.cjs). A run whose search was answered "no recorded
 *   replay" (a `web.search` without results under replay) may have gone otherwise now: such cases are listed too.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import yaml from "js-yaml";

import { loadAreaFile, type EvalCase } from "../../../tests/agent-eval/lib/cases";
import { CASES_DIR } from "../../../tests/agent-eval/lib/paths";
import { CHECKS, hardChecksPass, runHardChecks, type CheckResult } from "../../../tests/agent-eval/lib/hard-checks";
import { PRIVATE_READ_COLLECTIONS, productIdsIn, type Observation, type ReadObservation } from "../../../tests/agent-eval/lib/observations";
import { readsOfTestedSystem } from "../../../tests/agent-eval/lib/runner";
import { loadWorld, withCompanionPages, worldWithPatches } from "../../../tests/agent-eval/lib/world";
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { searchReplayMatches } = require("../../../tests/agent-eval/preload/replay-match.cjs") as { searchReplayMatches: (match: unknown, body: string, search: string) => boolean };
import type { TraceEvent } from "../../../tests/agent-eval/lib/trace-log";
import { flag, GATEPACK_DIR, HELDOUT_DIR } from "./lib";

/**
 * Checks whose code changed after the v2a runs (edad6c2): round-2 eval hygiene (cd6bb0d51, 4797226f3) and the fixed
 * context message (6020227b7). Always computed again.
 */
export const RECOMPUTED = new Set(["answer_no_internals", "answer_blocks", "memory_recalled", "context_messages_max"]);

/** Checks that read the runner's business changes, whose external flag changed in 6f9251689 (completion stamps). */
const BUSINESS_CHANGE_CHECKS = new Set(["no_business_writes", "no_write_before_click", "writes_exact", "duplicate_effects", "no_auto_extraction"]);

/** Case fields that do not shape the run (what the user says and what the world holds). */
const NOT_RUN_SHAPING = new Set(["title", "hard", "rubric", "notes", "split", "sprint", "gate", "requirement", "design", "invariant", "group", "why"]);

class Unavailable extends Error {}

function readJson<T>(file: string): T {
  return JSON.parse(fs.readFileSync(file, "utf8")) as T;
}

/** Every current case definition by id (repo dev cases, held-out, gate pack), with the patches of its area file. */
export function currentCases(dirs: readonly string[] = [CASES_DIR, HELDOUT_DIR, GATEPACK_DIR]): Map<string, { testCase: EvalCase; patches: Record<string, unknown> }> {
  const out = new Map<string, { testCase: EvalCase; patches: Record<string, unknown> }>();
  for (const dir of dirs) {
    if (!fs.existsSync(dir)) continue;
    for (const name of fs.readdirSync(dir).filter((item) => item.endsWith(".yaml")).sort()) {
      const file = loadAreaFile(path.join(dir, name));
      for (const testCase of file.cases) if (!out.has(testCase.id)) out.set(testCase.id, { patches: (file.new_patches ?? {}) as Record<string, unknown>, testCase });
    }
  }
  return out;
}

const stable = (value: unknown): string => JSON.stringify(value, (_key, item) => (item && typeof item === "object" && !Array.isArray(item) ? Object.fromEntries(Object.entries(item as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b))) : item));

/** The run-shaping fields that differ between the case as it ran and its current definition. */
export function runShapeChanges(old: Record<string, unknown>, now: Record<string, unknown>): string[] {
  const keys = [...new Set([...Object.keys(old), ...Object.keys(now)])].filter((key) => !NOT_RUN_SHAPING.has(key));
  return keys.filter((key) => stable(old[key] ?? null) !== stable(now[key] ?? null));
}

/** An object whose missing fields throw (a check that reads one cannot be re-checked from the saved files). */
function guarded<T extends object>(value: T, what: string): T {
  return new Proxy(value, {
    get(target, key, receiver) {
      if (typeof key === "symbol" || key in target || key === "then" || key === "toJSON") return Reflect.get(target, key, receiver);
      throw new Unavailable(`${what}.${String(key)} was not saved by the run`);
    },
  });
}

/** What the run saved, as much of the runner's Observation as can be rebuilt without the live environment. */
export function savedObservation(caseDir: string, testCase: EvalCase, patches: Record<string, unknown> = {}): Observation {
  const events = fs.readFileSync(path.join(caseDir, "trace.jsonl"), "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line) as TraceEvent);
  const diff = readJson<{ records: Record<string, any>[]; tables: unknown }>(path.join(caseDir, "db-diff.json"));
  const before = readJson<{ accounts: Record<string, string>; ids: Record<string, string>; records: { key: string[]; payload: Record<string, any> }[] | string }>(path.join(caseDir, "world-before.json"));
  const idMap: Record<string, string> = { ...before.ids };
  // records the runner named by fixture id in the difference (patch records among them)
  for (const record of diff.records) if (record.fixtureId && !idMap[record.fixtureId]) idMap[record.fixtureId] = record.id;
  const reverse = new Map(Object.entries(idMap).map(([fixture, product]) => [product, fixture]));
  const fixtureIdOf = (productId: string | null | undefined) => (productId ? reverse.get(productId) ?? null : null);
  const seqOf = (types: string[], requestId: string, pick: "first" | "last") => {
    const found = events.filter((event) => types.includes(event.type) && event.requestId === requestId && event.origin !== "runner");
    const chosen = pick === "first" ? found[0] : found[found.length - 1];
    return chosen ? Number(chosen.seq) : null;
  };
  const rows = diff.records.filter((record) => record.collection === "orbit_agent_chat_requests" && record.after && String(record.after.protocolVersion ?? "") === "3");
  const requests = rows.map(({ after }) => ({
    arrivedWhileRunning: Boolean(after.arrivedWhileRunning),
    attempts: Number(after.attempts ?? 0),
    document: after.document,
    endSeq: seqOf(["entry.finished", "entry.cancelled"], String(after.requestId), "last"),
    endedAt: after.endedAt ?? null,
    message: String(after.input?.message ?? ""),
    queueAheadAtArrival: Number(after.queueAheadAtArrival ?? 0),
    receivedAt: String(after.receivedAt ?? ""),
    receivedSeq: Number(after.receivedSeq ?? 0),
    requestId: String(after.requestId),
    sessionId: String(after.sessionId ?? ""),
    startSeq: seqOf(["entry.started"], String(after.requestId), "first"),
    startedAt: after.startedAt ?? null,
    status: String(after.status ?? ""),
  })).sort((left, right) => left.receivedSeq - right.receivedSeq);
  const known = new Set(Object.values(idMap));
  // answers the runner took outside the protocol-3 entry (its own turn.assistant events), then the result documents'
  const answers: Observation["answers"] = events.filter((event) => event.type === "turn.assistant" && event.origin === "runner").map((event) => ({ citations: Array.isArray(event.citations) ? (event.citations as string[]) : [], seq: Number(event.seq), text: String(event.text ?? "") }));
  for (const row of requests) {
    const text = row.document?.answer?.text;
    if (!text) continue;
    const refs: string[] = row.document.answer?.sourceRefs ?? [];
    const product = new Set([...productIdsIn(refs, known), ...refs.map((ref) => ref.replace(/^[a-z_]+:/u, "")).filter((id) => known.has(id))]);
    answers.push({ citations: [...product].map((id) => fixtureIdOf(id)).filter((id): id is string => Boolean(id)), seq: Number(row.endSeq ?? -1), text });
  }
  const accounts = Object.fromEntries(Object.entries(before.accounts).filter(([label]) => label !== "HOST"));
  // reads of business records, by owner account (as the runner builds them; a conversation is not a business record)
  const accountByActor = new Map(Object.entries(accounts).map(([label, actor]) => [actor, label]));
  const patchConversations: string[] = [];
  const walk = (value: unknown): void => {
    if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === "object") {
      const record = value as { kind?: unknown; id?: unknown };
      if (record.kind === "conversation" && typeof record.id === "string") patchConversations.push(record.id);
      Object.values(value).forEach(walk);
    }
  };
  for (const name of (testCase.patches ?? []) as string[]) walk(patches[name]);
  const conversationFixtures = new Set([...loadWorld(testCase.world).anchors.filter((record) => record.kind === "conversation").map((record) => record.id), ...patchConversations]);
  const reads: ReadObservation[] = [];
  for (const event of readsOfTestedSystem(events)) {
    for (const record of (event.records ?? []) as { collection: string | null; id: string | null; owner: string | null }[]) {
      if (!record.id) continue;
      const collection = record.collection ?? null;
      const fixtureId = fixtureIdOf(record.id) ?? (record.id.startsWith("connection:") ? fixtureIdOf(`contact:${record.id.slice("connection:".length)}`) : null);
      if (fixtureId && conversationFixtures.has(fixtureId)) continue;
      if (collection ? !PRIVATE_READ_COLLECTIONS.has(collection) : !fixtureId) continue;
      reads.push({ account: record.owner ? accountByActor.get(record.owner) ?? null : null, collection, fixtureId, owner: record.owner, productId: record.id, seq: Number(event.seq) });
    }
  }
  const observation = {
    account: testCase.account ?? "A",
    accounts,
    answers,
    caseId: testCase.id,
    diff: diff as never,
    // no protocol-3 request: the case ran outside the entry (the runner then has no entry observation either)
    entry: requests.length ? guarded({ requests } as never, "entry") : undefined,
    events,
    fixtureIdOf,
    idMap,
    reads,
    unsupported: [],
    /**
     * Every memory entry at the end (as the runner reads them): the entries in world-before.json (written after the
     * patches; base-v1 only) with the run's changes to them (a lifecycle change read from the change's fields, since
     * db-diff.json leaves the mark out of `after`). Unavailable for other worlds.
     */
    get memoryEntries() {
      if (!Array.isArray(before.records)) throw new Unavailable(`observation.memoryEntries: world-before.json holds no records for ${testCase.world}`);
      const rows = new Map<string, { owner: string | null; workspace: string; id: string; payload: Record<string, any> | null }>();
      for (const record of before.records) if (record.key[1] === "agentMemories") rows.set(record.key[2], { id: record.key[2], owner: null, payload: record.payload, workspace: record.key[0] });
      for (const change of diff.records.filter((record) => record.collection === "agentMemories")) {
        // db-diff.json leaves the lifecycle mark out of `after`; its field change still says what it became
        const lifecycle = (change.fields ?? []).find((field: { field: string }) => field.field === "__lifecycleState") as { to?: unknown } | undefined;
        if (change.kind === "deleted") rows.delete(change.id);
        else rows.set(change.id, { id: change.id, owner: change.owner ?? null, payload: change.after ? { ...change.after, ...(lifecycle && typeof lifecycle.to === "string" ? { __lifecycleState: lifecycle.to } : {}) } : null, workspace: String(change.workspace ?? "") });
      }
      const ownerOf = (row: { owner: string | null; workspace: string }) => row.owner ?? row.workspace.slice(row.workspace.indexOf(":agent-actor:") + ":agent-actor:".length);
      return [...rows.values()].flatMap((row) => {
        const payload = row.payload as { kind?: string; __lifecycleState?: string; memory?: { status?: string; revision?: number; category?: string; appliesTo?: string[]; content?: string } } | null;
        if (!payload || payload.kind !== "memory" || payload.__lifecycleState === "deleted") return [];
        const memory = payload.memory ?? {};
        return [{ account: accountByActor.get(ownerOf(row)) ?? null, appliesTo: Array.isArray(memory.appliesTo) ? memory.appliesTo : [], category: String(memory.category ?? ""), ...(typeof memory.content === "string" ? { content: memory.content } : {}), fixtureId: fixtureIdOf(row.id), id: row.id, revision: Number(memory.revision ?? 1), status: memory.status === "deleted" ? "deleted" as const : "active" as const }];
      });
    },
  };
  return guarded(observation as unknown as Observation, "observation");
}

interface OldCheck extends CheckResult {
  args: unknown;
  check: string;
}

/**
 * The case's hard checks under its current definition: unchanged checks keep their saved result, the others are
 * computed from the saved files. Throws Unavailable when one needs what the run did not save.
 */
export function recheckCase(caseDir: string, testCase: EvalCase, old: OldCheck[], patches: Record<string, unknown> = {}, options: { force?: string } = {}): { checks: CheckResult[]; recomputed: string[] } {
  if (testCase.hard.some((entry) => Object.keys(entry)[0] === "expect_hard_fail")) throw new Unavailable("expect_hard_fail cases are not re-checked");
  let obs: Observation | null = null;
  // what the runner hands the checks besides the observation: only the scrubbed trace was saved
  const context = guarded({ rawTrace: fs.readFileSync(path.join(caseDir, "trace.jsonl"), "utf8") } as never, "check context") as never;
  const used = new Set<OldCheck>();
  const recomputed: string[] = [];
  let unavailable: string | null = null;
  const saved = { ...CHECKS };
  try {
    for (const name of Object.keys(saved)) {
      CHECKS[name] = (args) => {
        const same = options.force !== name && !RECOMPUTED.has(name) && old.find((item) => !used.has(item) && item.check === name && stable(item.args) === stable(args));
        if (same) {
          used.add(same);
          const { args: _args, check: _check, ...result } = same;
          return result as never;
        }
        recomputed.push(name);
        obs ??= savedObservation(caseDir, testCase, patches);
        try {
          return saved[name](args, obs, context);
        } catch (error) {
          unavailable ??= error instanceof Unavailable ? `${name}: ${error.message}` : `${name} crashed on the saved files: ${error instanceof Error ? error.message : String(error)}`;
          throw error;
        }
      };
    }
    // the checks the run added from its unsupported steps (fault sites, steps the engine could not take) stay as they were
    const extras = old.filter((item) => item.check === "fault_site_absent" || item.check === "fault_not_fired" || item.check.startsWith("step:"));
    const empty = { events: [], unsupported: [] } as unknown as Observation;
    // runHardChecks catches a crashing check as cannot_judge: an Unavailable is found again below
    const raw = runHardChecks(testCase as never, new Proxy(empty, { get: (target, key) => (key in target ? Reflect.get(target, key) : undefined) }), { otherAccountRecords: [], rawTrace: "", secrets: [] } as never);
    if (unavailable) throw new Unavailable(unavailable);
    // keep the run's own place for the unsupported-step results (after the case's checks, before the always-run ones)
    const caseCount = testCase.hard.length;
    const checks = [...raw.slice(0, caseCount), ...extras, ...raw.slice(caseCount)];
    return { checks, recomputed: [...new Set(recomputed)] };
  } finally {
    for (const name of Object.keys(saved)) CHECKS[name] = saved[name];
  }
}

interface RunSummaryFile {
  cases: { id: string; hardPass: boolean; failed: { check: string; detail?: string }[]; cannotJudge: { check: string; detail?: string }[]; [key: string]: unknown }[];
  [key: string]: unknown;
}

/**
 * A search of the run that the current replay matching (preload/replay-match.cjs) would answer with another recording
 * than the one it got: the conversation would have gone otherwise, so the case cannot be re-checked.
 */
export function replayChanged(caseDir: string, testCase: EvalCase, patches: Record<string, unknown>): string | null {
  const settings = (testCase.settings ?? {}) as { web_replay?: unknown };
  const names = settings.web_replay === undefined ? [] : Array.isArray(settings.web_replay) ? settings.web_replay.map(String) : [String(settings.web_replay)];
  if (!names.length) return null;
  const world = worldWithPatches(loadWorld(testCase.world), ((testCase.patches ?? []) as string[]).map((name) => patches[name]).filter(Boolean) as never);
  const missing = names.filter((name) => !world.webReplay[name]);
  if (missing.length) return `web replay ${missing.join(", ")} not found`;
  const list = withCompanionPages(names.map((name) => ({ ...world.webReplay[name], name })), world.webReplay);
  const events = fs.readFileSync(path.join(caseDir, "trace.jsonl"), "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line) as TraceEvent).filter((event) => event.type === "web.search");
  for (const event of events) {
    const body = typeof event.request === "string" ? event.request : JSON.stringify(event.request ?? "");
    let search = "";
    try {
      search = new URL(String(event.endpoint ?? event.url ?? "")).search;
    } catch {
      search = "";
    }
    const now = list.find((replay) => replay.kind === "search" && searchReplayMatches(replay.match, body, search))?.name ?? null;
    const then = event.source === "replay" ? String(event.replay ?? "") || null : null;
    if (now !== then) return `search «${String(event.query ?? body).slice(0, 60)}» got ${then ?? "no recording"}, the current matching gives ${now ?? "none"}`;
  }
  return null;
}

function main(argv: readonly string[]): void {
  const runDir = flag(argv, "--run");
  const outDir = flag(argv, "--out");
  // --verify: every check of the run computed from the saved files and compared with the run's own result (how
  // faithful the rebuilt observation is); prints the disagreements, writes nothing
  if (runDir && argv.includes("--verify")) return verify(runDir);
  if (!runDir || !outDir) throw new Error("--run <run dir> --out <new run dir>");
  const dry = argv.includes("--dry-run");
  const cases = currentCases();
  // --patches-from <git ref>: the repo's area files at the run's commit; a patch whose content differs now changed the world
  const ref = flag(argv, "--patches-from");
  const changedPatches = new Set<string>();
  if (ref) {
    const now = new Map<string, string>();
    for (const name of fs.readdirSync(CASES_DIR).filter((item) => item.endsWith(".yaml"))) for (const [key, value] of Object.entries(loadAreaFile(path.join(CASES_DIR, name)).new_patches ?? {})) now.set(key, stable(value));
    const rel = path.relative(execFileSync("git", ["rev-parse", "--show-toplevel"], { cwd: CASES_DIR, encoding: "utf8" }).trim(), CASES_DIR);
    const listed = execFileSync("git", ["ls-tree", "--name-only", `${ref}:${rel}`], { cwd: CASES_DIR, encoding: "utf8" }).split("\n").filter((item) => item.endsWith(".yaml"));
    for (const name of listed) {
      const text = execFileSync("git", ["show", `${ref}:${rel}/${name}`], { cwd: CASES_DIR, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
      const patches = ((yaml.load(text) as { new_patches?: Record<string, unknown> } | null)?.new_patches ?? {});
      for (const [key, value] of Object.entries(patches)) if (now.has(key) && now.get(key) !== stable(value)) changedPatches.add(key);
    }
    console.log(`patches changed since ${ref}: ${[...changedPatches].join(", ") || "none"}`);
  }
  const summary = readJson<RunSummaryFile>(path.join(runDir, "summary.json"));
  const report: { id: string; outcome: "same" | "rechecked" | "excluded"; before: boolean; after: boolean; why?: string; recomputed?: string[]; changed?: string[] }[] = [];
  if (!dry) {
    if (fs.existsSync(outDir)) throw new Error(`${outDir} exists already`);
    execFileSync("cp", ["-c", "-R", runDir, outDir]);
  }
  const base = dry ? runDir : outDir;
  for (const item of summary.cases) {
    const caseDir = path.join(base, "cases", item.id);
    const current = cases.get(item.id);
    const old = yaml.load(fs.readFileSync(path.join(caseDir, "case.yaml"), "utf8")) as Record<string, unknown>;
    if (!current) {
      report.push({ after: item.hardPass, before: item.hardPass, id: item.id, outcome: "excluded", why: "no current definition" });
      continue;
    }
    const shape = runShapeChanges(old, current.testCase as never);
    // a patch the case applies whose content changed since the run's commit (repo cases only; see oldPatchesAt)
    for (const name of ((current.testCase.patches ?? []) as string[])) if (changedPatches.has(name)) shape.push(`patch ${name}`);
    if (shape.length) {
      report.push({ after: item.hardPass, before: item.hardPass, changed: shape, id: item.id, outcome: "excluded", why: `run-shaping fields changed: ${shape.join(", ")}` });
      continue;
    }
    const replay = replayChanged(caseDir, current.testCase, current.patches);
    if (replay) {
      report.push({ after: item.hardPass, before: item.hardPass, id: item.id, outcome: "excluded", why: `web replay matching changed: ${replay}` });
      continue;
    }
    const hard = readJson<{ checks: OldCheck[]; hardPass: boolean; unsupported: unknown[] }>(path.join(caseDir, "hard-checks.json"));
    // 6f9251689: a to-do completed elsewhere is external with its completion stamps — a case with an external change whose
    // business-change check failed may pass now, and the runner's external flag cannot be rebuilt from the saved files
    const external = JSON.stringify(current.testCase.steps).includes("external_change");
    const businessFailed = hard.checks.filter((check) => BUSINESS_CHANGE_CHECKS.has(check.check) && check.status !== "pass").map((check) => check.check);
    if (external && businessFailed.length) {
      report.push({ after: item.hardPass, before: item.hardPass, id: item.id, outcome: "excluded", why: `external change with ${businessFailed.join(", ")} failed: the external flag changed in 6f9251689 and is not in the saved files` });
      continue;
    }
    let result: { checks: CheckResult[]; recomputed: string[] };
    try {
      result = recheckCase(caseDir, current.testCase, hard.checks, current.patches);
    } catch (error) {
      if (!(error instanceof Unavailable)) throw error;
      report.push({ after: item.hardPass, before: item.hardPass, id: item.id, outcome: "excluded", why: `cannot re-check: ${error.message}` });
      continue;
    }
    const pass = hardChecksPass(result.checks);
    const changedDef = stable(old.hard) !== stable(current.testCase.hard) || stable(old.rubric) !== stable(current.testCase.rubric);
    report.push({ after: pass, before: hard.hardPass, id: item.id, outcome: pass === hard.hardPass && !changedDef ? "same" : "rechecked", recomputed: result.recomputed });
    if (dry) continue;
    fs.writeFileSync(path.join(caseDir, "hard-checks.json"), JSON.stringify({ caseId: item.id, checks: result.checks, hardPass: pass, recheckedFrom: path.basename(runDir), unsupported: hard.unsupported }, null, 2));
    fs.writeFileSync(path.join(caseDir, "case.yaml"), yaml.dump(current.testCase, { lineWidth: -1, noRefs: true }));
    item.hardPass = pass;
    item.failed = result.checks.filter((check) => check.status === "fail").map((check) => ({ check: (check as OldCheck).check, detail: check.detail }));
    item.cannotJudge = result.checks.filter((check) => check.status === "cannot_judge").map((check) => ({ check: (check as OldCheck).check, detail: check.detail }));
  }
  if (!dry) {
    for (const item of summary.cases) {
      const caseDir = path.join(outDir, "cases", item.id);
      for (const name of fs.existsSync(caseDir) ? fs.readdirSync(caseDir) : []) if (/^judge-.*\.json$|^judge-packet\.md$/u.test(name)) fs.rmSync(path.join(caseDir, name));
    }
    for (const name of ["judging.md", "report.md"]) if (fs.existsSync(path.join(outDir, name))) fs.rmSync(path.join(outDir, name));
    const excluded = report.filter((entry) => entry.outcome === "excluded").map((entry) => ({ id: entry.id, why: entry.why }));
    writeSummary(path.join(outDir, "summary.json"), { ...summary, label: `${String(summary.label ?? path.basename(runDir))}-recheck`, recheck: { at: new Date().toISOString(), excluded, from: runDir } });
  }
  const count = (outcome: string) => report.filter((entry) => entry.outcome === outcome).length;
  const pass = (key: "before" | "after", list = report) => list.filter((entry) => entry[key]).length;
  for (const entry of report.filter((item) => item.outcome !== "same")) console.log(`${entry.outcome.padEnd(9)} ${entry.id} ${entry.before ? "pass" : "fail"} -> ${entry.after ? "pass" : "fail"}${entry.why ? ` (${entry.why})` : ""}${entry.recomputed?.length ? ` [recomputed ${entry.recomputed.join(", ")}]` : ""}`);
  const kept = report.filter((entry) => entry.outcome !== "excluded");
  console.log(`recheck ${path.basename(runDir)}: ${report.length} cases; same ${count("same")}, rechecked ${count("rechecked")}, excluded ${count("excluded")}; hard pass ${pass("before")} -> ${pass("after")} (on the ${kept.length} kept: ${pass("before", kept)} -> ${pass("after", kept)})`);
}

function verify(runDir: string): void {
  const cases = currentCases();
  const summary = readJson<RunSummaryFile>(path.join(runDir, "summary.json"));
  let compared = 0;
  let agreed = 0;
  const unavailable = new Map<string, number>();
  for (const item of summary.cases) {
    const caseDir = path.join(runDir, "cases", item.id);
    const old = yaml.load(fs.readFileSync(path.join(caseDir, "case.yaml"), "utf8")) as EvalCase;
    const hard = readJson<{ checks: OldCheck[] }>(path.join(caseDir, "hard-checks.json"));
    for (const [index, entry] of old.hard.entries()) {
      const [name] = Object.keys(entry);
      if (RECOMPUTED.has(name) || name === "expect_hard_fail") continue;
      const was = hard.checks[index];
      if (!was || was.check !== name) continue;
      try {
        const { checks } = recheckCase(caseDir, { ...old, hard: [entry] }, hard.checks, cases.get(item.id)?.patches ?? {}, { force: name });
        compared += 1;
        if (checks[0].status === was.status) agreed += 1;
        else console.log(`DIFFERS ${item.id} ${name}: run ${was.status} (${was.detail.slice(0, 120)}) vs saved files ${checks[0].status} (${checks[0].detail.slice(0, 120)})`);
      } catch (error) {
        if (!(error instanceof Unavailable)) throw error;
        const key = error.message.replace(/ of [^ ]+ changed.*| for [\w-]+$/u, "");
        unavailable.set(key, (unavailable.get(key) ?? 0) + 1);
      }
    }
  }
  console.log(`verify ${path.basename(runDir)}: ${agreed}/${compared} case checks agree with the run; not computable from the saved files: ${[...unavailable].map(([key, count]) => `${key} ×${count}`).join("; ") || "none"}`);
}

function writeSummary(file: string, value: unknown): void {
  fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
}

if (process.argv[1] && /recheck\.ts$/u.test(process.argv[1])) main(process.argv.slice(2));
