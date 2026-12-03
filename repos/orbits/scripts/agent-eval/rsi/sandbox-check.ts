/**
 * Leak check of a built sandbox (sandbox.sh runs it). Exit 1 on any problem.
 *   - problems: cases/sealed/ on disk; a case in the case folder that is not a dev case of the current split; a whole
 *     held-out case sentence (8+ CJK characters, or 24+ Latin, compared without spaces) in any checked-out text file,
 *     except the held-out cases the split kept with --allow-exposed; the RSI folder's path written in a file;
 *   - warnings (listed, not failing): a held-out or reserve case id in a comment (an id carries no wording); a sentence
 *     of a reserve pool case (it matters once that case rotates into held-out — pool.ts exposure lists them).
 *   tsx scripts/agent-eval/rsi/sandbox-check.ts <sandbox dir>
 */
import fs from "node:fs";
import path from "node:path";

import { loadAreaFile } from "../../../tests/agent-eval/lib/cases";
import { caseSentences, readPoolIndex, readSplit, RSI_HOME } from "./lib";

const SB = process.argv[2];
if (!SB) {
  console.error("usage: tsx scripts/agent-eval/rsi/sandbox-check.ts <sandbox dir>");
  process.exit(2);
}
const SKIP_DIRS = new Set(["node_modules", ".next", ".git", ".rsi-eval-home", ".turbo", "dist", "build", "coverage", "Pods"]);
const TEXT = /\.(ts|tsx|js|mjs|cjs|json|md|yaml|yml|txt|sh|sql|css|html)$/u;
const problems: string[] = [];
const warnings: string[] = [];

const split = readSplit();
const dev = new Set(split.dev);
const heldout = new Set(split.heldout);
const allowed = new Set(split.exposedAllowed ?? []);
const index = readPoolIndex();
const sentenceOwner = new Map<string, "dev" | "heldout" | "reserve">();
for (const file of new Set(Object.values(index).map((entry) => entry.file))) {
  for (const testCase of loadAreaFile(path.join(RSI_HOME, file)).cases) {
    const side = dev.has(testCase.id) ? "dev" : heldout.has(testCase.id) && !allowed.has(testCase.id) ? "heldout" : "reserve";
    for (const text of caseSentences(testCase)) {
      const before = sentenceOwner.get(text);
      // A sentence any dev case also says is dev content.
      if (side === "dev" || !before) sentenceOwner.set(text, side);
      else if (before === "reserve" && side === "heldout") sentenceOwner.set(text, side);
    }
  }
}
const hidden = [...sentenceOwner].filter(([, side]) => side !== "dev");
const hiddenIds = Object.keys(index).filter((id) => !dev.has(id));

if (fs.existsSync(path.join(SB, "docs", "epics", "agent-design", "eval", "cases", "sealed"))) problems.push("cases/sealed/ is in the sandbox");
const casesDir = path.join(SB, "docs", "epics", "agent-design", "eval", "cases");
if (fs.existsSync(casesDir)) {
  for (const name of fs.readdirSync(casesDir).filter((item) => item.endsWith(".yaml"))) {
    for (const testCase of loadAreaFile(path.join(casesDir, name)).cases) if (!dev.has(testCase.id)) problems.push(`cases/${name}: ${testCase.id} is not a dev case`);
  }
}

let scanned = 0;
const walk = (dir: string) => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isSymbolicLink()) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) walk(full);
      continue;
    }
    if (!TEXT.test(entry.name) || fs.statSync(full).size > 4_000_000) continue;
    scanned += 1;
    const source = fs.readFileSync(full, "utf8");
    const rel = path.relative(SB, full);
    const ids = [...new Set(source.match(/\bAE-[A-Z]+-\d{3}\b/gu) ?? [])].filter((id) => hiddenIds.includes(id));
    if (ids.length) warnings.push(`${rel}: ${ids.length} non-dev case id(s) (no wording)`);
    const flat = source.replace(/\s+/gu, "");
    const hits = hidden.filter(([text]) => flat.includes(text));
    const held = hits.filter(([, side]) => side === "heldout").length;
    if (held) problems.push(`${rel}: ${held} held-out case sentence(s)`);
    if (hits.length - held) warnings.push(`${rel}: ${hits.length - held} reserve case sentence(s)`);
    if (source.includes(RSI_HOME) || /orbit-sprint-evidence\/agent-design\/tools-rsi/u.test(source)) problems.push(`${rel}: names the RSI folder`);
  }
};
walk(SB);
if (warnings.length) console.log(`sandbox-check: ${warnings.length} warning(s)\n${warnings.slice(0, 40).map((line) => `  ~ ${line}`).join("\n")}${warnings.length > 40 ? `\n  ~ …(${warnings.length - 40} more)` : ""}`);
if (problems.length) {
  console.log(`sandbox-check: ${problems.length} problem(s)\n${[...new Set(problems)].map((problem) => `  - ${problem}`).join("\n")}`);
  process.exit(1);
}
console.log(`sandbox-check: ok (${scanned} files; ${hiddenIds.length} non-dev ids, ${hidden.length} non-dev sentences checked)`);
