/** Calibration uses the product's DeepSeek adapter by default; Gemini is opt-in for historical runs. */
import { requestDecisions as deepseekDecisions } from "../../features/agent-v1/judgment/deepseek-decision";
import { JUDGMENT_MODEL, requestDecisions as geminiDecisions, type DecisionRequest } from "../../features/agent-v1/judgment/gemini-decision";
import { mainModelName } from "../../features/agent-v1/models/main";

export function calibrationClient(env: Record<string, string | undefined>, provider = "deepseek", fetchImplementation?: typeof fetch) {
  if (provider !== "deepseek" && provider !== "gemini") throw new Error(`Unknown calibration provider: ${provider}`);
  const keyName = provider === "deepseek" ? "DEEPSEEK_API_KEY" : "ORBIT_GEMINI_DECISION_API_KEY";
  const apiKey = env[keyName]?.trim();
  if (!apiKey) throw new Error(`${keyName} is not set; nothing was sent.`);
  const model = provider === "deepseek" ? mainModelName(env) : JUDGMENT_MODEL;
  return {
    model,
    provider,
    request: (request: Omit<DecisionRequest, "apiKey" | "fetchImplementation">) => {
      const input = { ...request, apiKey, fetchImplementation };
      return provider === "deepseek" ? deepseekDecisions({ ...input, model }) : geminiDecisions(input);
    },
  };
}
