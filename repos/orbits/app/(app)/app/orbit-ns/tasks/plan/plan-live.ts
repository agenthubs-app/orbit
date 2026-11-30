"use client";

// Task › プラン · 新风格（NSW4-E part 2）的数据：与旧 PlanOverview / plan-slot 同一套接口（/api/agent/plans/v2/summary、/v2/<id>、/v2、/intakes），
// 写入同一套（pending dismiss / accept、steps complete、home actions done、manual-edit、achieve、goal PATCH、reviews、open）。
// 页面只画 NsPlanVM（plan-vm.ts）；计划内容、分数、候补都是服务端给的，界面不推断。
import { useCallback, useEffect, useMemo, useState } from "react";

import type { OrbitLanguage } from "../../../../../../shared/contract/language";
import type { PlanGoalListItem, PlanGoalListResponse, PlanHomeAction, PlanIntakeListResponse, PlanPrepCardView, PlanV2Detail, PlanV2SummaryResponse } from "../../../../../../shared/contract/plan-v2";
import { planTypeHref } from "../../../../../../shared/compute/plan-href";
import { planApi } from "../../../orbit-2026/plan/plan-api";
import { currentStepIndex, prepLines } from "../../../orbit-2026/plan/home-v3-model";
import { typeCards } from "../../../orbit-2026/plan/overview-model";
import { useSavedPlanGoalAnswer } from "../../../orbit-2026/plan/saved-goal";
import { pickActiveV2Plan } from "../../../orbit-2026/plan/plan-model";
import { v2Path } from "../../../orbit-2026/plan/plan-v2-actions";
import { useAreaChanges } from "../../../orbit-change-watch";
import type { NsMsg, NsText } from "../../ns-text";
import { useNsTaskChrome, type NsTaskChrome } from "../tasks-live";
import { PX, monthText, type NsPlanAction, type NsPlanAward, type NsPlanBody, type NsPlanDecision, type NsPlanPrep, type NsPlanTypeRow, type NsPlanVM } from "./plan-vm";

const md = (iso: string) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? "" : `${d.getMonth() + 1}/${d.getDate()}`; };
const mdDay = (day: string) => { const m = /^(\d{4})-(\d{2})-(\d{2})/u.exec(day); return m ? `${Number(m[2])}/${m[3]}` : ""; };
const W: readonly NsText[] = [
  { ja: "日", zh: "日", en: "Sun" }, { ja: "月", zh: "一", en: "Mon" }, { ja: "火", zh: "二", en: "Tue" }, { ja: "水", zh: "三", en: "Wed" },
  { ja: "木", zh: "四", en: "Thu" }, { ja: "金", zh: "五", en: "Fri" }, { ja: "土", zh: "六", en: "Sat" },
];
const DAY_TIME: NsText = { ja: "{m}/{d}（{w}）{time}", zh: "{m}/{d}（周{w}）{time}", en: "{w} {m}/{d} {time}" };
const pad = (n: number) => String(n).padStart(2, "0");
const isTodayDay = (day: string) => { const n = new Date(); return day.slice(0, 10) === `${n.getFullYear()}-${pad(n.getMonth() + 1)}-${pad(n.getDate())}`; };

const PREP_LABEL: Record<string, NsText> = {
  who: { ja: "どんな人", zh: "对方是谁", en: "Who" },
  met: { ja: "知り合い方", zh: "怎么认识", en: "How you met" },
  last_contact: { ja: "前回の連絡", zh: "上次联系", en: "Last contact" },
  common: { ja: "共通点", zh: "共同点", en: "In common" },
  when_where: { ja: "日時と場所", zh: "时间地点", en: "When & where" },
  about: { ja: "どんな会", zh: "活动内容", en: "About" },
  plan_fit: { ja: "プランとの関係", zh: "和计划的关系", en: "Plan fit" },
};
const MEMO_LABEL: NsText = { ja: "あなたのメモ", zh: "你的笔记", en: "Your note" };
const MEMO_NOTE: NsText = { ja: "· {d} のメモ", zh: "· {d} 的笔记", en: "· note from {d}" };

function prepOf(action: PlanHomeAction, prep: PlanPrepCardView): NsPlanPrep {
  const rows = prepLines(prep).map((line) => line.kind === "row"
    ? { label: PREP_LABEL[line.row.key] ?? PREP_LABEL.who!, value: line.row.value }
    : { label: MEMO_LABEL, value: `「${line.fact.text}」`, note: line.fact.date ? { t: MEMO_NOTE, p: { d: mdDay(line.fact.date) } } : undefined });
  return { actionKey: action.actionKey, contactId: action.contactId, draft: { marks: prep.draft.refs.map((r) => ({ end: r.end, start: r.start })), text: prep.draft.text }, hook: prep.hook, name: action.title, rows, sub: action.meta };
}

function actionOf(detail: PlanV2Detail, action: PlanHomeAction, stepIndex: number): NsPlanAction {
  const early: NsMsg | null = action.stepNumber > stepIndex + 1 ? { t: PX.early, p: { n: action.stepNumber } } : null;
  if (action.kind === "event") {
    const ev = detail.recommendedEvents?.find((e) => e.eventId === action.eventId) ?? null;
    const d = ev ? new Date(ev.startsAt) : null;
    const ok = d && !Number.isNaN(d.getTime());
    const when: NsMsg | null = ok ? { t: DAY_TIME, p: { d: d!.getDate(), m: d!.getMonth() + 1, time: `${d!.getHours()}:${pad(d!.getMinutes())}`, w: W[d!.getDay()]! } } : null;
    const real = action.eventId && !action.eventId.startsWith("assessment:") ? action.eventId : null;
    return {
      eventHref: real ? `/app/events/${encodeURIComponent(real)}/prep` : null, key: action.actionKey, kind: "event",
      lead: ok ? { d: String(d!.getDate()), kind: "date", m: monthText(d!.getMonth() + 1) } : { kind: "av", t: action.avatar },
      prep: null, sub: { j: ([when, action.meta, early] as (NsMsg | null)[]).filter((x): x is NsMsg => Boolean(x)) }, title: action.title,
    };
  }
  return {
    eventHref: null, key: action.actionKey, kind: "contact", lead: { kind: "av", seed: action.contactId, t: action.avatar },
    prep: action.prep ? prepOf(action, action.prep) : null, sub: { j: ([action.meta, early] as (NsMsg | null)[]).filter((x): x is NsMsg => Boolean(x)) }, title: action.title,
  };
}

/** PlanV2Detail（+ 目标列表）→ プラン 页身。 */
export function nsPlanBody(detail: PlanV2Detail, goals: readonly PlanGoalListItem[]): NsPlanBody {
  const stepIndex = currentStepIndex(detail);
  const step = detail.content.steps[stepIndex];
  const total = detail.content.personTypes.reduce((s, t) => s + t.allocation, 0) + detail.content.event.allocation;
  const pct = (v: number) => (total > 0 ? Math.max(0, Math.min(100, (v / total) * 100)) : 0);
  const cards = typeCards(detail);
  const seatOf = (key: string) => detail.home?.seats?.find((s) => s.typeKey === key) ?? null;
  const types: NsPlanTypeRow[] = cards.map((card) => {
    const tt = card.type;
    const talked = Math.min(tt.targetCount, seatOf(tt.key)?.people.length ?? card.met);
    const per = Math.round(tt.allocation / Math.max(1, tt.targetCount));
    const stepN = card.steps[0];
    return {
      allocation: tt.allocation, earned: card.earned + card.overflow, itemId: tt.itemId, letter: card.letter, name: tt.shortLabel,
      seats: tt.skipped ? "k".repeat(tt.targetCount) : "f".repeat(talked) + "o".repeat(Math.max(0, tt.targetCount - talked)),
      seatsText: tt.skipped ? PX.skippedFull : { t: PX.seatsN, p: { m: tt.targetCount, n: talked, p: per } },
      sub: stepN ? { j: [`Step ${stepN}`, tt.roleSituation] } : tt.roleSituation,
    };
  });
  const live = types.filter((_, i) => !cards[i]!.type.skipped);
  const found = live.reduce((s, r) => s + (r.seats.match(/f/gu)?.length ?? 0), 0);
  const need = cards.filter((c) => !c.type.skipped).reduce((s, c) => s + c.type.targetCount, 0);
  const home = detail.home ?? null;
  const actions = home?.state === "ready" ? home.actions.slice(0, 3).map((a) => actionOf(detail, a, stepIndex)) : [];
  const typeName = (itemId: string | null) => detail.content.personTypes.find((t) => t.itemId === itemId)?.shortLabel ?? "";
  const decisions: NsPlanDecision[] = [];
  for (const item of detail.pending ?? []) {
    if (item.kind === "candidate") {
      decisions.push({ href: item.itemId ? planTypeHref("web", detail.planId, item.itemId) : null, icon: "card", id: item.id, kind: "candidate", no: PX.remove,
        src: { t: PX.srcCandidate, p: { d: md(item.createdAt) } }, sub: [item.organization, item.role].filter(Boolean).join(" · "),
        title: { t: PX.candTitle, p: { name: item.detail ?? "", type: item.title } }, yes: PX.shortlist });
    } else if (item.kind === "memo_coverage") {
      const n = item.answered?.length ?? 0;
      const name = item.contactId && item.detail ? item.detail : null;
      const qs = detail.content.personTypes.find((t) => t.itemId === item.itemId)?.questions ?? [];
      decisions.push({ icon: "note", id: item.id, kind: "memo", manualQuestions: item.manual ? qs : null, no: PX.noAward,
        src: { t: PX.srcMemo, p: { d: md(item.createdAt) } }, sub: item.points ? { t: PX.plusPts, p: { n: item.points } } : typeName(item.itemId),
        title: item.manual ? PX.memoManual : name ? { t: PX.memoTitle, p: { n, name } } : { t: PX.memoTitleBare, p: { n } }, yes: PX.award });
    }
  }
  for (const s of detail.stepSuggestions ?? []) {
    const i = detail.content.steps.findIndex((x) => x.key === s.stepKey);
    const st = detail.content.steps[i];
    if (!st || st.completedAt) continue;
    decisions.push({ icon: "flag", id: `step:${detail.planId}:${st.key}`, kind: "step", no: PX.notYet, src: { t: PX.srcStep, p: { n: i + 1 } }, stepKey: st.key, sub: st.doneCriteria, title: { t: PX.stepTitle, p: { title: st.title } }, yes: PX.done });
  }
  const active = goals.filter((g) => g.status === "active");
  const list = active.length ? active : [{ goal: detail.goal, goalKind: detail.goalKind, planId: detail.planId, status: "active" as const, talkedPeople: 0, total: detail.score.total }];
  const history: NsPlanAward[] = (detail.recentAwards ?? []).map((a) => ({
    at: md(a.at), key: a.awardLogId, label: a.shortLabel,
    points: a.basis === "skip" ? PX.skippedFull : `+${a.points}`,
    who: a.contactName ?? a.eventTitle ?? "",
  }));
  return {
    actions, actionsState: !home ? "none" : home.state, bar: { k: pct(detail.score.skipped), t: Math.min(pct(detail.score.talked), 100 - pct(detail.score.skipped)) },
    confirmedOn: null, criteria: step?.doneCriteria ?? "", decisions, found,
    fresh: detail.score.total === 0 && isTodayDay(detail.startsOn), goal: detail.goal, goalCount: list.length, goalIndex: Math.max(0, list.findIndex((g) => g.planId === detail.planId)) + 1, goalKind: detail.goalKind,
    goalNote: detail.goalNote ?? null,
    goals: { achieved: goals.filter((g) => g.status === "achieved").map((g) => ({ current: false, goal: g.goal, planId: g.planId, total: g.total })), active: list.map((g) => ({ current: g.planId === detail.planId, goal: g.goal, planId: g.planId, total: g.planId === detail.planId ? detail.score.total : g.total })) },
    history, need, noPeople: home?.state === "ready" && !home.actions.some((a) => a.kind === "contact"),
    planId: detail.planId, quota: { activeGoals: detail.quota.activeGoals, activeLimit: detail.quota.activeGoalLimit, manual: detail.quota.manualEditAvailable, reviewLeft: detail.quota.reviewLeftThisMonth, reviewLimit: detail.quota.reviewMonthlyLimit },
    revision: detail.revision, score: detail.score.total, since: detail.sinceConfirmed ? { events: detail.sinceConfirmed.events, steps: detail.sinceConfirmed.stepsDone, talked: detail.sinceConfirmed.talkedPeople } : null,
    startsOn: detail.startsOn, stepCount: detail.content.steps.length, stepIndex, stepTitle: step?.title ?? "",
    talkedPeople: goals.find((g) => g.planId === detail.planId)?.talkedPeople ?? null, todayDelta: detail.score.todayDelta, total, types,
  };
}

export interface NsPlanLive { vm: NsPlanVM; chrome: NsTaskChrome; detail: PlanV2Detail | null; reload: () => Promise<void>; language: OrbitLanguage }

/** `planId` = ?plan=（目标切换后带上）；没有 = 最近打开的目标（同 plan-slot chooseActive）。 */
export function useNsPlanLive(planId: string | null, language: OrbitLanguage): NsPlanLive {
  const chrome = useNsTaskChrome();
  const [state, setState] = useState<{ kind: "loading" | "error" | "none" | "plan"; detail: PlanV2Detail | null; goals: readonly PlanGoalListItem[]; intakes: PlanIntakeListResponse | null }>({ detail: null, goals: [], intakes: null, kind: "loading" });
  const saved = useSavedPlanGoalAnswer(state.kind === "none");
  const reload = useCallback(async () => {
    const summary = await planApi<PlanV2SummaryResponse>("/v2/summary", { language });
    if (!summary.ok) { setState((s) => ({ ...s, kind: s.detail ? s.kind : "error" })); return; }
    const asked = planId ? summary.data.goals.find((g) => g.planId === planId && g.status === "active") : null;
    const active = asked ? { planId: asked.planId } : pickActiveV2Plan(summary.data);
    if (!active) {
      const intakes = await planApi<PlanIntakeListResponse>("/intakes", { language });
      setState({ detail: null, goals: summary.data.goals, intakes: intakes.ok ? intakes.data : null, kind: "none" });
      return;
    }
    const [detail, list] = await Promise.all([planApi<PlanV2Detail>(v2Path(active.planId), { language }), planApi<PlanGoalListResponse>("/v2", { language })]);
    if (!detail.ok) { setState((s) => ({ ...s, kind: s.detail ? s.kind : "error" })); return; }
    setState({ detail: detail.data, goals: list.ok ? list.data.goals : summary.data.goals, intakes: null, kind: "plan" });
  }, [planId, language]);
  useEffect(() => { void reload(); }, [reload]);
  useAreaChanges(["tasks"], () => { void reload(); });
  const side = chrome.side;
  const vm = useMemo((): NsPlanVM => ({
    designOnly: false,
    none: state.kind === "none" ? { activeLimit: state.intakes?.activeGoalLimit ?? 2, newGoalsLeft: state.intakes?.newGoalsLeftThisMonth ?? null, savedGoal: saved?.text ?? null } : null,
    plan: state.kind === "plan" && state.detail ? nsPlanBody(state.detail, state.goals) : null,
    side: side ? { head: side.head, openTotal: side.openTotal } : null,
    state: state.kind,
  }), [state, saved, side]);
  return { chrome, detail: state.detail, language, reload, vm };
}
