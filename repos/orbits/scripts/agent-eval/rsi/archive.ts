/**
 * The archive of evaluated versions and the parent sampler (PLAN.md; RESEARCH.md R1).
 *
 * RSI_HOME/archive/<version>/
 *   meta.json        version, parent, branch, commit, base (agent-tools), engine, round, optimiser, note, children
 *   diff.patch       git diff <base>..<commit> of the agent (repos/orbits/features, shared) — what the version changed
 *   scores/          dev score files (score.json of run-set.ts) and held-out AGGREGATES only (heldout-summary.json)
 *   predictions.md   the optimiser's falsifiable prediction, and after the round its hit / miss
 *
 *   tsx scripts/agent-eval/rsi/archive.ts register --version t00 --commit <sha> [--parent none] [--base agent-tools]
 *        [--branch <b>] [--round r0] [--optimiser <who>] [--note <text>] [--predictions <file>]
 *   tsx scripts/agent-eval/rsi/archive.ts front                  the per-group Pareto front over dev scores
 *   tsx scripts/agent-eval/rsi/archive.ts sample --n 3 [--seed s] parents for the next round: weight = groups led
 *                                                                (ties share) / (1 + children); without replacement
 *   tsx scripts/agent-eval/rsi/archive.ts status                 every version with its dev group vector
 *   tsx scripts/agent-eval/rsi/archive.ts mark --version <v> --status gate-failed [--note <text>]
 *                                                                kept as merge material; off the front and the sampler
 *
 * A version's dev vector is the per-group score of its latest dev score file (scores/dev-*.json, newest by time).
 */
import fs from "node:fs";
import path from "node:path";

import { mulberry32 } from "../../../tests/agent-eval/lib/bulk-generator";
import { ARCHIVE_DIR, flag, git, GROUPS, readJson, writeJson } from "./lib";
import type { SetScore } from "./run-set";

export interface VersionMeta {
  version: string;
  parent: string | null;
  base: string;
  branch: string | null;
  commit: string;
  round: string;
  optimiser: string | null;
  note: string;
  registeredAt: string;
  /** "gate-failed": kept as merge material (diff, scores), never on the front and never sampled as a parent. */
  status?: "gate-failed";
  statusNote?: string;
}

/** Versions that may be on the front / be sampled as parents. */
export const onFront = (meta: VersionMeta) => meta.status !== "gate-failed";

export function versions(): VersionMeta[] {
  if (!fs.existsSync(ARCHIVE_DIR)) return [];
  return fs.readdirSync(ARCHIVE_DIR).filter((name) => fs.existsSync(path.join(ARCHIVE_DIR, name, "meta.json"))).map((name) => readJson<VersionMeta>(path.join(ARCHIVE_DIR, name, "meta.json")));
}

export function devVector(version: string): Record<string, number> | null {
  const dir = path.join(ARCHIVE_DIR, version, "scores");
  if (!fs.existsSync(dir)) return null;
  const files = fs.readdirSync(dir).filter((name) => name.startsWith("dev-") && name.endsWith(".json")).map((name) => path.join(dir, name)).sort((a, b) => fs.statSync(a).mtimeMs - fs.statSync(b).mtimeMs);
  if (!files.length) return null;
  const score = readJson<SetScore>(files[files.length - 1]);
  return Object.fromEntries(GROUPS.map((group) => [group, score.groups[group]?.n ? score.groups[group].score : NaN]));
}

/** a dominates b: ≥ on every group both have, > on at least one. */
export function dominates(a: Record<string, number>, b: Record<string, number>): boolean {
  let better = false;
  for (const group of GROUPS) {
    const x = a[group];
    const y = b[group];
    if (Number.isNaN(x) || Number.isNaN(y)) continue;
    if (x < y) return false;
    if (x > y) better = true;
  }
  return better;
}

export function front(vectors: Record<string, Record<string, number>>): string[] {
  const names = Object.keys(vectors);
  return names.filter((name) => !names.some((other) => other !== name && dominates(vectors[other], vectors[name])));
}

/** Groups led: for each group, the front members with the best score share one point. */
export function groupsLed(vectors: Record<string, Record<string, number>>, members: readonly string[]): Record<string, number> {
  const led = Object.fromEntries(members.map((name) => [name, 0]));
  for (const group of GROUPS) {
    const scored = members.filter((name) => !Number.isNaN(vectors[name][group]));
    if (!scored.length) continue;
    const best = Math.max(...scored.map((name) => vectors[name][group]));
    const leaders = scored.filter((name) => vectors[name][group] === best);
    for (const name of leaders) led[name] += 1 / leaders.length;
  }
  return led;
}

export function sampleParents(input: { vectors: Record<string, Record<string, number>>; children: Record<string, number>; n: number; seed: number }): { picks: string[]; weights: Record<string, number> } {
  const members = front(input.vectors);
  const led = groupsLed(input.vectors, members);
  const weights = Object.fromEntries(members.map((name) => [name, (led[name] + 0.1) / (1 + (input.children[name] ?? 0))]));
  const rng = mulberry32(input.seed);
  const picks: string[] = [];
  const pool = [...members];
  // Without replacement while the front is big enough; a small front gives the same parent to several optimisers.
  for (let index = 0; index < input.n; index += 1) {
    const from = pool.length ? pool : members;
    const total = from.reduce((sum, name) => sum + weights[name], 0);
    let at = rng() * total;
    const pick = from.find((name) => (at -= weights[name]) <= 0) ?? from[from.length - 1];
    picks.push(pick);
    if (pool.includes(pick)) pool.splice(pool.indexOf(pick), 1);
  }
  return { picks, weights };
}

function vectorsNow(): { vectors: Record<string, Record<string, number>>; children: Record<string, number> } {
  const all = versions();
  const vectors: Record<string, Record<string, number>> = {};
  for (const meta of all.filter(onFront)) {
    const vector = devVector(meta.version);
    if (vector) vectors[meta.version] = vector;
  }
  const children: Record<string, number> = {};
  for (const meta of all) if (meta.parent) children[meta.parent] = (children[meta.parent] ?? 0) + 1;
  return { children, vectors };
}

function main(argv: readonly string[]): void {
  const [command] = argv;
  if (command === "register") {
    const version = flag(argv, "--version");
    const commit = flag(argv, "--commit");
    if (!version || !commit) throw new Error("register needs --version and --commit");
    const base = flag(argv, "--base") ?? "agent-tools";
    const dir = path.join(ARCHIVE_DIR, version);
    if (fs.existsSync(path.join(dir, "meta.json")) && !argv.includes("--force")) throw new Error(`${version} is already in the archive`);
    fs.mkdirSync(path.join(dir, "scores"), { recursive: true });
    const meta: VersionMeta = { base, branch: flag(argv, "--branch"), commit: git(["rev-parse", commit]).trim(), note: flag(argv, "--note") ?? "", optimiser: flag(argv, "--optimiser"), parent: flag(argv, "--parent") === "none" ? null : flag(argv, "--parent"), registeredAt: new Date().toISOString(), round: flag(argv, "--round") ?? "r0", version };
    writeJson(path.join(dir, "meta.json"), meta);
    fs.writeFileSync(path.join(dir, "diff.patch"), git(["diff", `${base}..${meta.commit}`, "--", "repos/orbits/features", "repos/orbits/shared"]));
    const predictions = flag(argv, "--predictions");
    fs.writeFileSync(path.join(dir, "predictions.md"), predictions ? fs.readFileSync(predictions, "utf8") : `# ${version}: predictions\n\n(none — ${meta.parent ? "no prediction was filed" : "the starting version"})\n`);
    console.log(`archive: registered ${version} (${meta.commit.slice(0, 10)}, parent ${meta.parent ?? "none"}); diff ${fs.statSync(path.join(dir, "diff.patch")).size} bytes`);
    return;
  }
  if (command === "mark") {
    const version = flag(argv, "--version");
    const status = flag(argv, "--status");
    if (!version || status !== "gate-failed") throw new Error("usage: archive.ts mark --version <v> --status gate-failed [--note <text>]");
    const file = path.join(ARCHIVE_DIR, version, "meta.json");
    const meta = readJson<VersionMeta>(file);
    writeJson(file, { ...meta, status, statusNote: flag(argv, "--note") ?? "" });
    console.log(`archive: ${version} marked ${status} (kept as merge material; off the front)`);
    return;
  }
  const { children, vectors } = vectorsNow();
  if (command === "front" || command === "status") {
    const members = new Set(front(vectors));
    const led = groupsLed(vectors, [...members]);
    for (const meta of versions()) {
      const vector = vectors[meta.version];
      if (!onFront(meta)) {
        console.log(`  ${meta.version.padEnd(10)} parent ${String(meta.parent ?? "-").padEnd(8)} [${meta.status}] ${meta.statusNote ?? ""}`);
        continue;
      }
      console.log(`${members.has(meta.version) ? "*" : " "} ${meta.version.padEnd(10)} parent ${String(meta.parent ?? "-").padEnd(8)} children ${children[meta.version] ?? 0}${members.has(meta.version) ? ` led ${led[meta.version].toFixed(2)}` : ""}  ${vector ? GROUPS.map((group) => `${group.split("-")[0]} ${Number.isNaN(vector[group]) ? "-" : vector[group]}`).join(" · ") : "(no dev score)"}`);
    }
    return;
  }
  if (command === "sample") {
    const n = Number(flag(argv, "--n") ?? 3);
    const seed = Number(flag(argv, "--seed") ?? Date.now() % 1_000_000);
    if (!Object.keys(vectors).length) throw new Error("no version has a dev score yet");
    const result = sampleParents({ children, n, seed, vectors });
    console.log(JSON.stringify({ seed, ...result }, null, 2));
    return;
  }
  throw new Error("usage: archive.ts register | front | sample | status");
}

if (process.argv[1] && /archive\.ts$/u.test(process.argv[1])) main(process.argv.slice(2));
