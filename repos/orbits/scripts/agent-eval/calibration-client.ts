/**
 * Calibration uses the product's judgment client: Gemini Decision (user decision 2026-12-03 — the judgment model is
 * Gemini Decision, never replaced; the DeepSeek judgment client of ALG-B was removed). `--provider` stays for the
 * command line, and only "gemini" is accepted.
 */
import { JUDGMENT_MODEL, requestDecisions, type DecisionRequest } from "../../features/agent-v1/judgment/gemini-decision";

export function calibrationClient(env: Record<string, string | undefined>, provider = "gemini", fetchImplementation?: typeof fetch) {
  if (provider !== "gemini") throw new Error(`Unknown calibration provider: ${provider} (the judgment model is Gemini Decision only)`);
  const apiKey = env.ORBIT_GEMINI_DECISION_API_KEY?.trim();
  if (!apiKey) throw new Error("ORBIT_GEMINI_DECISION_API_KEY is not set; nothing was sent.");
  return {
    model: JUDGMENT_MODEL,
    provider,
    request: (request: Omit<DecisionRequest, "apiKey" | "fetchImplementation">) => requestDecisions({ ...request, apiKey, fetchImplementation }),
  };
}
