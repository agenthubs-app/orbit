import assert from "node:assert/strict";
import test from "node:test";
import { calibrationClient } from "../../scripts/agent-eval/calibration-client";
import { DEEPSEEK_JUDGMENT_TIMEOUT_MS, requestDecisionsOnce } from "../../features/agent-v1/judgment/deepseek-decision";

const request = { input: ["日本渠道"], questions: { match_level__c1: { type: "score" as const, instructions: "judge c1", criteria: ["none", "partial", "match"] } } };
const answer = { type: "score", confidence: 0.99, score: 2, probabilities: { "0": 0, "1": 0, "2": 1 } };

test("ALG-B2 calibration defaults to DeepSeek JSON and configured model, recording both token directions", async () => {
  let calls = 0;
  const client = calibrationClient({ DEEPSEEK_API_KEY: " stub ", ORBIT_DEEPSEEK_MODEL: "configured-deepseek" }, undefined, (async (url, init) => {
    calls++;
    assert.equal(String(url), "https://api.deepseek.com/chat/completions");
    assert.equal((init?.headers as Record<string, string>).Authorization, "Bearer stub");
    const body = JSON.parse(String(init?.body));
    assert.equal(body.model, "configured-deepseek");
    assert.deepEqual(body.response_format, { type: "json_object" });
    assert.deepEqual(JSON.parse(body.messages[1].content), request);
    return Response.json({ choices: [{ message: { content: JSON.stringify({ answers: { match_level__c1: answer } }) } }], usage: { prompt_tokens: 51, completion_tokens: 25 } });
  }) as typeof fetch);
  const result = await client.request(request);
  assert.equal(calls, 1);
  assert.equal(result.inputTokens, 51);
  assert.equal((result.usage as { outputTokens: number }).outputTokens, 25);
  assert.deepEqual(result.answers.match_level__c1, answer);
});

test("ALG-B2 Gemini compatibility is explicit and keeps the historical protocol", async () => {
  const client = calibrationClient({ ORBIT_GEMINI_DECISION_API_KEY: "legacy" }, "gemini", (async (url, init) => {
    assert.match(String(url), /generativelanguage.googleapis.com/u);
    assert.equal((init?.headers as Record<string, string>)["x-goog-api-key"], "legacy");
    assert.equal(JSON.parse(String(init?.body)).model, "gemini-decision-1");
    return Response.json({ answers: { match_level__c1: answer }, usage: { total_input_tokens: 17 } });
  }) as typeof fetch);
  assert.equal(client.model, "gemini-decision-1");
  assert.equal((await client.request(request)).inputTokens, 17);
});

test("ALG-B2 missing DeepSeek key never falls through to Gemini; unsupported providers fail closed", () => {
  assert.throws(() => calibrationClient({ ORBIT_GEMINI_DECISION_API_KEY: "legacy" }), /DEEPSEEK_API_KEY/u);
  assert.throws(() => calibrationClient({}, "other"), /Unknown calibration provider/u);
  assert.equal(calibrationClient({ DEEPSEEK_API_KEY: "stub" }).model, "deepseek-flash");
});

test("ALG-B2 DeepSeek has its own 15 s window and still honors a shorter caller deadline", async () => {
  assert.equal(DEEPSEEK_JUDGMENT_TIMEOUT_MS, 15_000);
  await assert.rejects(requestDecisionsOnce({ ...request, apiKey: "stub", timeoutMs: 5, fetchImplementation: (async (_url, init) => new Promise((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () => reject(Error("aborted")), { once: true });
  })) as typeof fetch }), /timed out/u);
});
