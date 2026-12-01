/**
 * The optimiser's reading pack (PLAN.md "Sees"): built outside the sandbox, then copied into <sandbox>/rsi-notes/ by
 * sandbox.sh. Never contains a held-out or sealed case, sentence or rationale.
 *
 *   tsx scripts/agent-eval/rsi/feedback.ts --parent <version> --dev-score <score.json> --out <dir> [--round <id>]
 *
 * <out>/
 *   README.md            what is here and how to read it
 *   trajectories/        the parent's dev trajectories and failure-taxonomy index (trajectories.ts)
 *   ARCHIVE.md           every archived version: parent, children, dev group vector, held-out per-group aggregates,
 *                        its prediction and whether it held
 *   versions/<v>/        diff.patch, predictions.md, dev score files (held-out: aggregates only)
 *   LESSONS.md           accumulated lessons (RSI_HOME/LESSONS.md)
 *   SPLIT.md             the dev set by group and the quick-dev ids (no held-out ids)
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

import { ORBITS_ROOT } from "../../../tests/agent-eval/lib/paths";
import { devVector, versions } from "./archive";
import { ARCHIVE_DIR, flag, GROUPS, LESSONS_FILE, readJson, readSplit } from "./lib";

function main(argv: readonly string[]): void {
  const parent = flag(argv, "--parent");
  const devScore = flag(argv, "--dev-score");
  const out = path.resolve(flag(argv, "--out") ?? "");
  if (!parent || !devScore || !flag(argv, "--out")) throw new Error("usage: feedback.ts --parent <version> --dev-score <score.json> --out <dir>");
  fs.rmSync(out, { force: true, recursive: true });
  fs.mkdirSync(out, { recursive: true });
  const traj = spawnSync(process.execPath, ["--import", "tsx", path.join(ORBITS_ROOT, "scripts", "agent-eval", "rsi", "trajectories.ts"), "--score", devScore, "--out", path.join(out, "trajectories")], { cwd: ORBITS_ROOT, stdio: "inherit" });
  if (traj.status !== 0) throw new Error("trajectories.ts failed");
  const lines = ["# Archive", "", "| version | parent | " + GROUPS.join(" | ") + " | held-out (aggregate) |", "|---|---|" + GROUPS.map(() => "---|").join("") + "---|"];
  for (const meta of versions()) {
    const dir = path.join(ARCHIVE_DIR, meta.version);
    const vector = devVector(meta.version);
    const held = fs.existsSync(path.join(dir, "scores")) ? fs.readdirSync(path.join(dir, "scores")).filter((name) => name.startsWith("heldout-")).map((name) => readJson<{ total?: { score: number } }>(path.join(dir, "scores", name))).map((item) => item.total?.score).filter((value) => value !== undefined) : [];
    lines.push(`| ${meta.version} | ${meta.parent ?? "-"} | ${GROUPS.map((group) => (vector && !Number.isNaN(vector[group]) ? vector[group] : "-")).join(" | ")} | ${held.length ? held.join(", ") : "-"} |`);
    const target = path.join(out, "versions", meta.version);
    fs.mkdirSync(target, { recursive: true });
    for (const name of ["diff.patch", "predictions.md", "meta.json"]) if (fs.existsSync(path.join(dir, name))) fs.copyFileSync(path.join(dir, name), path.join(target, name));
    if (fs.existsSync(path.join(dir, "scores"))) fs.cpSync(path.join(dir, "scores"), path.join(target, "scores"), { recursive: true });
  }
  fs.writeFileSync(path.join(out, "ARCHIVE.md"), `${lines.join("\n")}\n\nDev scores are % of cases passing their hard checks (pass^3 for writes-cards, privacy-safety, list-filter-count). Held-out shows totals only.\n`);
  fs.writeFileSync(path.join(out, "LESSONS.md"), fs.existsSync(LESSONS_FILE) ? fs.readFileSync(LESSONS_FILE, "utf8") : "# Lessons\n\n(none yet)\n");
  const split = readSplit();
  fs.writeFileSync(path.join(out, "SPLIT.md"), `# Dev set (${split.dev.length} cases)\n\n${GROUPS.map((group) => `- ${group}: ${split.groups[group]?.dev ?? 0}`).join("\n")}\n\nQuick-dev (${split.quickDev.length}): ${split.quickDev.join(", ")}\n\nThe held-out set is not shown to you; you get its per-group totals in ARCHIVE.md after a version is evaluated on it.\n`);
  fs.writeFileSync(path.join(out, "README.md"), [`# Reading pack for a round starting from ${parent}`, "", "- `trajectories/INDEX.md` — the failing dev cases grouped by an automatic failure taxonomy; each links to `trajectories/cases/<id>.md`: what the user saw, every hard check, the judge's verdicts when there are any, and the full model conversation (system prompt, tool calls, tool results).", "- `ARCHIVE.md`, `versions/<v>/` — every evaluated version: its diff against agent-tools, its dev scores per group, and its held-out totals.", "- `LESSONS.md` — what earlier rounds learned.", "- `SPLIT.md` — the dev set per group and the quick-dev subset.", ""].join("\n"));
  console.log(`feedback: ${out}`);
}

if (process.argv[1] && /feedback\.ts$/u.test(process.argv[1])) main(process.argv.slice(2));
