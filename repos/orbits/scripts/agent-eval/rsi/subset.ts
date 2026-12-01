/**
 * The curated split (owner change 2026-12-02): the coordinator picks the cases that run from the pool and lists them in
 * RSI_HOME/SUBSET-<phase>.json, shaped { "dev": [ids], "heldout": [ids] }. There is no random split.
 *
 *   tsx scripts/agent-eval/rsi/subset.ts [--subset <file>] [--dry-run]
 *     - checks every id is in the pool, no id is on both sides, no invariant case is held out (PLAN.md: all invariant
 *       cases are dev and hard gates — invariant pool cases that were not chosen are listed);
 *     - writes the dev side into the repo (docs/epics/agent-design/eval/cases/<AREA>.yaml, one file per area, each with the
 *       area's patches) and REMOVES every other visible case file there (cases/sealed/ is never touched);
 *     - writes the held-out side to RSI_HOME/heldout/<phase>/<AREA>.yaml (outside the repo; never commit it);
 *     - picks the quick-dev subset (30 dev cases, stratified by group, seeded) and writes RSI_HOME/split-<phase>.json and
 *       split-<phase>.md (per group: pool / dev / held-out counts);
 *     - runs the case checker over the repo cases plus the held-out folder.
 *   tsx scripts/agent-eval/rsi/subset.ts --check
 *     reports dev cases in the repo that differ from their pool copy (edit the pool, then re-run subset.ts).
 *
 * The pool is the source of truth; re-running with a changed subset file rewrites both sides from it.
 */
import fs from "node:fs";
import yaml from "js-yaml";
import path from "node:path";

import { checkAreaFiles, createCheckerContext, formatIssue } from "../../../tests/agent-eval/lib/case-checker";
import { loadAreaFile } from "../../../tests/agent-eval/lib/cases";
import { CASES_DIR } from "../../../tests/agent-eval/lib/paths";
import { mulberry32 } from "../../../tests/agent-eval/lib/bulk-generator";
import { areaFilesIn, caseSha, flag, GROUPS, GATEPACK_DIR, HELDOUT_DIR, PHASE, POOL_DIR, readJson, readPoolIndex, repoDevFiles, RSI_HOME, SPLIT_MANIFEST, SUBSET_FILE, writeJson, type PoolEntry, type SplitManifest } from "./lib";
import { sha256 } from "../../../tests/agent-eval/lib/yaml";

export const QUICK_DEV_SIZE = 30;
export const QUICK_DEV_SEED = 20261202;

/** Splits an area file's text into its header (up to and including `cases:`) and one text block per case. */
export function caseBlocks(source: string): { header: string; blocks: { id: string; text: string }[] } {
  const lines = source.split("\n");
  const casesAt = lines.findIndex((line) => /^cases:\s*$/u.test(line));
  if (casesAt < 0) throw new Error("no `cases:` line");
  const header = lines.slice(0, casesAt + 1).join("\n");
  const blocks: { id: string; text: string }[] = [];
  let current: { id: string; lines: string[] } | null = null;
  // The list items of `cases:` may sit at any indentation (blind batches use 0 or 2); the first item fixes it.
  let indent: string | null = null;
  const pending: string[] = [];
  for (const line of lines.slice(casesAt + 1)) {
    const start = (indent === null ? line.match(/^( *)- id: (AE-[A-Z]+-\d{3})\b/u) : line.startsWith(`${indent}- id: `) ? line.match(/^( *)- id: (AE-[A-Z]+-\d{3})\b/u) : null);
    if (start && indent === null) indent = start[1];
    if (start) {
      if (current) blocks.push({ id: current.id, text: current.lines.join("\n") });
      current = { id: start[2], lines: [line] };
      continue;
    }
    if (current) current.lines.push(line);
    else pending.push(line);
  }
  if (current) blocks.push({ id: current.id, text: current.lines.join("\n") });
  return { header: [header, ...pending].join("\n"), blocks };
}

/** The block with its `split:` value set to the side it is written to. */
function onSide(text: string, side: "dev" | "heldout"): string {
  const indent = `${text.match(/^( *)- id:/u)?.[1] ?? ""}  `;
  const pattern = new RegExp(`^(${indent}split:)[ \\t]*\\S+`, "mu");
  return pattern.test(text) ? text.replace(pattern, `$1 ${side}`) : text;
}

export function quickDev(dev: readonly string[], groupOf: (id: string) => string, size = QUICK_DEV_SIZE, seed = QUICK_DEV_SEED): string[] {
  const rng = mulberry32(seed);
  const byGroup = new Map<string, string[]>();
  for (const id of [...dev].sort()) byGroup.set(groupOf(id), [...(byGroup.get(groupOf(id)) ?? []), id]);
  const groups = [...byGroup.keys()].sort();
  const total = dev.length;
  // Largest remainder over the groups' shares, at least one from every group that has dev cases.
  const quota = new Map(groups.map((group) => [group, Math.max(1, Math.floor((byGroup.get(group)!.length / total) * size))]));
  let left = size - [...quota.values()].reduce((sum, n) => sum + n, 0);
  const byRemainder = [...groups].sort((a, b) => ((byGroup.get(b)!.length / total) * size % 1) - ((byGroup.get(a)!.length / total) * size % 1));
  for (const group of byRemainder) if (left > 0 && quota.get(group)! < byGroup.get(group)!.length) { quota.set(group, quota.get(group)! + 1); left -= 1; }
  const picked: string[] = [];
  for (const group of groups) {
    const ids = [...byGroup.get(group)!];
    for (let index = ids.length - 1; index > 0; index -= 1) {
      const swap = Math.floor(rng() * (index + 1));
      [ids[index], ids[swap]] = [ids[swap], ids[index]];
    }
    picked.push(...ids.slice(0, Math.min(quota.get(group)!, ids.length)));
  }
  return picked.sort();
}

function main(argv: readonly string[]): void {
  const index = readPoolIndex();
  if (!Object.keys(index).length) throw new Error(`the pool index is empty (${path.join(POOL_DIR, "INDEX.json")}); run pool.ts first.`);
  if (argv.includes("--check")) {
    const drift: string[] = [];
    for (const file of repoDevFiles()) for (const testCase of file.cases) {
      const entry = index[testCase.id];
      const pooled = entry ? loadAreaFile(path.join(RSI_HOME, entry.file)).cases.find((item) => item.id === testCase.id) : null;
      if (!pooled) drift.push(`${testCase.id}: not in the pool`);
      else if (caseSha({ ...pooled, split: "dev" }) !== caseSha({ ...testCase, split: "dev" })) drift.push(`${testCase.id}: differs from the pool copy`);
    }
    console.log(drift.length ? `subset --check: ${drift.length} difference(s)\n${drift.map((line) => `  - ${line}`).join("\n")}` : "subset --check: the repo's dev cases equal their pool copies");
    if (drift.length) process.exitCode = 1;
    return;
  }
  const subsetFile = flag(argv, "--subset") ?? SUBSET_FILE;
  const subset = readJson<{ dev: string[]; heldout: string[] }>(subsetFile);
  const dev = [...new Set(subset.dev ?? [])];
  const heldout = [...new Set(subset.heldout ?? [])];
  const problems: string[] = [];
  for (const id of [...dev, ...heldout]) if (!index[id]) problems.push(`${id} is not in the pool`);
  for (const id of dev.filter((item) => heldout.includes(item))) problems.push(`${id} is on both sides`);
  for (const id of heldout.filter((item) => index[item]?.invariant)) problems.push(`${id} is an invariant case and cannot be held out (PLAN.md)`);
  if (problems.length) throw new Error(`subset ${subsetFile}:\n${problems.map((line) => `  - ${line}`).join("\n")}`);
  // A held-out case whose wording an optimiser can read in the sandbox (pool.ts exposure) is not held out unless allowed.
  const exposure = readJson<{ exposure: Record<string, { sentence: string[] }> }>(path.join(POOL_DIR, "EXPOSURE.json"), { exposure: {} }).exposure;
  const exposed = heldout.filter((id) => exposure[id]?.sentence.length);
  if (exposed.length && !argv.includes("--allow-exposed")) throw new Error(`held-out case(s) whose wording is in the sandbox (pool/EXPOSURE.md): ${exposed.join(", ")} — choose others, or pass --allow-exposed`);
  const invariantsNotChosen = Object.values(index).filter((entry) => entry.invariant && !dev.includes(entry.id)).map((entry) => entry.id).sort();

  // Group the chosen ids by their pool file.
  // The invariant pool cases not chosen for dev form the gate pack (coordinator 2026-12-02), written outside the repo.
  const side = new Map<string, "dev" | "heldout" | "gate">([...dev.map((id) => [id, "dev"] as const), ...heldout.map((id) => [id, "heldout"] as const), ...invariantsNotChosen.map((id) => [id, "gate"] as const)]);
  const files = new Map<string, PoolEntry[]>();
  for (const entry of Object.values(index)) if (side.has(entry.id)) files.set(entry.file, [...(files.get(entry.file) ?? []), entry]);
  const outputs: { dir: string; name: string; text: string }[] = [];
  const writtenIds = new Set<string>();
  for (const [file] of files) {
    const source = fs.readFileSync(path.join(RSI_HOME, file), "utf8");
    const { header, blocks } = caseBlocks(source);
    const parsed = loadAreaFile(path.join(RSI_HOME, file)).cases.map((item) => item.id);
    if (JSON.stringify(blocks.map((block) => block.id)) !== JSON.stringify(parsed)) throw new Error(`${file}: the case-block cut found ${blocks.length} case(s), the file holds ${parsed.length}`);
    for (const block of blocks) if (side.has(block.id)) writtenIds.add(block.id);
    const area = path.basename(file, ".yaml");
    for (const which of ["dev", "heldout", "gate"] as const) {
      const chosen = blocks.filter((block) => side.get(block.id) === which);
      if (!chosen.length) continue;
      const note = `# RSI ${PHASE} ${which} side, written by scripts/agent-eval/rsi/subset.ts from ${file} (pool) — edit the pool copy, not this file.\n`;
      // A file whose cases share YAML anchors (blind batches written by a YAML dumper) cannot be cut as text: its chosen
      // cases are written again from the parsed file, aliases expanded (comments of such files are lost; the pool keeps them).
      const anchored = /(^|[\s:\[,-])[&*][A-Za-z_][\w-]*/mu.test(source.slice(source.search(/^cases:/mu)));
      // A side gets only the patches its own cases use: a held-out case's fixtures (e.g. its web pages) never reach the repo.
      const loaded = loadAreaFile(path.join(RSI_HOME, file));
      const ids = new Set(chosen.map((block) => block.id));
      const used = new Set(loaded.cases.filter((item) => ids.has(item.id)).flatMap((item) => item.patches ?? []));
      const unusedPatches = Object.keys(loaded.new_patches ?? {}).some((name) => !used.has(name));
      const text = anchored || unusedPatches
        ? (() => {
            const raw = loaded.raw as Record<string, unknown>;
            const cases = (raw.cases as Record<string, unknown>[]).filter((item) => ids.has(String(item.id))).map((item) => ("split" in item && which !== "gate" ? { ...item, split: which } : item));
            const patches = raw.new_patches ? Object.fromEntries(Object.entries(raw.new_patches as Record<string, unknown>).filter(([name]) => used.has(name))) : undefined;
            return `${note}${yaml.dump({ ...raw, ...(patches ? { new_patches: patches } : {}), cases }, { lineWidth: -1, noRefs: true })}`;
          })()
        : `${note}${header}\n${chosen.map((block) => (which === "gate" ? block.text : onSide(block.text, which))).join("\n")}\n`.replace(/\n{3,}/gu, "\n\n");
      outputs.push({ dir: which === "dev" ? CASES_DIR : which === "heldout" ? HELDOUT_DIR : GATEPACK_DIR, name: `${area}.yaml`, text });
    }
  }
  const lost = [...side.keys()].filter((id) => !writtenIds.has(id));
  if (lost.length) throw new Error(`${lost.length} chosen case(s) would not be written: ${lost.slice(0, 10).join(", ")}`);
  const names = (dir: string) => new Set(outputs.filter((item) => item.dir === dir).map((item) => item.name));
  for (const dir of [CASES_DIR, HELDOUT_DIR, GATEPACK_DIR]) {
    const dupes = outputs.filter((item) => item.dir === dir).map((item) => item.name).filter((name, at, all) => all.indexOf(name) !== at);
    if (dupes.length) throw new Error(`two pool files write ${dir}/${dupes.join(", ")} (an area name is used by two sources)`);
  }
  const groupOf = (id: string) => index[id].group;
  const quick = quickDev(dev, groupOf);
  const groups = Object.fromEntries(GROUPS.map((group) => [group, {
    dev: dev.filter((id) => groupOf(id) === group).length,
    heldout: heldout.filter((id) => groupOf(id) === group).length,
    pool: Object.values(index).filter((entry) => entry.group === group).length,
  }]));
  const manifest: SplitManifest = { exposedAllowed: exposed, gatePack: invariantsNotChosen, dev: [...dev].sort(), groups, heldout: [...heldout].sort(), invariantsNotChosen, phase: PHASE, quickDev: quick, subsetFile: path.resolve(subsetFile), subsetSha256: sha256(fs.readFileSync(subsetFile, "utf8")), writtenAt: new Date().toISOString() };
  const table = ["| group | pool | dev | held-out | quick-dev |", "|---|---|---|---|---|", ...GROUPS.map((group) => `| ${group} | ${groups[group].pool} | ${groups[group].dev} | ${groups[group].heldout} | ${quick.filter((id) => groupOf(id) === group).length} |`), `| **total** | ${Object.keys(index).length} | ${dev.length} | ${heldout.length} | ${quick.length} |`].join("\n");
  console.log(table);
  if (invariantsNotChosen.length) console.log(`\ninvariant pool cases outside dev → the gate pack (k = 1 per candidate): ${invariantsNotChosen.join(", ")}`);
  if (argv.includes("--dry-run")) return;

  for (const dir of [CASES_DIR, HELDOUT_DIR, GATEPACK_DIR]) {
    fs.mkdirSync(dir, { recursive: true });
    for (const name of fs.readdirSync(dir).filter((item) => item.endsWith(".yaml"))) if (!names(dir).has(name)) fs.rmSync(path.join(dir, name));
  }
  for (const output of outputs) fs.writeFileSync(path.join(output.dir, output.name), output.text);
  writeJson(SPLIT_MANIFEST, manifest);
  fs.writeFileSync(SPLIT_MANIFEST.replace(/\.json$/u, ".md"), `# Split ${PHASE} (from ${path.basename(subsetFile)}, ${manifest.writtenAt})\n\n${table}\n\nQuick-dev (${quick.length}, seed ${QUICK_DEV_SEED}): ${quick.join(", ")}\n${invariantsNotChosen.length ? `\nInvariant pool cases not in dev: ${invariantsNotChosen.join(", ")}\n` : ""}`);

  // Check: repo dev + held-out together (ids unique across both, patches present, ids known).
  const written = [...areaFilesIn(CASES_DIR), ...areaFilesIn(HELDOUT_DIR), ...areaFilesIn(GATEPACK_DIR)];
  const issues = checkAreaFiles(written, createCheckerContext());
  for (const issue of issues) console.log(`FAIL ${formatIssue(issue)}`);
  const count = (dir: string) => areaFilesIn(dir).reduce((sum, file) => sum + file.cases.length, 0);
  console.log(`subset: dev ${count(CASES_DIR)} cases in the repo (${CASES_DIR}), held-out ${count(HELDOUT_DIR)} in ${HELDOUT_DIR}, gate pack ${count(GATEPACK_DIR)} in ${GATEPACK_DIR}; ${issues.length} checker issue(s)`);
  if (issues.length) process.exitCode = 1;
}

if (process.argv[1] && /subset\.ts$/u.test(process.argv[1])) main(process.argv.slice(2));
