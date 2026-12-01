import { evalSetting } from "../observability/trace";

/**
 * ORBIT_AGENT_ENGINE — which engine runs a turn (tool-use rewrite, r0, 2026-12-01):
 * - legacy (default): understand → route → functions / resolve / probe / propose / clarify / answer (graph/build.ts);
 * - tools: one model loop that calls code functions (tools/loop.ts); intake, session store, cards, executor, receipts,
 *   delivery format, usage meter and the HTTP entry stay the same.
 * Under ORBIT_AGENT_EVAL the eval hook's setting `engine` overrides the variable.
 */
export type AgentEngine = "legacy" | "tools";

export function agentEngine(env: Record<string, string | undefined> = process.env): AgentEngine {
  const override = evalSetting("engine");
  const value = (typeof override === "string" ? override : env.ORBIT_AGENT_ENGINE)?.trim().toLowerCase();
  return value === "tools" ? "tools" : "legacy";
}
