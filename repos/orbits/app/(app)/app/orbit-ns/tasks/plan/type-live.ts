"use client";

// プラン › タイプ詳細 · 新风格的数据：与旧 PlanTypeDetailScreen 同一套接口（GET /v2/<planId>/types/<itemId> + /v2/<planId>）。
import { useCallback, useEffect, useMemo, useState } from "react";

import type { OrbitLanguage } from "../../../../../../shared/contract/language";
import type { PlanPersonTypeDetail, PlanV2Detail } from "../../../../../../shared/contract/plan-v2";
import { planApi } from "../../../orbit-2026/plan/plan-api";
import { sortedCandidates, stepNumbersOf, ringTone } from "../../../orbit-2026/plan/overview-model";
import { enc, v2Path } from "../../../orbit-2026/plan/plan-v2-actions";
import { initials } from "../../../orbit-2026/ui/Basics";
import type { NsMsg, NsText } from "../../ns-text";
import { monthText } from "./plan-vm";
import { TX, type NsPlanTypeVM } from "./type-vm";

const pad = (n: number) => String(n).padStart(2, "0");
const md = (iso: string | null) => { if (!iso) return ""; const d = new Date(iso); return Number.isNaN(d.getTime()) ? "" : `${d.getMonth() + 1}/${d.getDate()}`; };
const W: readonly NsText[] = [
  { ja: "日", zh: "日", en: "Sun" }, { ja: "月", zh: "一", en: "Mon" }, { ja: "火", zh: "二", en: "Tue" }, { ja: "水", zh: "三", en: "Wed" },
  { ja: "木", zh: "四", en: "Thu" }, { ja: "金", zh: "五", en: "Fri" }, { ja: "土", zh: "六", en: "Sat" },
];
const DAY: NsText = { ja: "{m}/{d}（{w}）", zh: "{m}/{d}（周{w}）", en: "{w} {m}/{d}" };
const DAY_TIME: NsText = { ja: "{m}/{d}（{w}）{time}", zh: "{m}/{d}（周{w}）{time}", en: "{w} {m}/{d} {time}" };
const FEE: NsText = { ja: "{n} 円", zh: "{n} 日元", en: "¥{n}" };
const FREE: NsText = { ja: "無料", zh: "免费", en: "Free" };

export function nsPlanTypeVM(d: PlanPersonTypeDetail, plan: PlanV2Detail | null): NsPlanTypeVM {
  const talkedIds = new Set(d.talked.map((x) => x.contactId).filter(Boolean));
  const met = Math.min(d.targetCount, d.metCount);
  const ev = plan?.content.event;
  return {
    allocation: d.allocation,
    candidates: sortedCandidates(d.candidates).map((c) => ({
      company: [c.company, c.role].filter(Boolean).join(" · "), contactId: c.contactId, initial: initials(c.name) || "·", isOrbitUser: c.isOrbitUser,
      lastDate: md(c.lastContactAt) || "—", lastIcon: "clock", lastLabel: TX.lastContact, name: c.name,
      tag: ringTone(c.recommendScore) === "high" ? "goal" : "plain", tagText: ringTone(c.recommendScore) === "high" ? TX.reco : TX.ok, talked: talkedIds.has(c.contactId), why: [c.reason, c.opener].filter(Boolean).join(" · "),
    })),
    designOnly: false, earned: d.earned + d.overflow, eventPer: ev && ev.targetCount > 0 ? Math.round(ev.allocation / ev.targetCount) : 0,
    events: d.events.map((e) => {
      const s = new Date(e.startsAt);
      const ok = !Number.isNaN(s.getTime());
      const fee: NsMsg | null = e.fee === 0 ? FREE : typeof e.fee === "number" ? { t: FEE, p: { n: e.fee.toLocaleString("ja-JP") } } : null;
      const day: NsMsg = ok ? { t: DAY, p: { d: s.getDate(), m: s.getMonth() + 1, w: W[s.getDay()]! } } : "";
      const time = ok ? `${s.getHours()}:${pad(s.getMinutes())}` : "";
      const real = !e.eventId.startsWith("assessment:");
      return {
        d: ok ? String(s.getDate()) : "", day, eventId: e.eventId, href: real ? `/app/events/${enc(e.eventId)}` : e.assessmentHref ?? null, m: ok ? monthText(s.getMonth() + 1) : "",
        tag: e.score.verdict === "recommend" ? "goal" : e.score.verdict === "conditional" ? "ask" : "plain",
        tagText: e.score.verdict === "recommend" ? TX.reco : e.score.verdict === "conditional" ? TX.cond : TX.skipEv,
        time, title: e.title, where: { j: ([e.venue, fee] as (NsMsg | null)[]).filter((x): x is NsMsg => Boolean(x)) },
        whereM: { j: ([ok ? { t: DAY_TIME, p: { d: s.getDate(), m: s.getMonth() + 1, time, w: W[s.getDay()]! } } : null, e.venue, fee] as (NsMsg | null)[]).filter((x): x is NsMsg => Boolean(x)) },
        why: e.fitLabel ?? "",
      };
    }),
    hints: d.recognizeHints.map((value) => ({ label: null, value })),
    itemId: d.itemId, letter: d.letter, met, name: d.shortLabel, next: d.next.points,
    opener: d.opener, openerWhy: null, per: d.unitPoints[0] ?? Math.round(d.allocation / Math.max(1, d.targetCount)), persona: d.persona, planId: d.planId,
    questions: [...d.questions], role: d.roleSituation,
    routes: d.introRoutes.map((r) => ({ contactId: r.viaContactId, initial: initials(r.viaName) || "·", name: r.viaName, why: r.why })),
    seats: d.skipped ? "k".repeat(d.targetCount) : "f".repeat(met) + "o".repeat(Math.max(0, d.targetCount - met)),
    skipped: d.skipped, stepN: plan ? stepNumbersOf(plan.content, d.key)[0] ?? null : null,
    talked: d.talked.map((x) => ({ at: md(x.at), initial: x.name ? initials(x.name) || "·" : "—", key: x.awardLogId, kind: x.basis === "memo" ? TX.memo : x.basis === "self_report" ? TX.self : x.basis === "skip" ? TX.skipKind : TX.talkedKind, name: x.anonymous ? null : x.name, seed: x.contactId })),
    target: d.targetCount, why: d.why, whyBasis: null,
  };
}

export function useNsPlanTypeLive(planId: string, itemId: string, language: OrbitLanguage) {
  const [state, setState] = useState<{ kind: "loading" | "error" | "ready"; detail: PlanPersonTypeDetail | null; plan: PlanV2Detail | null }>({ detail: null, kind: "loading", plan: null });
  const reload = useCallback(async () => {
    const [d, p] = await Promise.all([planApi<PlanPersonTypeDetail>(v2Path(planId, `/types/${enc(itemId)}`), { language }), planApi<PlanV2Detail>(v2Path(planId), { language })]);
    if (!d.ok) { setState((s) => ({ ...s, kind: s.detail ? "ready" : "error" })); return; }
    setState({ detail: d.data, kind: "ready", plan: p.ok ? p.data : null });
  }, [planId, itemId, language]);
  useEffect(() => { void reload(); }, [reload]);
  const vm = useMemo(() => (state.detail ? nsPlanTypeVM(state.detail, state.plan) : null), [state]);
  return { kind: state.kind, reload, vm };
}
