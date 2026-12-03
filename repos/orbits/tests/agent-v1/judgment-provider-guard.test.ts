/**
 * User decision 2026-12-03 (security: DeepSeek is a risk in Japan): the agent's judgment model is Gemini Decision and is
 * never replaced. This guard fails when any runtime file reaches the judgment through another client, or when the
 * runtime entry points stop building their access from ORBIT_GEMINI_DECISION_API_KEY.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

import { configuredJudgmentAccess } from "../../features/agent-v1/judgment/gemini-decision";

const ORBITS = path.resolve(__dirname, "..", "..");
const RUNTIME_DIRS = ["features", "shared", "app", "lib"].map((dir) => path.join(ORBITS, dir)).filter((dir) => fs.existsSync(dir));

function sources(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "node_modules" ? [] : sources(full);
    return /\.(ts|tsx|mjs|cjs|js)$/u.test(entry.name) ? [full] : [];
  });
}

test("no runtime file imports a DeepSeek judgment client, and the judgment directory talks to no DeepSeek code", () => {
  const offenders: string[] = [];
  for (const file of RUNTIME_DIRS.flatMap(sources)) {
    const text = fs.readFileSync(file, "utf8");
    if (/from\s+["'][^"']*judgment\/deepseek[^"']*["']/u.test(text)) offenders.push(path.relative(ORBITS, file));
  }
  const judgmentDir = path.join(ORBITS, "features", "agent-v1", "judgment");
  for (const file of sources(judgmentDir)) {
    if (/from\s+["'][^"']*deepseek[^"']*["']/iu.test(fs.readFileSync(file, "utf8"))) offenders.push(path.relative(ORBITS, file));
  }
  assert.equal(fs.existsSync(path.join(judgmentDir, "deepseek-decision.ts")), false, "the DeepSeek judgment client stays removed");
  assert.deepEqual(offenders, []);
});

test("every runtime entry builds its judgment access with the Gemini configuration", () => {
  for (const relative of ["features/agent-v1/graph/executor.ts", "features/agent-v1/rollout/shadow.ts", "features/agent/automations/dispatch-configured.ts"]) {
    const text = fs.readFileSync(path.join(ORBITS, relative), "utf8");
    assert.match(text, /import \{ configuredJudgmentAccess \} from "[./]*(agent-v1\/)?judgment\/gemini-decision";/u, relative);
    assert.match(text, /configuredJudgmentAccess\(/u, relative);
  }
  for (const relative of ["features/agent-v1/judgment/ask.ts", "features/agent-v1/finder/live.ts"]) {
    assert.match(fs.readFileSync(path.join(ORBITS, relative), "utf8"), /requestDecisions(Once)?[^;]*\} from "\.\.?\/(judgment\/)?gemini-decision"/u, relative);
  }
  assert.equal(configuredJudgmentAccess(undefined, { DEEPSEEK_API_KEY: "x" }).apiKey, null);
  assert.equal(configuredJudgmentAccess(undefined, { ORBIT_GEMINI_DECISION_API_KEY: "g" }).apiKey, "g");
});
