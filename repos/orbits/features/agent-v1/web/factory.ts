/**
 * The graph's web access as the deployment configures it (agent-design AG09): the switch ORBIT_AGENT_WEB, the provider
 * ORBIT_AGENT_WEB_PROVIDER (user decision 2026-12-03: Anthropic Claude Haiku 5.5 with ANTHROPIC_API_KEY by default;
 * DeepSeek with DEEPSEEK_API_KEY only when the value is exactly "deepseek"), the request's web record store and the
 * users' own switches. With the switch off or no key the access is disabled and not one web request is made
 * (features/plans/search/factory.ts does the same for its search). The eval (ORBIT_AGENT_EVAL=1) answers every search
 * and fetch from recorded replays of the DeepSeek endpoints (tests/agent-eval/preload/eval-preload.cjs) and sets
 * ORBIT_AGENT_WEB_PROVIDER=deepseek for that; an unrecorded call is refused there, so nothing reaches DeepSeek.
 */
import type { FeatureMode } from "../../../shared/config/feature-mode";
import { configuredWebEvidenceStore } from "./evidence";
import type { AgentWebAccess } from "./service";
import { configuredWebSettings, webSwitchOn } from "./settings";
import type { WebProvider } from "./tool-types";

export function webProvider(env: Record<string, string | undefined> = process.env): WebProvider {
  return env.ORBIT_AGENT_WEB_PROVIDER?.trim().toLowerCase() === "deepseek" ? "deepseek" : "anthropic";
}

export function configuredWebAccess(mode: FeatureMode, fetchImplementation?: typeof fetch, env: Record<string, string | undefined> = process.env): AgentWebAccess {
  const provider = webProvider(env);
  const apiKey = (provider === "deepseek" ? env.DEEPSEEK_API_KEY : env.ANTHROPIC_API_KEY)?.trim() || null;
  return {
    apiKey,
    enabled: webSwitchOn(env) && Boolean(apiKey),
    provider,
    ...(fetchImplementation ? { fetchImplementation } : {}),
    settings: configuredWebSettings(mode),
    store: configuredWebEvidenceStore(mode),
  };
}
