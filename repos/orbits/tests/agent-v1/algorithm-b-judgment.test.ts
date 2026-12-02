import assert from "node:assert/strict";
import test from "node:test";
import { askJudgment, newJudgmentBudget } from "../../features/agent-v1/judgment/ask";
import { TEST_THRESHOLDS, score } from "./judgment-kit";

test("#12 judgment uses existing DeepSeek credentials, JSON client and model configuration", async () => {
  let calls = 0;
  const fetchImplementation = (async (url, init) => {
    calls++;
    assert.equal(String(url), "https://api.deepseek.com/chat/completions");
    assert.equal((init?.headers as Record<string, string>).Authorization, "Bearer stub-deepseek-key");
    const body = JSON.parse(String(init?.body));
    assert.equal(body.model, "deepseek-flash");
    assert.deepEqual(body.response_format, { type: "json_object" });
    assert.match(body.messages[1].content, /match_level__c1/u);
    return Response.json({ choices: [{ message: { content: JSON.stringify({ answers: { match_level__c1: score(2, 0.99) } }) } }], usage: { prompt_tokens: 51, completion_tokens: 25 } });
  }) as typeof fetch;
  const result = await askJudgment({ apiKey: "stub-deepseek-key", fetchImplementation, thresholds: TEST_THRESHOLDS }, newJudgmentBudget(), { input: ["日本渠道", "c1 供给：日本销售渠道"], items: [{ key: "c1", subject: "c1", question: "match.level" }], language: "zh", purpose: "rank" });
  assert.equal(calls, 1);
  assert.equal(result.unavailable, null);
  assert.equal(result.verdicts.get("c1")?.answer, "match");
  assert.equal(result.inputTokens, 51);
});

test("#12 configured judgment shares the DeepSeek key/model, and never treats a Gemini key as usable", async () => {
  const { configuredJudgmentAccess } = await import("../../features/agent-v1/judgment/deepseek-decision");
  assert.deepEqual(configuredJudgmentAccess(undefined, { DEEPSEEK_API_KEY: " stub ", ORBIT_DEEPSEEK_MODEL: "configured-model" }), { apiKey: "stub", model: "configured-model" });
  assert.equal(configuredJudgmentAccess(undefined, { ORBIT_GEMINI_DECISION_API_KEY: "unused" }).apiKey, null);
});
