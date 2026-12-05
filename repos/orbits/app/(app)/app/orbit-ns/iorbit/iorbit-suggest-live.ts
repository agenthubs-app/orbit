"use client";

// iOrbit 新会话首屏的建议叠放（12-05，iorbit-new-style-proposal.html 画板 5–12 上方字段表）：四种卡、顺序固定、不由 AI 生成。
//   1 連絡     = 人脈「要フォロー」页签人数      /api/contacts/summary 的 tabCounts.needsFollowUp（与人脈 / ホーム 同一份缓存）
//   2 次の行動 = タスク 未完了数                 /api/tasks/page?status=open 的 counts.open
//   3 イベント = 探す 今后开催的件数（すべて）    /api/events/discover?period=upcoming&sort=date 的 total（与ホーム 同一份缓存）
//   4 プラン   = 还没有进行中的プラン时才出现     /api/agent/plans/v2/summary（pickActiveV2Plan）
// 计数为 0 → 那张不出现；计数读不到 → 卡照常、说明不画；プラン 读不到 → 不出现（条件无法确认）。全部读完之前返回 null（不画，避免跳动）。
import { useEffect, useState } from "react";
import { z } from "zod";

import { contactCardSummarySchema } from "../../../../../shared/api-schema/contact-card-page";
import { eventDiscoverResponseSchema } from "../../../../../shared/api-schema/event-discover";
import type { PlanV2SummaryResponse } from "../../../../../shared/contract/plan-v2";
import { useHomeResource, type HomeResource } from "../../orbit-2026/home/use-home-resource";
import { planApi } from "../../orbit-2026/plan/plan-api";
import { pickActiveV2Plan } from "../../orbit-2026/plan/plan-model";
import { useOrbitLanguage } from "../../orbit-language-context";
import type { NsIOrbitSuggestion } from "./NsIOrbitScreen";

const openTasksSchema = z.object({ counts: z.object({ open: z.number().int().nonnegative() }) }).passthrough();
const DISCOVER_PATH = "/api/events/discover?period=upcoming&sort=date";
const TASKS_PATH = "/api/tasks/page?status=open&scope=all&limit=1";

const countOf = <T>(r: HomeResource<T>, pick: (data: T) => number | undefined): number | null | "loading" =>
  r.kind === "loading" ? "loading" : r.kind === "error" ? null : pick(r.data) ?? null;

/** 只组装卡片，可单测。 */
export function iorbitSuggestions(follow: number | null, tasks: number | null, events: number | null, hasPlan: boolean | null): NsIOrbitSuggestion[] {
  const out: NsIOrbitSuggestion[] = [];
  if (follow === null || follow > 0) out.push({ key: "follow", n: follow });
  if (tasks === null || tasks > 0) out.push({ key: "tasks", n: tasks });
  if (events === null || events > 0) out.push({ key: "events", n: events });
  if (hasPlan === false) out.push({ key: "plan", n: null });
  return out;
}

export function useNsIOrbitSuggestions(enabled: boolean): NsIOrbitSuggestion[] | null {
  const { language } = useOrbitLanguage();
  const summary = useHomeResource("/api/contacts/summary", contactCardSummarySchema);
  const discover = useHomeResource(DISCOVER_PATH, eventDiscoverResponseSchema);
  const tasks = useHomeResource(TASKS_PATH, openTasksSchema);
  const [plan, setPlan] = useState<boolean | null | "loading">("loading");
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    void planApi<PlanV2SummaryResponse>("/v2/summary", { language }).then((r) => { if (live) setPlan(r.ok ? Boolean(pickActiveV2Plan(r.data)) : null); });
    return () => { live = false; };
  }, [enabled, language]);
  const follow = countOf(summary, (d) => d.tabCounts?.needsFollowUp);
  const open = countOf(tasks, (d) => d.counts.open);
  const upcoming = countOf(discover, (d) => d.total);
  if (!enabled || follow === "loading" || open === "loading" || upcoming === "loading" || plan === "loading") return null;
  return iorbitSuggestions(follow, open, upcoming, plan);
}
