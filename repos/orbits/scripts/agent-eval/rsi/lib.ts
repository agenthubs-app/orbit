/**
 * Tool-use RSI, phase 1 — shared paths and helpers (tools-rsi/HOW-TO-RUN.md).
 *
 * Everything an optimiser must not see lives OUTSIDE the repository, in RSI_HOME (default
 * /Volumes/ORICO/Dev/orbit-sprint-evidence/agent-design/tools-rsi): the case pool, the held-out side of the split, the
 * archive, the held-out query counter and the cost meter. The repository holds only the dev subset of the cases and
 * this tooling (frozen: the guard refuses a candidate that touches it).
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

import { loadAreaFile, type AreaFile, type EvalCase } from "../../../tests/agent-eval/lib/cases";
import { GROUPS } from "../../../tests/agent-eval/lib/vocabulary";
import { CASES_DIR, ORBITS_ROOT } from "../../../tests/agent-eval/lib/paths";
import { readYamlFile, sha256, stableStringify } from "../../../tests/agent-eval/lib/yaml";

export const RSI_HOME = process.env.ORBIT_RSI_HOME?.trim() || "/Volumes/ORICO/Dev/orbit-sprint-evidence/agent-design/tools-rsi";
export const PHASE = process.env.ORBIT_RSI_PHASE?.trim() || "p1";
export const REPO_ROOT = path.resolve(ORBITS_ROOT, "..", "..");
export const POOL_DIR = path.join(RSI_HOME, "pool");
export const POOL_INDEX = path.join(POOL_DIR, "INDEX.json");
export const HELDOUT_DIR = path.join(RSI_HOME, "heldout", PHASE);
/** Coordinator 2026-12-02: invariant pool cases outside the dev subset run as an extra pass/fail gate pack (k = 1). */
export const GATEPACK_DIR = path.join(RSI_HOME, "gatepack", PHASE);
export const SUBSET_FILE = path.join(RSI_HOME, `SUBSET-${PHASE}.json`);
export const SPLIT_MANIFEST = path.join(RSI_HOME, `split-${PHASE}.json`);
export const ARCHIVE_DIR = path.join(RSI_HOME, "archive");
export const COUNTER_FILE = path.join(RSI_HOME, "heldout-queries.json");
export const COST_FILE = path.join(RSI_HOME, "costs.jsonl");
export const LESSONS_FILE = path.join(RSI_HOME, "LESSONS.md");
export const RUNS_INDEX = path.join(RSI_HOME, "runs.jsonl");

/** PLAN.md (owner change 2026-12-02): these groups are scored pass^3 over k = 3 runs; every other group runs once. */
export const PASS3_GROUPS = new Set(["writes-cards", "privacy-safety", "list-filter-count"]);
export const K = 3;
/** DeepSeek budget per round (owner change 2026-12-02: about 20 CNY) and for the phase's baseline runs (brief step 5). */
/** Per-round DeepSeek budget: 20 CNY until r01, 23 CNY from r02 (PLAN.md Amendment 3: the structure optimiser's larger self-test budget). */
export const ROUND_BUDGET_CNY = Number(process.env.ORBIT_RSI_ROUND_BUDGET ?? 23);
/** Per-round Anthropic budget in USD (Haiku is the default model from 2026-12-02): about 3 USD to start. */
export const ROUND_BUDGET_USD = Number(process.env.ORBIT_RSI_ROUND_BUDGET_USD ?? 3);
export const BASELINE_BUDGET_CNY = 40;

export type Group = (typeof GROUPS)[number];
export { GROUPS };

export interface PoolEntry {
  id: string;
  group: Group;
  file: string;
  source: string;
  area: string;
  world: string;
  locale: string;
  invariant: boolean;
  steps: number;
  sha256: string;
}

export function readJson<T>(file: string, fallback?: T): T {
  if (!fs.existsSync(file)) {
    if (fallback !== undefined) return fallback;
    throw new Error(`missing ${file}`);
  }
  return JSON.parse(fs.readFileSync(file, "utf8")) as T;
}

export function writeJson(file: string, value: unknown): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
}

export function caseSha(testCase: EvalCase): string {
  return sha256(stableStringify(testCase));
}

/** Every area file of a folder (not recursive). */
export function areaFilesIn(dir: string): AreaFile[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((name) => name.endsWith(".yaml")).sort().map((name) => loadAreaFile(path.join(dir, name)));
}

/** The pool's area files (pool/<source>/<AREA>.yaml). */
export function poolAreaFiles(): AreaFile[] {
  if (!fs.existsSync(POOL_DIR)) return [];
  return fs.readdirSync(POOL_DIR, { withFileTypes: true }).filter((entry) => entry.isDirectory()).flatMap((entry) => areaFilesIn(path.join(POOL_DIR, entry.name)));
}

export function readPoolIndex(): Record<string, PoolEntry> {
  return readJson<Record<string, PoolEntry>>(POOL_INDEX, {});
}

export function repoDevFiles(): AreaFile[] {
  return areaFilesIn(CASES_DIR);
}

export function git(args: string[], cwd = REPO_ROOT): string {
  const result = spawnSync("git", args, { cwd, encoding: "utf8", maxBuffer: 1 << 28 });
  if (result.status !== 0) throw new Error(`git ${args.join(" ")}: ${result.stderr}`);
  return result.stdout;
}

export function flag(argv: readonly string[], name: string): string | null {
  const index = argv.indexOf(name);
  return index >= 0 ? argv[index + 1] ?? null : null;
}

export function flags(argv: readonly string[], name: string): string[] {
  return argv.flatMap((arg, index) => (arg === name && argv[index + 1] ? [argv[index + 1]] : []));
}

/** The split manifest: which pool case is on which side (written by subset.ts). */
export interface SplitManifest {
  phase: string;
  subsetFile: string;
  subsetSha256: string;
  writtenAt: string;
  dev: string[];
  heldout: string[];
  quickDev: string[];
  groups: Record<string, { dev: number; heldout: number; pool: number }>;
  invariantsNotChosen: string[];
  /** Held-out cases whose wording is visible in a sandbox, kept with --allow-exposed. */
  exposedAllowed?: string[];
  /** Invariant pool cases outside dev: the gate pack (GATEPACK_DIR), run k = 1 for every candidate. */
  gatePack?: string[];
}

export function readSplit(): SplitManifest {
  return readJson<SplitManifest>(SPLIT_MANIFEST);
}

export function groupOfCase(testCase: EvalCase): Group | null {
  return typeof testCase.group === "string" && (GROUPS as readonly string[]).includes(testCase.group) ? (testCase.group as Group) : null;
}

export function loadYaml<T>(file: string): T {
  return readYamlFile<T>(file);
}

const CJK_CHARS = /[぀-ヿ㐀-鿿]/u;
const SCAN_SKIP_DIRS = new Set(["node_modules", ".next", ".git", ".rsi-eval-home", ".turbo", "dist", "build", "coverage", "ios", "android", "Pods", "sealed"]);
const SCAN_TEXT = /\.(ts|tsx|js|mjs|cjs|json|md|yaml|yml|txt|sh|sql|css|html)$/u;

/** A user sentence long enough to be recognisable: 8+ CJK characters, or 24+ Latin, without spaces. */
export function recognisable(said: string): string | null {
  const flat = said.replace(/\s+/gu, "");
  return (CJK_CHARS.test(flat) && [...flat].length >= 8) || flat.length >= 24 ? flat : null;
}

/** Every recognisable user sentence of a pool case. */
export function caseSentences(testCase: EvalCase): string[] {
  return (testCase.steps ?? []).flatMap((step) => (step && typeof step === "object" && typeof step.user === "string" ? [recognisable(step.user)].filter((text): text is string => Boolean(text)) : []));
}

/**
 * Where an optimiser's sandbox would show a case: files of a checkout (skipping dependencies, build output, git, the
 * sealed folder and — as the sandbox's sparse checkout does — docs/ except the eval README, worlds and case folder)
 * that hold one of the case's sentences or its id. The case folder itself is skipped (the split decides what is there).
 */
export function scanExposure(root: string, cases: readonly { id: string; sentences: string[] }[]): Map<string, { sentence: string[]; id: string[] }> {
  const out = new Map<string, { sentence: string[]; id: string[] }>();
  const inDocs = (rel: string) => !sandboxVisible(rel);
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isSymbolicLink()) continue;
      const full = path.join(dir, entry.name);
      const rel = path.relative(root, full);
      if (entry.isDirectory()) {
        const docsKept = sandboxVisible(rel, true);
        if (!SCAN_SKIP_DIRS.has(entry.name) && rel !== "docs/epics/agent-design/eval/cases" && rel !== "rsi-notes" && docsKept) walk(full);
        continue;
      }
      if (inDocs(rel) || !SCAN_TEXT.test(entry.name) || fs.statSync(full).size > 4_000_000) continue;
      const source = fs.readFileSync(full, "utf8");
      const flat = source.replace(/\s+/gu, "");
      for (const item of cases) {
        const hitSentence = item.sentences.some((text) => flat.includes(text));
        const hitId = new RegExp(`\\b${item.id}\\b`, "u").test(source);
        if (!hitSentence && !hitId) continue;
        const entryOut = out.get(item.id) ?? { id: [], sentence: [] };
        if (hitSentence) entryOut.sentence.push(rel);
        if (hitId) entryOut.id.push(rel);
        out.set(item.id, entryOut);
      }
    }
  };
  walk(root);
  return out;
}

/**
 * What an optimiser's sandbox checks out (sandbox.sh's sparse patterns say the same; keep the two in step): the whole
 * repository EXCEPT docs/ (sprint reports, CHANGES.md and RUNS.md quote cases; only the eval README, the worlds and the
 * dev case folder stay), the sealed set, the App (repos/orbit-app), and the orbits tests other than the eval runner's
 * lib / preload, the tool engine's own tests and their kits. `dir` asks whether a directory may hold visible files.
 */
/** Test helpers the production build's type check imports from scripts/ (sandbox.sh keeps them, or `next build` fails). */
export const BUILD_TEST_HELPERS: readonly string[] = ["repos/orbits/tests/performance/read-cost-ledger.ts", "repos/orbits/tests/services/agent-ledger-card-kit.ts", "repos/orbits/tests/support/completion-runtime-fixture.ts", "repos/orbits/tests/support/completion-runtime-http.ts", "repos/orbits/tests/support/completion-runtime-scenarios.ts", "repos/orbits/tests/support/network-analysis-harness.ts", "repos/orbits/tests/support/plan-fixture.ts", "repos/orbits/tests/support/plan-matching-harness.ts", "repos/orbits/tests/support/sync-revision-fixture.ts"];

export function sandboxVisible(rel: string, dir = false): boolean {
  const keep = ["docs/epics/agent-design/eval/README.md", "docs/epics/agent-design/eval/world/", "docs/epics/agent-design/eval/cases/"];
  if (rel.startsWith("docs/epics/agent-design/eval/cases/sealed")) return false;
  if (rel === "docs" || rel.startsWith("docs/")) {
    if (dir && keep.some((prefix) => prefix.startsWith(`${rel}/`))) return true;
    return keep.some((prefix) => rel === prefix.replace(/\/$/u, "") || rel.startsWith(prefix));
  }
  if (rel === "repos/orbit-app" || rel.startsWith("repos/orbit-app/") || rel.startsWith("repos/orbits/lab/") || rel === "repos/orbits/scripts/agent-eval/rsi" || rel.startsWith("repos/orbits/scripts/agent-eval/rsi/")) return false;
  if (rel.startsWith("repos/orbits/tests/")) {
    const kept = ["repos/orbits/tests/agent-eval/lib/", "repos/orbits/tests/agent-eval/preload/", "repos/orbits/tests/agent-eval/rsi-frozen/"];
    if (dir) return rel === "repos/orbits/tests/agent-v1" || rel === "repos/orbits/tests/agent-eval" || BUILD_TEST_HELPERS.some((file) => file.startsWith(`${rel}/`)) || kept.some((prefix) => rel.startsWith(prefix) || prefix.startsWith(`${rel}/`));
    return kept.some((prefix) => rel.startsWith(prefix)) || /^repos\/orbits\/tests\/agent-v1\/(tools-[^/]+\.test\.ts|[^/]+-kit\.ts)$/u.test(rel) || BUILD_TEST_HELPERS.includes(rel);
  }
  return true;
}
