import assert from "node:assert/strict";
import test from "node:test";
import { askJudgment, newJudgmentBudget } from "../../features/agent-v1/judgment/ask";
import { configuredJudgmentAccess, GEMINI_DECISIONS_URL, JUDGMENT_MODEL, JUDGMENT_TIMEOUT_MS } from "../../features/agent-v1/judgment/gemini-decision";
import { TEST_THRESHOLDS, score } from "./judgment-kit";

test("#12 judgment goes to Gemini Decision with ORBIT_GEMINI_DECISION_API_KEY (user decision 2026-12-03)", async () => {
  let calls = 0;
  const fetchImplementation = (async (url, init) => {
    calls++;
    assert.equal(String(url), GEMINI_DECISIONS_URL);
    assert.equal((init?.headers as Record<string, string>)["x-goog-api-key"], "stub-gemini-key");
    const body = JSON.parse(String(init?.body));
    assert.equal(body.model, JUDGMENT_MODEL);
    assert.ok(body.questions.match_level__c1);
    return Response.json({ answers: { match_level__c1: score(2, 0.99) }, usage: { total_input_tokens: 51 } });
  }) as typeof fetch;
  const access = { ...configuredJudgmentAccess(fetchImplementation, { DEEPSEEK_API_KEY: "never-used", ORBIT_GEMINI_DECISION_API_KEY: " stub-gemini-key " }), thresholds: TEST_THRESHOLDS };
  const result = await askJudgment(access, newJudgmentBudget(), { input: ["日本渠道", "c1 供给：日本销售渠道"], items: [{ key: "c1", subject: "c1", question: "match.level" }], language: "zh", purpose: "rank" });
  assert.equal(calls, 1);
  assert.equal(result.unavailable, null);
  assert.equal(result.verdicts.get("c1")?.answer, "match");
  assert.equal(result.inputTokens, 51);
  assert.equal(JUDGMENT_TIMEOUT_MS, 3_000, "the Gemini window stays 3 s");
});

test("#12 configured judgment reads only the Gemini key; a DeepSeek key alone leaves judgment unavailable (rules decide)", async () => {
  assert.deepEqual(configuredJudgmentAccess(undefined, { ORBIT_GEMINI_DECISION_API_KEY: " stub " }), { apiKey: "stub" });
  assert.equal(configuredJudgmentAccess(undefined, { DEEPSEEK_API_KEY: "deepseek-key" }).apiKey, null);
  let calls = 0;
  const result = await askJudgment({ ...configuredJudgmentAccess((async () => { calls++; return Response.json({}); }) as typeof fetch, { DEEPSEEK_API_KEY: "deepseek-key" }), thresholds: TEST_THRESHOLDS }, newJudgmentBudget(), { input: ["x"], items: [{ key: "c1", subject: "c1", question: "match.level" }], language: "zh", purpose: "rank" });
  assert.equal(calls, 0);
  assert.equal(result.unavailable, "no_key");
});
