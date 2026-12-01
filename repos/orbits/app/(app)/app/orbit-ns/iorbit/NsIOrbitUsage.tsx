"use client";

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { usePlanUsage } from "../../orbit-2026/account/PlanSettings";
import { useOrbitLanguage } from "../../orbit-language-context";
import { eventAssessmentAvailabilitySchema } from "../../../../../shared/api-schema/event-assessment";
import { NsSheet, useMobile, useEscape } from "../overlays/ns-overlay";
import { useNsText } from "../ns-ui";
import { IO2 } from "./iorbit-secondary-copy";

import type { NsIOrbitUsageVM } from "./iorbit-vm";

/** Read-only projections of the same plan and assessment meters; opening this never assesses an event. */
export function NsIOrbitUsage({ fixture, anchor, close }: { fixture?: NsIOrbitUsageVM; anchor: RefObject<HTMLSpanElement | null>; close(): void }) {
  const mobile = useMobile();
  const t = useNsText();
  const { language } = useOrbitLanguage();
  const plan = usePlanUsage(fixture ? "free" : null);
  const [assessment, setAssessment] = useState<{ used: number; limit: number; dailyLeft: number; dailyLimit: number | null } | null>(null);
  const pop = useRef<HTMLDivElement>(null);
  useEscape(true, close);
  useEffect(() => {
    if (fixture) return;
    const controller = new AbortController();
    void fetch("/api/events/assessments/availability", { cache: "no-store", credentials: "same-origin", signal: controller.signal })
      .then(async response => {
        const body = await response.json().catch(() => null);
        const result = eventAssessmentAvailabilitySchema.safeParse(body?.data);
        if (!response.ok || !result.success) return;
        const { monthlyLeft, monthlyLimit, dailyLeft, dailyLimit } = result.data;
        if (typeof monthlyLeft !== "number" || typeof monthlyLimit !== "number" || typeof dailyLeft !== "number") return;
        setAssessment({ used: Math.max(0, monthlyLimit - monthlyLeft), limit: monthlyLimit, dailyLeft, dailyLimit: typeof dailyLimit === "number" ? dailyLimit : null });
      }).catch(() => undefined);
    return () => controller.abort();
  }, [fixture]);
  let vm = fixture;
  if (!vm && plan.state === "ready" && assessment) {
    const items = plan.usage.items;
    const chat = items.find(item => item.feature === "agent_chat");
    const scan = items.find(item => item.feature === "card_scan");
    const goal = items.find(item => item.feature === "plan_new_goal");
    const dailyLimit = assessment.dailyLimit ?? plan.usage.tiers[plan.usage.tier]?.event_assessment?.day;
    const timestamp = chat ? Date.parse(chat.retryOn) : NaN;
    if (chat && scan && goal && [chat.limit, scan.limit, goal.limit, assessment.limit].every(limit => Number.isFinite(limit) && limit > 0) && Number.isFinite(timestamp) && typeof dailyLimit === "number") {
      const date = new Intl.DateTimeFormat(language === "ja" ? "ja-JP" : language === "zh" ? "zh-CN" : "en-US", { month: "numeric", day: "numeric", timeZone: "Asia/Tokyo" }).format(new Date(timestamp));
      vm = { reset: { t: IO2.resets, p: { date } }, rows: [
        { key: "agent_chat", label: IO2.chatUsage, used: chat.used, limit: chat.limit },
        { key: "card_scan", label: IO2.scanUsage, used: scan.used, limit: scan.limit },
        { key: "event", label: IO2.eventUsage, used: assessment.used, limit: assessment.limit, note: { t: IO2.dailyUsage, p: { used: Math.max(0, dailyLimit - assessment.dailyLeft), limit: dailyLimit } } },
        { key: "plan_new_goal", label: IO2.goalUsage, used: goal.used, limit: goal.limit, ...(goal.used >= goal.limit ? { note: IO2.limit } : {}) },
      ] };
    }
  }
  const ready = Boolean(vm);
  useLayoutEffect(() => {
    const node = pop.current, button = anchor.current;
    if (!ready || mobile || !node || !button) return;
    const place = () => {
      const frame = (node.offsetParent ?? document.body).getBoundingClientRect();
      const bounds = button.getBoundingClientRect();
      node.style.left = `${Math.round(bounds.left - frame.left)}px`;
      node.style.top = `${Math.round(bounds.bottom - frame.top + 4)}px`;
    };
    place(); window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [ready, mobile, anchor]);
  if (!vm) return null;
  const rows = vm.rows.map(row => {
    const pct = Math.min(100, Math.max(0, Math.round(row.used / Math.max(1, row.limit) * 100)));
    const out = row.used >= row.limit;
    return <div key={row.key} className={mobile ? "mwg-mtr" : "gl-mtr"}><div className="r">{t(row.label)}<em><b>{row.used}</b> / {row.limit}</em></div>
      {mobile ? <div className="b"><u className={out ? "out" : ""} style={{ width: `${pct}%` }} /></div> : <div className="gl-mb"><span className={out ? "out" : ""} style={{ width: `${pct}%` }} /></div>}
      {row.note ? mobile ? <span className="s">{t(row.note)}</span> : <div className="s">{t(row.note)}</div> : null}
    </div>;
  });
  return mobile ? <NsSheet title={t(IO2.monthUsage)} sub={t(vm.reset)} onClose={close} scope="ns-x-mwg" manageFocus><div className="mw-stack l">{rows}</div></NsSheet>
    : <><div className="ovl gl-clear" onClick={close} /><div className="pop gl-quota" ref={pop} data-align="left" role="dialog" aria-label={t(IO2.monthUsage)}><div className="hd"><b>{t(IO2.monthUsage)}</b><span>{t(vm.reset)}</span></div>{rows}</div></>;
}
