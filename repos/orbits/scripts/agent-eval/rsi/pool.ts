/**
 * The case pool (owner change 2026-12-02): every non-sealed case — the visible ones, blind-1, blind-2..5 — kept OUTSIDE
 * the repository under RSI_HOME/pool/<source>/<AREA>.yaml, each with its primary `group:`. Only a curated subset of it is
 * ever run (subset.ts writes the dev side into the repo and the held-out side next to the pool).
 *
 *   tsx scripts/agent-eval/rsi/pool.ts import-visible [--groups pool/groups-visible.txt]
 *       copies the repo's cases/*.yaml (as they are now) into pool/visible/, adding each case's group from the list
 *   tsx scripts/agent-eval/rsi/pool.ts import-blind <batch dir> <AREA> [--source blind-N]
 *       waits for nothing: refuses unless <batch dir>/DONE exists; renames the batch's ids to AE-<AREA>-nnn (letters only),
 *       writes pool/<source>/<AREA>.yaml and validates it with the case checker
 *   tsx scripts/agent-eval/rsi/pool.ts index      rewrite pool/INDEX.json and print per-group counts
 *   tsx scripts/agent-eval/rsi/pool.ts check      run the case checker over the pool
 *
 * Never reads cases/sealed/.
 */
import fs from "node:fs";
import path from "node:path";

import { checkAreaFiles, createCheckerContext, formatIssue } from "../../../tests/agent-eval/lib/case-checker";
import { loadAreaFile } from "../../../tests/agent-eval/lib/cases";
import { CASES_DIR } from "../../../tests/agent-eval/lib/paths";
import { caseSentences, caseSha, flag, GROUPS, groupOfCase, POOL_DIR, POOL_INDEX, poolAreaFiles, REPO_ROOT, RSI_HOME, scanExposure, writeJson, type PoolEntry } from "./lib";

function readGroups(file: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/u)) {
    const text = line.replace(/#.*$/u, "").trim();
    if (!text) continue;
    const [id, group] = text.split(/\s+/u);
    if (!(GROUPS as readonly string[]).includes(group)) throw new Error(`${file}: ${id} has unknown group ${group}`);
    out.set(id.startsWith("AE-") ? id : `AE-${id}`, group);
  }
  return out;
}

/** Puts `group: <g>` under each case's id line (text edit, so comments, anchors and layout stay as written). */
export function withGroups(source: string, groupOf: (id: string) => string | null, file: string): string {
  const missing: string[] = [];
  const out = source.replace(/^(\s*)- id: (AE-[A-Z]+-\d{3})[ \t]*(#.*)?\n((?:\1  group:.*\n)?)/gmu, (whole, indent: string, id: string, comment: string | undefined) => {
    const group = groupOf(id);
    if (!group) {
      missing.push(id);
      return whole;
    }
    return `${indent}- id: ${id}${comment ? ` ${comment}` : ""}\n${indent}  group: ${group}\n`;
  });
  if (missing.length) throw new Error(`${file}: no group for ${missing.join(", ")}`);
  return out;
}

function checkPool(files = poolAreaFiles()): number {
  const issues = checkAreaFiles(files, createCheckerContext());
  for (const issue of issues) console.log(`FAIL ${formatIssue(issue)}`);
  return issues.length;
}

export function writeIndex(): Record<string, PoolEntry> {
  const index: Record<string, PoolEntry> = {};
  for (const file of poolAreaFiles()) {
    const source = path.basename(path.dirname(file.file));
    for (const testCase of file.cases) {
      const group = groupOfCase(testCase);
      if (!group) throw new Error(`${file.file}: ${testCase.id} has no valid group`);
      if (index[testCase.id]) throw new Error(`${testCase.id} is in the pool twice (${index[testCase.id].file}, ${file.file})`);
      index[testCase.id] = {
        area: file.area,
        file: path.relative(RSI_HOME, file.file),
        group,
        id: testCase.id,
        invariant: testCase.invariant === true,
        locale: testCase.locale,
        sha256: caseSha(testCase),
        source,
        steps: (testCase.steps ?? []).length,
        world: testCase.world,
      };
    }
  }
  writeJson(POOL_INDEX, index);
  return index;
}

function printCounts(index: Record<string, PoolEntry>): void {
  const rows = GROUPS.map((group) => {
    const all = Object.values(index).filter((entry) => entry.group === group);
    const bySource = [...new Set(all.map((entry) => entry.source))].sort().map((source) => `${source} ${all.filter((entry) => entry.source === source).length}`).join(", ");
    return `${group.padEnd(22)} ${String(all.length).padStart(4)}  (${bySource}; invariant ${all.filter((entry) => entry.invariant).length})`;
  });
  console.log(`pool: ${Object.keys(index).length} cases\n${rows.join("\n")}`);
}

function main(argv: readonly string[]): void {
  const [command] = argv;
  if (command === "import-visible") {
    const groups = readGroups(flag(argv, "--groups") ?? path.join(POOL_DIR, "groups-visible.txt"));
    const out = path.join(POOL_DIR, "visible");
    fs.mkdirSync(out, { recursive: true });
    for (const name of fs.readdirSync(CASES_DIR).filter((item) => item.endsWith(".yaml")).sort()) {
      const source = fs.readFileSync(path.join(CASES_DIR, name), "utf8");
      fs.writeFileSync(path.join(out, name), withGroups(source, (id) => groups.get(id) ?? null, name));
    }
    const problems = checkPool();
    const index = writeIndex();
    printCounts(index);
    if (problems) process.exitCode = 1;
    return;
  }
  if (command === "import-blind") {
    const [, dir, area] = argv;
    if (!dir || !area || !/^[A-Z]{2,4}$/u.test(area)) throw new Error("usage: pool.ts import-blind <batch dir> <AREA (letters only)> [--source blind-N]");
    if (!fs.existsSync(path.join(dir, "DONE"))) throw new Error(`${dir}/DONE does not exist yet; the batch is not finished.`);
    const files = fs.readdirSync(dir).filter((name) => name.endsWith(".yaml"));
    if (files.length !== 1) throw new Error(`${dir}: expected exactly one case file, found ${files.join(", ") || "none"}`);
    const raw = fs.readFileSync(path.join(dir, files[0]), "utf8");
    const oldArea = raw.match(/^area:\s*(\S+)/mu)?.[1];
    if (!oldArea) throw new Error(`${files[0]}: no area line`);
    const renamed = raw.replace(/^area:\s*\S+/mu, `area: ${area}`).replaceAll(`AE-${oldArea}-`, `AE-${area}-`);
    const source = flag(argv, "--source") ?? path.basename(dir);
    const target = path.join(POOL_DIR, source, `${area}.yaml`);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, `# Imported from ${path.join(dir, files[0])} (ids AE-${oldArea}-nnn renamed to AE-${area}-nnn), ${new Date().toISOString().slice(0, 10)}.\n${renamed}`);
    const loaded = loadAreaFile(target);
    const ungrouped = loaded.cases.filter((testCase) => !groupOfCase(testCase)).map((testCase) => testCase.id);
    if (ungrouped.length) console.log(`WARN ${ungrouped.length} case(s) without a valid group: ${ungrouped.join(", ")} — add \`group:\` before the next index`);
    const problems = checkPool([loaded]);
    console.log(`import-blind: ${loaded.cases.length} cases → ${target}; ${problems} checker issue(s)`);
    if (problems || ungrouped.length) process.exitCode = 1;
    else printCounts(writeIndex());
    return;
  }
  if (command === "index") {
    printCounts(writeIndex());
    return;
  }
  if (command === "exposure") {
    // Which pool cases a sandbox would show (their sentences in code, tests or product copy; their ids in comments).
    const root = flag(argv, "--root") ?? REPO_ROOT;
    const cases = poolAreaFiles().flatMap((file) => file.cases.map((testCase) => ({ id: testCase.id, sentences: caseSentences(testCase) })));
    const found = scanExposure(root, cases);
    const exposure = Object.fromEntries([...found.entries()].sort(([a], [b]) => a.localeCompare(b)));
    writeJson(path.join(POOL_DIR, "EXPOSURE.json"), { root, at: new Date().toISOString(), exposure });
    const bySentence = Object.entries(exposure).filter(([, hit]) => hit.sentence.length);
    fs.writeFileSync(path.join(POOL_DIR, "EXPOSURE.md"), [`# Pool cases a sandbox would show (scan of ${root}, ${new Date().toISOString().slice(0, 10)})`, "", "A case whose user sentence is in code, tests or product copy that an optimiser reads should not be held out (subset.ts refuses it unless --allow-exposed). An id alone (a comment) carries no wording and is only listed.", "", `## Sentence exposed (${bySentence.length})`, "", ...bySentence.map(([id, hit]) => `- ${id}: ${hit.sentence.slice(0, 6).join(", ")}${hit.sentence.length > 6 ? " …" : ""}`), "", `## Id only (${Object.values(exposure).filter((hit) => !hit.sentence.length).length})`, "", ...Object.entries(exposure).filter(([, hit]) => !hit.sentence.length).map(([id, hit]) => `- ${id}: ${hit.id.slice(0, 4).join(", ")}`), ""].join("\n"));
    console.log(`exposure: ${bySentence.length} pool case(s) with a sentence in the checkout, ${Object.keys(exposure).length - bySentence.length} by id only → ${path.join(POOL_DIR, "EXPOSURE.md")}`);
    return;
  }
  if (command === "check") {
    const problems = checkPool();
    console.log(`pool check: ${problems} issue(s)`);
    if (problems) process.exitCode = 1;
    return;
  }
  throw new Error("usage: pool.ts import-visible | import-blind <dir> <AREA> | index | check");
}

if (process.argv[1] && /pool\.ts$/u.test(process.argv[1])) main(process.argv.slice(2));
