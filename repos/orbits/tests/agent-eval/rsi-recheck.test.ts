/**
 * scripts/agent-eval/rsi/recheck.ts: which case changes make an old run unusable (run-shaping fields), and which checks
 * are always computed again.
 */
import "./lib/rsi-temp-home";
import assert from "node:assert/strict";
import test from "node:test";

import { RECOMPUTED, runShapeChanges } from "../../scripts/agent-eval/rsi/recheck";

const base = { account: "A", hard: [{ no_web_calls: true }], id: "AE-X-001", locale: "zh", rubric: [{ id: "R1", text: "a" }], steps: [{ user: "这周有什么安排？" }], title: "t", world: "base-v1" };

test("rubric, hard checks, title and notes do not shape the run; wording, world, settings and patches do", () => {
  assert.deepEqual(runShapeChanges(base, { ...base, hard: [], notes: "n", rubric: [], split: "dev", title: "x" }), []);
  assert.deepEqual(runShapeChanges(base, { ...base, steps: [{ user: "下周有什么安排？" }] }), ["steps"]);
  assert.deepEqual(runShapeChanges(base, { ...base, settings: { web_replay: "w" } }), ["settings"]);
  assert.deepEqual(runShapeChanges(base, { ...base, patches: ["p"], world: "large-v1" }).sort(), ["patches", "world"]);
  // key order inside a step is not a change
  assert.deepEqual(runShapeChanges({ ...base, steps: [{ select: { option: "a" }, user: "x" }] }, { ...base, steps: [{ user: "x", select: { option: "a" } }] }), []);
});

test("the checks whose code changed after the v2a runs are always recomputed", () => {
  for (const name of ["answer_no_internals", "answer_blocks", "memory_recalled", "context_messages_max"]) assert.ok(RECOMPUTED.has(name), name);
});
