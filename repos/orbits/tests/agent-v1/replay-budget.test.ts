import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { ReplayBudget } from "../../scripts/agent-eval/replay-budget";

test("ALG-B2 all HTTP attempts including retries share a durable call cap", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "alg-b2-budget-"));
  try {
    const file = path.join(dir, "calls.json");
    const budget = new ReplayBudget(file, 2);
    const first = budget.begin("q1", 100, 100);
    budget.end(first, { prompt_tokens: 100, completion_tokens: 10, prompt_cache_hit_tokens: 50 });
    assert.ok(Math.abs(first.estimatedUsd! - 0.0000273) < 1e-12);
    budget.begin("q1-retry", 100, 100);
    assert.throws(() => new ReplayBudget(file, 2).begin("q2", 1, 1), /BUDGET_EXHAUSTED/u);
  } finally { fs.rmSync(dir, { recursive: true }); }
});

test("ALG-B2 reserves cost before HTTP; missing usage remains charged at its upper bound", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "alg-b2-budget-"));
  try {
    const budget = new ReplayBudget(path.join(dir, "calls.json"), 60, 0.00029);
    const first = budget.begin("q1", 100, 100);
    budget.end(first, null);
    assert.equal(budget.chargedUpperBound(), first.reservedUsd);
    assert.throws(() => budget.begin("q2", 100, 100), /BUDGET_EXHAUSTED/u);
  } finally { fs.rmSync(dir, { recursive: true }); }
});
