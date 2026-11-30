import { TIER_LIMITS } from "../../../features/ai-quota/tiers";
import type { NsPlanFixture } from "../../../app/(app)/app/orbit-ns/settings/plan/plan-vm";
import { NS_SETTINGS_DESIGN_ME } from "./settings";

/** settings #7–9; only dynamically loaded behind nsDesignFixtureOn. */
export function nsSettingsPlanFixture(state: string | undefined): NsPlanFixture {
  const resetOn = "2026-11-30T15:00:00.000Z";
  const used = state === "out" ? [64, 30, 0] : [38, 12, 0];
  return { me: NS_SETTINGS_DESIGN_ME, resetOn, usage: state === "fail" ? null : {
    tier: "free", tiers: { free: { ...TIER_LIMITS.free }, pro: { ...TIER_LIMITS.pro } },
    items: (["agent_chat", "card_scan", "plan_new_goal"] as const).map((feature, i) => ({ feature, limit: TIER_LIMITS.free[feature].month ?? 0, period: "month", retryOn: resetOn, unit: feature === "agent_chat" ? "round" : feature === "card_scan" ? "image" : "plan", upgradeLimit: TIER_LIMITS.pro[feature].month ?? null, used: used[i]! })),
  } };
}
