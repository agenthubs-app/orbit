import assert from "node:assert/strict";
import test from "node:test";
import { calibrationClient } from "../../scripts/agent-eval/calibration-client";

const request = { input: ["日本渠道"], questions: { match_level__c1: { type: "score" as const, instructions: "judge c1", criteria: ["none", "partial", "match"] } } };
const answer = { type: "score", confidence: 0.99, score: 2, probabilities: { "0": 0, "1": 0, "2": 1 } };

test("calibration defaults to Gemini Decision, the product's judgment model, with its own key", async () => {
  let calls = 0;
  const client = calibrationClient({ DEEPSEEK_API_KEY: "never-used", ORBIT_GEMINI_DECISION_API_KEY: " legacy " }, undefined, (async (url, init) => {
    calls++;
    assert.match(String(url), /generativelanguage.googleapis.com/u);
    assert.equal((init?.headers as Record<string, string>)["x-goog-api-key"], "legacy");
    assert.equal(JSON.parse(String(init?.body)).model, "gemini-decision-1");
    return Response.json({ answers: { match_level__c1: answer }, usage: { total_input_tokens: 17 } });
  }) as typeof fetch);
  assert.equal(client.provider, "gemini");
  assert.equal(client.model, "gemini-decision-1");
  const result = await client.request(request);
  assert.equal(calls, 1);
  assert.equal(result.inputTokens, 17);
  assert.deepEqual(result.answers.match_level__c1, answer);
});

test("calibration refuses DeepSeek and other providers, and a missing Gemini key, before sending anything", () => {
  assert.throws(() => calibrationClient({ DEEPSEEK_API_KEY: "stub" }, "deepseek"), /Unknown calibration provider/u);
  assert.throws(() => calibrationClient({}, "other"), /Unknown calibration provider/u);
  assert.throws(() => calibrationClient({ DEEPSEEK_API_KEY: "stub" }), /ORBIT_GEMINI_DECISION_API_KEY/u);
});
