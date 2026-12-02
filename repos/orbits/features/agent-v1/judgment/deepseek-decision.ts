import { JUDGMENT_SYSTEM_PROMPT } from "./prompt";
/** Judgment on the existing DeepSeek JSON client/configuration. No separate key or provider fallback. */
import { deepseekJsonChat, DeepseekJsonChatError } from "../../ai/deepseek-json-chat";
import { mainModelName } from "../models/main";
import { meteredModelCall } from "../models/usage-meter";
import { emitTrace } from "../observability/trace";
import { isQuestionId, JudgmentRequestError, retryableJudgmentFailure, type DecisionAnswer, type DecisionRequest, type DecisionResult } from "./gemini-decision";
import type { JudgmentAccess } from "./ask";

/** Real 35–38-candidate JSON judgments exceeded the old Gemini 3 s window (ALG-B2). Explicit caller deadlines win. */
export const DEEPSEEK_JUDGMENT_TIMEOUT_MS = 15_000;

export function configuredJudgmentAccess(fetchImplementation?: typeof fetch, env: Record<string, string | undefined> = process.env): JudgmentAccess {
  return { apiKey: env.DEEPSEEK_API_KEY?.trim() || null, model: mainModelName(env), ...(fetchImplementation ? { fetchImplementation } : {}) };
}


type Request = DecisionRequest & { model?: string };
const unit = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 1;
function answerOf(raw: unknown, question: Request["questions"][string] | undefined): DecisionAnswer | null {
  if (!raw || typeof raw !== "object") return null;
  const a = raw as DecisionAnswer;
  if (!unit(a.confidence) || (question && question.type !== a.type)) return null;
  if (a.type === "noul") return unit(a.noul) ? { type: a.type, noul: a.noul, confidence: a.confidence } : null;
  if (a.type !== "choice" && a.type !== "score") return null;
  const probabilities = a.probabilities;
  if (!probabilities || typeof probabilities !== "object" || Array.isArray(probabilities) || !Object.values(probabilities).every(unit)) return null;
  if (a.type === "choice") {
    if (!a.choice || (question?.criteria && !Object.hasOwn(question.criteria, a.choice))) return null;
    return { type: a.type, choice: a.choice, confidence: a.confidence, probabilities };
  }
  const levels = Array.isArray(question?.criteria) ? question.criteria.length : null;
  if (typeof a.score !== "number" || !Number.isFinite(a.score) || a.score < 0 || (levels !== null && a.score > levels - 1)) return null;
  if (levels !== null && Array.from({ length: levels }, (_, i) => String(i)).some((key) => !unit(probabilities[key]))) return null;
  if (a.confidence !== 0 && Math.abs(Object.values(probabilities).reduce((n, p) => n + p, 0) - 1) > 0.01) return null;
  return { type: a.type, score: a.score, confidence: a.confidence, probabilities };
}

export async function requestDecisionsOnce(request: Request): Promise<DecisionResult> {
  const ids = Object.keys(request.questions);
  if (!ids.length || ids.some((id) => !isQuestionId(id))) throw new Error("a judgment request needs valid question ids");
  const input = request.input.map((s) => s.trim()).filter(Boolean);
  if (!input.length) throw new Error("a judgment request needs input text");
  const model = request.model ?? mainModelName();
  // Meter failures with a response too; the shared JSON client preserves their usage.
  const outcome = await meteredModelCall({ model, provider: "deepseek" }, async () => {
    try {
      return { result: await deepseekJsonChat({ apiKey: request.apiKey, model, system: JUDGMENT_SYSTEM_PROMPT, user: JSON.stringify({ input, questions: request.questions }), timeoutMs: request.timeoutMs ?? DEEPSEEK_JUDGMENT_TIMEOUT_MS, fetchImplementation: request.fetchImplementation, signal: request.signal, nowMs: request.now }) };
    } catch (error) { return { error }; }
  }, (outcome) => "result" in outcome && outcome.result ? outcome.result.usage : outcome.error instanceof DeepseekJsonChatError ? outcome.error.usage : null);
  if (!("result" in outcome) || !outcome.result) {
    const error = outcome.error;
    if (request.signal?.aborted) throw new JudgmentRequestError("aborted", "The judgment request was stopped.", false);
    if (error instanceof DeepseekJsonChatError) {
      const status = error.message.match(/status (\d+)/u)?.[1];
      throw new JudgmentRequestError(error.code === "PROVIDER_TIMEOUT" ? "timeout" : error.code === "INVALID_OUTPUT" ? "malformed" : error.usage ? "http_error" : "network", error.message, error.usage !== null, status ? Number(status) : null);
    }
    throw new JudgmentRequestError("network", "The judgment request failed.", false);
  }
  const { content, usage } = outcome.result;
  let payload: unknown;
  try { payload = JSON.parse(content); } catch { throw new JudgmentRequestError("malformed", "The judgment response could not be read.", true); }
  const raw = payload && typeof payload === "object" ? (payload as { answers?: unknown }).answers : null;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new JudgmentRequestError("malformed", "The judgment response has no answers.", true);
  const answers: Record<string, DecisionAnswer> = {};
  const malformed: string[] = [];
  for (const [id, value] of Object.entries(raw)) {
    const answer = answerOf(value, request.questions[id]);
    if (answer) answers[id] = answer;
    else malformed.push(id);
  }
  return { answers, malformed, inputTokens: usage.inputTokens, durationMs: usage.latencyMs, usage };
}

export async function requestDecisions(request: Request): Promise<DecisionResult> {
  try { return await requestDecisionsOnce(request); } catch (error) {
    if (!retryableJudgmentFailure(error) || request.signal?.aborted) throw error;
    emitTrace({ attempt: 1, attempts: 2, type: "judgment.attempt_failed", code: (error as JudgmentRequestError).code });
    return requestDecisionsOnce(request);
  }
}
