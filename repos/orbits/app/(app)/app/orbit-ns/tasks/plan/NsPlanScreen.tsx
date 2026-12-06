"use client";

// Task › プラン · 新风格（NSW4-E part 2）。DOM 与类名逐段照抄设计稿：
//   电脑 docs/designs/redesign-2026-10/new-style/ja-web-desktop_2026-11-29/task-detail-new-style.html 的 PG('plan') / TB.plan / PROG / TODO3 / SEATS_CARD /
//     PLAN_RIGHT / プラン · まだない，浮层 連絡の準備（drw w）/ 目標の切替（pop）/ 目標を編集・方案を見直す（mdl）/ 見直しを使い切った・目標を達成した（mdl s）
//   手机 ja-web-mobile_2026-11-30/task-detail-mobile.html 的 PAGE('plan') / TB.plan / SC / TODO3 / PDEC / SEATS_CARD / HOW / まだない，
//     連絡の準備・目標を編集（整页 FULL + BAR）/ 目標の切替・方案を見直す・見直しを使い切った・目標を達成した（SHEET）
// 数据：plan-live.ts（与旧 PlanOverview 同一套接口与写入）。プランを作る（?new=1 与 /app/plans/flow）本批仍是旧页面。
import type { LocalizedFixture } from "../../../../../../shared/mock/ns-design/fixture-locales";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";

import type { OrbitLanguage } from "../../../../../../shared/contract/language";
import type { PlanCommandResult, PlanDraftView, PlanGoalEditResult, PlanHomeView, PlanLegacyListResponse, PlanPendingDecisionResult, PlanReviewView, PlanGoalKind } from "../../../../../../shared/contract/plan-v2";
import { PLAN_GOAL_KIND_COPY } from "../../../../../../shared/compute/plan-template-copy";
import { planDoneHref, planDraftEditHref, planLegacyHref, planNewGoalHref, planReviewHref, planTaskSegmentHref, planTypeHref } from "../../../../../../shared/compute/plan-href";
import { useOrbitLanguage } from "../../../orbit-language-context";
import { newActionKey, planApi } from "../../../orbit-2026/plan/plan-api";
import { joinGoalAmount, splitGoalAmount } from "../../../orbit-2026/plan/review-model";
import { enc, v2Path } from "../../../orbit-2026/plan/plan-v2-actions";
import { useDismiss, usePlace } from "../../network/NsNetworkFilters";
import { NsShell } from "../../NsShell";
import { NsBone } from "../../ns-loading";
import { NsCountSkeleton } from "../../ns-count-skeleton";
import { Av } from "../../ns-avatar";
import { NsT, useNsText, type NsMsg, type NsTextFn } from "../../ns-ui";
import { useEscape, useMobile } from "../../overlays/ns-overlay";
import { I, NsInputOverlay, NsTaskHeadD, NsTaskTopM, TASK_RCOL, go } from "../task-frame";
import { OX } from "./plan-overlay-copy";
import { useNsPlanLive } from "./plan-live";
import { PX, PX_FLOW, PX_SAMPLE_CRIT, PX_SAMPLE_STEP, PX_SAMPLE_TYPES, typeIcon, type NsPlanAction, type NsPlanBody, type NsPlanDecision, type NsPlanLead, type NsPlanOverlay, type NsPlanPrep, type NsPlanVM } from "./plan-vm";

type T = NsTextFn;
const pct = (v: number) => `${Math.round(v * 100) / 100}%`;
/** 盖在设计稿 .sel 上的原生选择器（透明，接收点击 / 键盘）。 */
const HIDDEN_IN: CSSProperties = { position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0, cursor: "pointer" };
const off = (d: boolean): CSSProperties | undefined => (d ? { opacity: 0.5, pointerEvents: "none" } : undefined);

/** 设计稿示例的浮层状态（门禁）：编辑弹窗里的输入。 */
export interface NsPlanFixtureEdit { goal: string; amount: string; note: string; /** 改前的金额（「3 億円 → 5 億円」）。 */ was: string }

export function NsPlanScreen({ fixture, overlay = null, fixtureEdit, planId = null }: { fixture?: LocalizedFixture<NsPlanVM>; overlay?: NsPlanOverlay; fixtureEdit?: NsPlanFixtureEdit; planId?: string | null }) {
  const { language } = useOrbitLanguage();
  if (fixture && language !== "ja") fixture = fixture.locales?.[language] ?? fixture;
  if (fixture) return <NsPlanView vm={fixture} live={null} initialOverlay={overlay} fixtureEdit={fixtureEdit} />;
  return <NsPlanLiveScreen planId={planId} />;
}

function NsPlanLiveScreen({ planId }: { planId: string | null }) {
  const { language } = useOrbitLanguage();
  const live = useNsPlanLive(planId, language as OrbitLanguage);
  (require("../../../../../rum/content-ready") as typeof import("../../../../../rum/content-ready")).useContentReady("/app/tasks?tab=plan", live.vm.state === "plan" || live.vm.state === "none" ? live.vm : null);
  return <NsPlanView vm={live.vm} live={live} initialOverlay={null} />;
}

type Live = ReturnType<typeof useNsPlanLive>;
interface Toast { text: NsMsg; undo?: () => void }

function PlanDecisionLoading({ mobile = false }: { mobile?: boolean }) {
  const t = useNsText();
  return <div className="card" aria-busy="true"><div className="ch"><b>{t(PX.decisions)}</b><span className="cnt3"><NsCountSkeleton loading sample="00" /></span><span className="sp" /></div>
    {mobile ? <div className="mw-row"><span className="mw-ic acc"><I n="sparkle" /></span><div className="m"><b><NsBone w="80%" h={14} /></b><div className="s"><span><NsBone w="8em" h={12} /></span></div></div><span className="r"><span className="btn3 xs"><NsBone w={72} h={12} /></span></span></div>
      : <div className="tk2-dq"><span className="src"><I n="sparkle" /><NsBone w="6em" h={10} /></span><b><NsBone w="80%" h={14} /></b><div className="r"><NsBone w="8em" h={12} /><span className="sp" /><span className="btn3 xs"><NsBone w={40} h={12} /></span><span className="btn3 xs p"><NsBone w={72} h={12} /></span></div></div>}
  </div>;
}

/** Reusable by the route fallback; one typical conditional decision card. */
export function NsTaskPlanLoading() {
  return <NsShell active="task" mainStyle={TASK_RCOL} rootClass="ns-x-task ns-x-mwt2" mobileTop={false}
    main={<><NsTaskHeadD tab="plan" head={null} openTotal={null} /><div className="grid"><div className="col" /><div className="col"><PlanDecisionLoading /></div></div></>}
    mobile={<><NsTaskTopM tab="plan" /><PlanDecisionLoading mobile /></>} />;
}

// ——— 小模板 ———
const Lead = ({ l, m }: { l: NsPlanLead; m: boolean }) => {
  const t = useNsText();
  if (l.kind === "date") return m ? <span className="mw-cal"><small>{t(l.m)}</small><b>{l.d}</b></span> : <i className="tk2-dt"><small>{t(l.m)}</small><b>{l.d}</b></i>;
  if (l.kind === "lt") return <i className="tk2-lt">{l.letter}</i>;
  return <Av cls="avM m" t={l.t} seed={l.seed} />;
};
const Seats = ({ s, m }: { s: string; m: boolean }) => m
  ? <span className="mw-seats i">{[...s].map((c, i) => <u key={i} className={c === "f" ? "a" : c === "k" ? "x" : ""} />)}</span>
  : <span className="tk2-seats">{[...s].map((c, i) => <i key={i} className={c === "f" ? "f" : c === "k" ? "k" : ""} />)}</span>;
const PbD = ({ p, s = false }: { p: number; s?: boolean }) => <span className={`tk3-pb${s ? " s" : ""}`}><i style={{ width: `${p}%` }} /></span>;
const PbM = ({ p }: { p: number }) => <span className="mw-pb " style={{ "--p": `${p}%` } as CSSProperties}><i /></span>;
const Pips = ({ n, on }: { n: number; on: number }) => <span className="mw-pips">{Array.from({ length: n }, (_, i) => <i key={i} className={i < on ? "on" : ""} />)}</span>;
const Qc = ({ n, used, children }: { n: number; used: number; children?: ReactNode }) => <span className="tk2-qc">{Array.from({ length: n }, (_, i) => <i key={i} className={i < used ? "u" : ""} />)}{children}</span>;
const scorePct = (b: NsPlanBody) => (b.total > 0 ? Math.max(0, Math.min(100, Math.round((b.score / b.total) * 100))) : 0);
/** 下划线（出处）：draft.marks 的范围画 tk2-ul（电脑）/ u（手机）。 */
function Marked({ text, marks, m }: { text: string; marks: readonly { start: number; end: number }[]; m: boolean }) {
  const out: ReactNode[] = [];
  let at = 0;
  [...marks].sort((a, b) => a.start - b.start).forEach((mk, i) => {
    if (mk.start < at || mk.end > text.length) return;
    if (mk.start > at) out.push(text.slice(at, mk.start));
    out.push(m ? <u key={i}>{text.slice(mk.start, mk.end)}</u> : <span key={i} className="tk2-ul">{text.slice(mk.start, mk.end)}</span>);
    at = mk.end;
  });
  if (at < text.length) out.push(text.slice(at));
  return <>{out}</>;
}
const md = (day: string) => { const m = /^(\d{4})-(\d{2})-(\d{2})/u.exec(day); return m ? `${Number(m[2])}/${m[3]}` : day; };

function NsPlanView({ vm, live, initialOverlay, fixtureEdit }: { vm: NsPlanVM; live: Live | null; initialOverlay: NsPlanOverlay; fixtureEdit?: NsPlanFixtureEdit }) {
  const t = useNsText();
  const router = useRouter();
  const mobile = useMobile();
  const lang = (useOrbitLanguage().language ?? "ja") as OrbitLanguage;
  const [overlay, setOverlay] = useState<NsPlanOverlay>(initialOverlay);
  const [prepKey, setPrepKey] = useState<string | null>(initialOverlay === "prep" ? vm.plan?.actions.find((a) => a.prep)?.key ?? null : null);
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [legacy, setLegacy] = useState<{ planId: string }[] | null>(vm.legacy ? [{ planId: "" }] : null);
  const [ticks, setTicks] = useState<Record<string, number[]>>({});
  const timer = useRef<number | null>(null);
  const anchor = useRef<HTMLSpanElement>(null);
  const moreRef = useRef<HTMLSpanElement>(null);
  const histRef = useRef<HTMLAnchorElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const b = vm.plan;
  const edit = useEditForm(b, overlay === "edit", fixtureEdit);
  const close = useCallback(() => { setOverlay(null); setPrepKey(null); }, []);
  useEscape(overlay !== null && overlay !== "switch" && overlay !== "history", close, busy !== null);
  const popOpen = (overlay === "switch" || overlay === "history") && !mobile;
  usePlace(popOpen, overlay === "history" ? histRef : anchor, pop);
  useDismiss(popOpen, close, [pop, anchor, histRef, moreRef]);
  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current); }, []);
  const showToast = (next: Toast) => { if (timer.current) window.clearTimeout(timer.current); setToast(next); timer.current = window.setTimeout(() => setToast(null), 5000); };
  // 以前のプラン：打开目标菜单时才读（同旧 GoalSwitcher）。
  useEffect(() => {
    if (overlay !== "switch" || !live || legacy) return;
    let alive = true;
    void planApi<PlanLegacyListResponse>("/legacy", { language: lang }).then((r) => { if (alive) setLegacy(r.ok ? r.data.plans.map((p) => ({ planId: p.planId })) : []); });
    return () => { alive = false; };
  }, [overlay, live, legacy, lang]);

  const write = async <R,>(name: string, path: string, body: Record<string, unknown> = {}, method: "POST" | "DELETE" | "PATCH" = "POST") => {
    if (!live || busy) return null;
    setBusy(name);
    const r = await planApi<R>(path, { body: { ...body, idempotencyKey: newActionKey() }, language: lang, method });
    setBusy(null);
    if (r.ok === false) {
      if (r.error.reason === "PENDING_DECIDED") { void live.reload(); return null; }
      showToast({ text: OX.saveFailed });
      return null;
    }
    return r.data;
  };
  const decide = async (d: NsPlanDecision, yes: boolean) => {
    if (!b) return;
    if (d.kind === "candidate" && yes) { if (d.href && live) router.push(d.href); return; }
    if (d.kind === "step" && yes) {
      const done = await write<PlanCommandResult>(`step:${d.stepKey}`, v2Path(b.planId, `/steps/${enc(d.stepKey ?? "")}/complete`));
      if (done) { await live!.reload(); showToast({ text: OX.stepDone }); }
      return;
    }
    if (!yes) {
      const done = await write<PlanPendingDecisionResult>(`dismiss:${d.id}`, `/v2/pending/${enc(d.id)}/dismiss`);
      if (done) await live!.reload();
      return;
    }
    const answered = d.manualQuestions ? [...(ticks[d.id] ?? [])].sort() : undefined;
    const done = await write<PlanPendingDecisionResult>(`accept:${d.id}`, `/v2/pending/${enc(d.id)}/accept`, answered ? { answered } : {});
    if (!done) return;
    await live!.reload();
    const award = done.award;
    if (award && award.part !== "none" && award.awardLogId) {
      const id = award.awardLogId;
      showToast({ text: { t: OX.awarded, p: { n: award.points } }, undo: () => { void write<PlanCommandResult>("undo", v2Path(b.planId, `/awards/${enc(id)}/undo`)).then((r) => { if (r) void live!.reload(); }); } });
    }
  };
  const openManual = async () => {
    if (!b || !b.quota.manual) return;
    const draft = await write<PlanDraftView>("manual", v2Path(b.planId, "/manual-edit"));
    if (draft) router.push(planDraftEditHref("web", draft.draftId));
  };
  const switchTo = async (planId: string) => {
    close();
    if (!live) return;
    const r = await planApi(`/v2/${enc(planId)}/open`, { body: { idempotencyKey: newActionKey() }, language: lang });
    if (r.ok) router.push(planTaskSegmentHref("web", planId));
  };
  const openReview = () => { if (!b) return; setOverlay(b.quota.reviewLeft > 0 ? "review" : "used"); };

  // ——— 页身 ———
  const tool = b && vm.state === "plan" ? { goal: b.goal, n: b.goalIndex, m: b.goalCount } : null;
  const goalSel = tool ? t(b?.goalSelector ?? { t: PX.goalSel, p: { goal: tool.goal, m: tool.m, n: tool.n } }) : "";
  const toolsD = tool ? <span className={`srcs${overlay === "switch" ? " anc" : ""}`} ref={anchor}><span {...go(() => setOverlay(overlay === "switch" ? null : "switch"))}><I n="flag" />{goalSel}<I n="down" /></span></span> : undefined;
  const toolM = tool ? <div className="mw-tool"><span className={`sel${overlay === "switch" ? " anc" : ""}`} {...go(() => setOverlay("switch"))}><I n="flag" /><span>{goalSel}</span><I n="down" /></span></div> : null;

  let leftD: ReactNode = null, rightD: ReactNode = null, bodyM: ReactNode = null;
  if (vm.state === "none" && vm.none) {
    const n = vm.none;
    const make = () => { if (live) router.push(planNewGoalHref("web")); };
    const body = n.savedGoal ? t({ t: PX.noneBody, p: { goal: n.savedGoal } }) : t(PX.noneBodyBare);
    leftD = <>
      <div className="card"><div className="tk2-emp"><div className="none2"><I n="target" /><b>{t(PX.noneTitle)}</b><span>{body}</span><span className="btn3 p" {...go(make)}>{t(PX.make)}</span></div></div>
        <div className="tk3-smpw"><div className="k">{t(PX.sampleHead)}</div><div className="tk3-smp"><span className="tg">{t(PX.sample)}</span><div className="tk2-p2"><div className="tk2-score"><b className="num">52</b><span>{t(PX.of100, { n: 100 })}</span></div><div className="m"><b>{t(PX_SAMPLE_STEP)}</b><span>{t(PX_SAMPLE_CRIT)}</span></div></div><div className="tk2-sbar"><i className="k" style={{ width: "20%" }} /><i style={{ width: "32%" }} /></div></div></div></div>
      <div className="card"><div className="ch"><b>{t(PX.typesHow)}</b><span className="sp" /><span>{t(PX.typesEx)}</span></div>
        {PX_SAMPLE_TYPES.map(([l, a, s]) => <div key={l} className="tk2-act"><i className="tk2-lt">{l}</i><div className="m"><b>{t(a)}</b><span>{t(s)}</span></div></div>)}
        <div className="tk2-s" style={{ paddingTop: 10, borderTop: "1px solid var(--line)" }}>{t(PX.typesNote)}</div></div>
    </>;
    const limits = [n.newGoalsLeft !== null ? ["target", t({ t: PX.newLeft, p: { n: n.newGoalsLeft } })] : null, ["layers", t({ t: PX.activeLimit, p: { n: n.activeLimit } })]].filter((x): x is string[] => Boolean(x));
    rightD = <>
      <div className="card"><div className="ch"><b>{t(PX.flow)}</b><span className="sp" /><span>{t(PX.flowLimits)}</span></div>
        {PX_FLOW.map(([a, s], i) => <div key={i} className="tk2-q"><i>{i + 1}</i><div><b>{t(a)}</b><span>{t(s)}</span></div></div>)}</div>
      <div className="card"><div className="ch"><b>{t(PX.month)}</b></div><div className="tk2-li">{limits.map(([i, x]) => <span key={i}><I n={i!} />{x}</span>)}</div></div>
    </>;
    bodyM = <>
      <div className="card"><div className="mw-empty"><span className="mw-ic acc"><I n="target" /></span><b>{t(PX.noneTitle)}</b><span>{body}</span><span className="btnP " {...go(make)}>{t(PX.make)}</span></div></div>
      <div className="card mw-stack"><div className="mw-smph"><span className="ptag">{t(PX.sample)}</span>{t(PX.sampleHead)}</div><div className="mw-smp mw-stack"><div className="mw-big"><b>52</b><small>{t(PX.of100, { n: 100 })}</small></div><div className="mw-band"><p><b>{t(PX_SAMPLE_STEP)}</b></p><span className="w">{t(PX_SAMPLE_CRIT)}</span></div><div className="mw-stk"><i className="x" style={{ width: "20%" }} /><i style={{ "--c": "var(--acc)", width: "32%" } as CSSProperties} /><i className="e" style={{ flex: 1 }} /></div></div></div>
      <div className="card mw-list"><div className="ch"><b>{t(PX.typesHow)}</b></div><div className="mw-p s">{t(PX.typesEx)}</div>
        {/* 手机稿顺序 B · A · C（设计稿原样） */}
        {[PX_SAMPLE_TYPES[0]!, PX_SAMPLE_TYPES[1]!, PX_SAMPLE_TYPES[2]!].map(([l, a, s], i) => <div key={l} className="mw-row wrap al"><i className="mwt2-lt ic "><I n={typeIcon(["B", "A", "C"][i]!)} /></i><div className="m"><b>{t(a)}</b><div className="s"><span>{t(s)}</span></div></div><span /></div>)}
        <div className="mw-p s">{t(PX.typesNote)}</div></div>
      <div className="card"><div className="ch"><b>{t(PX.flow)}</b><span className="sp" /><span>{t(PX.flowLimits)}</span></div><div className="mw-ul n">{PX_FLOW.map(([a, s], i) => <div key={i}><i>{i + 1}</i><div><b>{t(a)}</b><span>{t(s)}</span></div></div>)}</div></div>
      <div className="card"><div className="ch"><b>{t(PX.month)}</b></div><div className="mw-ul s">{limits.map(([i, x]) => <span key={i}><I n={i!} /><span>{x}</span></span>)}</div></div>
    </>;
  } else if (vm.state === "plan" && b) {
    const fresh = b.fresh;
    const pill = fresh ? <span className="pill flat">{t(PX.confirmedToday)}</span> : b.todayDelta > 0 ? <span className="pill"><em className="ar">↑</em>{" "}{t({ t: PX.todayUp, p: { n: b.todayDelta } })}</span> : b.todayDelta < 0 ? <span className="pill">{t({ t: PX.todayDown, p: { n: -b.todayDelta } })}</span> : null;
    const pillM = fresh ? <span className="pill flat sm">{t(PX.confirmedToday)}</span> : b.todayDelta > 0 ? <span className="pill up sm"><em className="ar">↑</em>{" "}{t({ t: PX.todayUp, p: { n: b.todayDelta } })}</span> : b.todayDelta < 0 ? <span className="pill sm">{t({ t: PX.todayDown, p: { n: -b.todayDelta } })}</span> : null;
    const stepLine = t({ t: PX.stepOf, p: { m: b.stepCount, n: b.stepIndex + 1, title: b.stepTitle } });
    const crit = b.criteria ? t({ t: PX.criteria, p: { c: b.criteria } }) : "";
    const hist = b.history.length ? <a ref={histRef} role="button" tabIndex={0} style={{ cursor: "pointer" }} onClick={() => setOverlay(overlay === "history" ? null : "history")}>{t(PX.history)}<I n="right" /></a> : null;
    const more = <span className="ib3 xs" ref={moreRef} role="button" tabIndex={0} aria-label={t(OX.goal)} onClick={() => setOverlay(overlay === "switch" ? null : "switch")}><I n="more" /></span>;
    const prog = (
      <div className="card"><div className="ch"><b>{t(PX.progress)}</b><span className="sp" />{hist}{more}</div>
        <div className="tk2-p2"><div className="tk2-score"><b className="num">{b.score}</b><span>{t(PX.of100, { n: b.total })}</span>{pill}</div>
          <div className="m"><b>{stepLine}</b><span>{crit}</span></div></div>
        <div className="tk2-sbar">{b.bar.k > 0 ? <i className="k" style={{ width: pct(b.bar.k) }} /> : null}{b.bar.t > 0 ? <i style={{ width: pct(b.bar.t) }} /> : null}</div></div>
    );
    const tagOf = (a: NsPlanAction, m: boolean) => a.kind === "event" ? <span className={`ptag ${m ? "plain" : "offer"}`}>{t(m ? a.mobileTag ?? PX.tagEvent : PX.tagEvent)}</span> : <span className="ptag goal">{t(a.kind === "intro" ? PX.tagIntro : PX.tagContact)}</span>;
    const btnOf = (a: NsPlanAction, m: boolean) => {
      if (a.kind === "event") return a.eventHref ? <span className="btn3 xs" {...go(() => { if (live) router.push(a.eventHref!); })}>{t(m ? PX.prepShort : PX.eventPrep)}</span> : null;
      if (a.prep) return <span className="btn3 xs" {...go(() => { setPrepKey(a.key); setOverlay("prep"); })}>{t(m ? PX.prepShort : PX.prepBtn)}</span>;
      // 紹介：依頼文の下書き（类型页的紹介ルート同一个去处）。
      if (a.kind === "intro" && a.eventHref) return <span className="btn3 xs" {...go(() => { if (live) router.push(a.eventHref!); })}>{t(m ? PX.draftShort : PX.introDraft)}</span>;
      return null;
    };
    const stepShort = t({ t: PX.stepShort, p: { n: b.stepIndex + 1, title: b.stepTitle } });
    const showTodo = b.actionsState !== "none";
    const todoBody = (m: boolean) => b.actionsState === "pending" ? <div className={m ? "mw-p s" : "tk2-s"}>{t(PX.homePending)}</div> : b.actionsState === "failed" ? <div className={m ? "mw-p s" : "tk2-s"}>{t(PX.homeFailed)}</div> : null;
    const todo = showTodo ? (
      <div className="card"><div className="ch"><b>{t(PX.first3)}</b><span className="sp" /><span>{stepShort}</span></div>
        {todoBody(false)}
        {b.actions.map((a) => <div key={a.key} className="tk2-act"><Lead l={a.lead} m={false} /><div className="m"><b>{a.title}</b><span>{t(a.sub)}</span></div>{tagOf(a, false)}{btnOf(a, false)}</div>)}
        {b.noPeople ? <div className="bnr" style={{ marginTop: 10 }}><I n="users" /><span>{t(PX.noPeople)}</span></div> : null}
      </div>
    ) : null;
    const typeHref = (itemId: string | null) => (itemId ? planTypeHref("web", b.planId, itemId) : null);
    const seatsCard = (
      <div className="card listcard"><div className="ch"><b>{t(PX.people)}</b><span className="sp" /><span>{t({ t: PX.inNetwork, p: { m: b.need, n: b.found } })}</span></div>
        <div className="thead"><span>{t(PX.colType)}</span><span>{t(PX.colIn)}</span><span>{t(PX.colPts)}</span><span /></div>
        <div className="lbody">{b.types.map((r) => (
          <div key={r.letter} className="crow"><div className="nm"><i className="tk2-lt">{r.letter}</i><div style={{ minWidth: 0 }}><b>{r.name}</b><span>{t(r.sub)}</span></div></div>
            <div className="pt"><Seats s={r.seats} m={false} /><span className="mm">{t(r.seatsText)}</span></div>
            <div className="tc mcell"><span className="ld"><span className="lic"><I n="target" /></span></span><span className="tx"><span className="l1 ">{t({ t: PX.alloc, p: { n: r.allocation } })}</span><em className="">{t({ t: PX.pts, p: { n: r.earned } })}</em></span></div>
            <span className="act"><span className="btn3 xs" {...go(() => { const h = typeHref(r.itemId); if (h && live) router.push(h); })}>{t(PX.details)}</span></span></div>
        ))}</div></div>
    );
    const dqD = (d: NsPlanDecision) => (
      <div key={d.id} className="tk2-dq"><span className="src"><I n={d.icon} />{t(d.src)}</span><b>{t(d.title)}</b>
        {d.manualQuestions ? <div className="tk2-li">{d.manualQuestions.map((q, i) => { const on = (ticks[d.id] ?? []).includes(i); return <span key={i} role="checkbox" aria-checked={on} tabIndex={0} style={{ cursor: "pointer" }} onClick={() => setTicks((x) => ({ ...x, [d.id]: on ? (x[d.id] ?? []).filter((v) => v !== i) : [...(x[d.id] ?? []), i] }))}><I n={on ? "check" : "plus"} />{q}</span>; })}</div> : null}
        <div className="r"><span>{t(d.sub)}</span><span className="sp" /><span className="btn3 xs" style={{ flexShrink: 0, ...off(busy !== null) }} {...go(() => void decide(d, false))}>{t(d.no)}</span><span className="btn3 xs p" style={{ flexShrink: 0, ...off(busy !== null || (Boolean(d.manualQuestions) && (ticks[d.id]?.length ?? 0) < 2)) }} {...go(() => void decide(d, true))}>{t(d.yes)}</span></div></div>
    );
    const empty = b.decisions.length === 0;
    const how = [[ "users", PX.how1, PX.how1s], ["target", PX.how2, PX.how2s], ["check", PX.how3, PX.how3s]] as const;
    rightD = empty ? <>
      <div className="card"><div className="ch"><b>{t(PX.decisions)}</b><span className="sp" /><span>{t(PX.noPointsYet)}</span></div><div className="none"><I n="check" />{t(PX.noDecisions)}</div>
        <div className="tk3-smp"><span className="tg">{t(PX.sample)}</span><div className="tk2-dq"><span className="src"><I n="note" />{t(PX.sampleMemoSrc)}</span><b>{t(PX.sampleMemo)}</b><div className="r"><span>{t({ t: PX.plusPts, p: { n: 10 } })}</span></div></div></div></div>
      <div className="card"><div className="ch"><b>{t(PX.how)}</b></div><div className="tk2-li">{how.map(([i, a, s]) => <span key={i}><I n={i} /><b>{t(a)}</b>{t(s)}</span>)}</div></div>
      <div className="tk2-fn">{t(PX.disclaimer)}</div>
    </> : <>
      <div className="card"><div className="ch"><b>{t(PX.decisions)}</b><span className="cnt3"><NsCountSkeleton loading={false} sample={String(b.decisions.length)}>{b.decisions.length}</NsCountSkeleton></span><span className="sp" /><span>{t(PX.noPointsYet)}</span></div>
        {b.decisions.map(dqD)}</div>
      <div className="tk2-fn">{t(PX.disclaimer)}</div>
    </>;
    leftD = <>{prog}{todo}{seatsCard}</>;

    // 手机
    const sc = (
      <div className="card mw-stack"><div className="mw-line"><I n="target" /><span>{t(PX.progress)}</span><span className="sp" />{b.history.length ? <a role="button" tabIndex={0} onClick={() => setOverlay("history")}>{t(PX.history)}<I n="right" /></a> : null}<span className="ib3 xs" role="button" tabIndex={0} aria-label={t(OX.goal)} onClick={() => setOverlay("switch")}><I n="more" /></span></div>
        <div className="mw-gauge" style={{ "--p": scorePct(b) } as CSSProperties}><div className="g" /><div className="v"><b>{b.score}</b><small>{t(PX.of100, { n: b.total })}</small></div>{pillM}</div>
        <div className="mw-band"><p><b>{stepLine}</b></p><span className="w">{crit}</span></div>
        <div className="mw-stk">{b.bar.k > 0 ? <i className="x" style={{ width: pct(b.bar.k) }} /> : null}{b.bar.t > 0 ? <i style={{ "--c": "var(--acc)", width: pct(b.bar.t) } as CSSProperties} /> : null}<i className="e" style={{ flex: 1 }} /></div></div>
    );
    const todoM = showTodo ? (
      <div className="card mw-list"><div className="ch"><b>{t(PX.first3)}</b><span className="sp" /></div>
        {todoBody(true)}
        {b.actions.map((a) => <div key={a.key} className="mw-row"><Lead l={a.lead} m /><div className="m"><b>{a.title}</b><div className="s">{tagOf(a, true)}<span>{t(a.sub)}</span></div></div><span className="r">{btnOf(a, true)}</span></div>)}
        {b.noPeople ? <div className="bnr "><I n="users" /><div className="t2"><b>{t(PX.noPeople)}</b></div></div> : null}
      </div>
    ) : null;
    const dqM = (d: NsPlanDecision, sample = false) => (
      <div key={d.id} className="mw-row"><span className="mw-ic acc"><I n={d.icon} /></span><div className="m"><b>{t(d.title)}</b><div className="s"><span>{d.mobileSub ? t(d.mobileSub) : <>{t(d.src)} · {t(d.sub)}</>}</span></div></div><span className="r">{sample ? null : <span className="btn3 xs" style={off(busy !== null || Boolean(d.manualQuestions))} {...go(() => void decide(d, true))}>{t(d.yes)}</span>}</span></div>
    );
    const pdec = empty ? (
      <div className="card"><div className="ch"><b>{t(PX.decisions)}</b><span className="sp" /></div>
        <div className="mw-stack s"><div className="none"><I n="check" />{t(PX.noDecisionsM)}</div><div className="mw-smph"><span className="ptag">{t(PX.sample)}</span></div><div className="mw-smp"><div>{dqM({ icon: "note", id: "sample", kind: "memo", no: PX.noAward, src: PX.sampleMemoSrc, sub: { t: PX.plusPts, p: { n: 10 } }, title: PX.sampleMemo, yes: PX.award }, true)}</div></div></div></div>
    ) : (
      <div className="card"><div className="ch"><b>{t(PX.decisions)}</b><span className="cnt3"><NsCountSkeleton loading={false} sample={String(b.decisions.length)}>{b.decisions.length}</NsCountSkeleton></span><span className="sp" /></div><div>{b.decisions.map((d) => dqM(d))}</div></div>
    );
    const seatsM = (
      <div className="card mw-list"><div className="ch"><b>{t(PX.people)}</b><span className="sp" /><span>{t({ t: PX.inNetwork, p: { m: b.need, n: b.found } })}</span></div>
        {b.types.map((r) => <div key={r.letter} className="mw-row al" {...go(() => { const h = typeHref(r.itemId); if (h && live) router.push(h); })}><i className="mwt2-lt ic "><I n={typeIcon(r.letter)} /></i><div className="m"><b>{r.name}</b><div className="s"><span>{t(r.sub)}</span></div><div className="s"><Seats s={r.seats} m /><span>{t(r.seatsText)}</span></div></div><span className="r"><b><NsT m={{ t: PX.pts, p: { n: r.earned } }} /></b><span>{t({ t: PX.alloc, p: { n: r.allocation } })}</span></span></div>)}</div>
    );
    const howM = empty ? <div className="card"><div className="ch"><b>{t(PX.how)}</b></div><div className="mw-ul s">{how.map(([i, a, s]) => <span key={i}><I n={i} /><span><b>{t(a)}</b>{t(s)}</span></span>)}</div></div> : null;
    bodyM = <>{sc}{todoM}{pdec}{seatsM}{howM}</>;
  } else if (vm.state === "error") {
    leftD = <div className="card"><div className="none"><I n="alert" />{t(PX.loadFailed)}</div><span className="btn3 xs" {...go(() => void live?.reload())}>{t(PX.retry)}</span></div>;
    bodyM = leftD;
  }

  // ——— 浮层 ———
  const prep = b?.actions.find((a) => a.key === prepKey)?.prep ?? null;
  const layers = b ? overlays({ b, vm, t, mobile, overlay, prep, close, busy, legacy, live, router, lang, setOverlay, switchTo, openManual, openReview, write, showToast, edit, pop }) : { desktop: null, mobilePage: null, mobileOverlay: null };
  const toastEl = toast ? <div className={`tst${mobile ? " mw-tst" : ""} ns-fixed`} role="status"><I n="check" /><span>{t(toast.text)}</span>{toast.undo ? <span className="ta2" {...go(() => { const u = toast.undo!; setToast(null); u(); })}>{t(OX.undo)}</span> : null}</div> : null;

  const desktop = (
    <>
      <NsTaskHeadD tab="plan" head={vm.side?.head ?? null} openTotal={vm.side?.openTotal ?? null} tools={toolsD} designOnly={vm.designOnly} />
      <div className="grid"><div className="col">{leftD}</div><div className="col">{vm.state === "loading" ? <PlanDecisionLoading /> : rightD}</div></div>
    </>
  );
  const mobileBody = <><NsTaskTopM tab="plan" />{toolM}{vm.state === "loading" ? <PlanDecisionLoading mobile /> : bodyM}</>;
  return <NsShell active="task" mainStyle={TASK_RCOL} rootClass="ns-x-task ns-x-mwt2" main={desktop} mobile={mobileBody} mobileTop={false}
    layers={{ desktop: <>{layers.desktop}{mobile ? null : toastEl}</>, mobilePage: layers.mobilePage, mobileOverlay: <>{layers.mobileOverlay}{mobile ? toastEl : null}</> }} />;
}

interface OvArgs {
  b: NsPlanBody; vm: NsPlanVM; t: T; mobile: boolean; overlay: NsPlanOverlay; prep: NsPlanPrep | null; close: () => void; busy: string | null;
  legacy: { planId: string }[] | null; live: Live | null; router: ReturnType<typeof useRouter>; lang: OrbitLanguage;
  setOverlay: (o: NsPlanOverlay) => void; switchTo: (id: string) => void; openManual: () => void; openReview: () => void;
  write: <R>(name: string, path: string, body?: Record<string, unknown>, method?: "POST" | "DELETE" | "PATCH") => Promise<R | null>;
  showToast: (x: Toast) => void; edit: EditForm; pop: React.RefObject<HTMLDivElement | null>;
}

const MdlD = ({ size = "", title, body, foot, close }: { size?: string; title: string; body: ReactNode; foot: ReactNode; close: () => void }) => (
  <div className="ovl ns-x-task ns-fixed" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}><div className={`mdl ${size}`} role="dialog" aria-modal="true" aria-label={title}><div className="mh"><div className="t"><b>{title}</b></div><span className="ib3 xs" {...go(close)}><I n="x" /></span></div><div className="mb">{body}</div><div className="mf">{foot}</div></div></div>
);
const SheetM = ({ title, body, foot, close }: { title: string; body: ReactNode; foot?: ReactNode; close: () => void }) => (
  <><div className="mw-ovl" onClick={close} /><div className="mw-sheet" role="dialog" aria-modal="true" aria-label={title}><span className="gr" /><div className="sh"><b>{title}</b><span className="sp" /><span className="ib3 xs" {...go(close)}><I n="x" /></span></div>{body}{foot ? <div className="ft">{foot}</div> : null}</div></>
);
const NavM = ({ back, title, sub, onBack }: { back: string; title: string; sub?: string; onBack: () => void }) => (
  <div className="mw-nav"><span className="bk" {...go(onBack)}><I n="left" />{back}</span><div className="t"><b>{title}</b>{sub ? <span>{sub}</span> : null}</div></div>
);

/** 东京下个月 1 日（見直し回数が戻る日）与距今天数。 */
function resetDay(now = new Date()) {
  const next = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  return { d: 1, m: next.getMonth() + 1, n: Math.max(1, Math.ceil((next.getTime() - now.getTime()) / 86400000)) };
}

function overlays(a: OvArgs): { desktop: ReactNode; mobilePage: { body: ReactNode; bar?: ReactNode } | null; mobileOverlay: ReactNode } {
  const { b, t, mobile, overlay, close } = a;
  const goalObjD = (sub: string) => <div className="tk3-obj"><i className="tk2-lt"><I n="flag" /></i><div className="m"><b>{b.goal}</b><span>{sub}</span></div><div className="r"><PbD p={scorePct(b)} /><b className="num">{b.score}</b><span>{t(PX.of100, { n: b.total })}</span></div></div>;
  const goalObjM = (sub: string) => <div className="mw-obj"><span className="mw-th s"><I n="flag" /></span><div className="m"><b>{b.goal}</b><span>{sub}</span></div><span className="r"><PbM p={scorePct(b)} /><b>{b.score}</b></span></div>;
  const stepLine = t({ t: PX.stepOf, p: { m: b.stepCount, n: b.stepIndex + 1, title: b.stepTitle } });
  const empty = { desktop: null, mobilePage: null, mobileOverlay: null };
  if (!overlay) return empty;

  if (overlay === "switch" || overlay === "history") {
    if (overlay === "history") {
      const rows = b.history;
      const items = rows.length ? rows.map((h) => mobile
        ? <div key={h.key} className="mw-mi"><I n="flag" /><span>{h.label}{t(h.who) ? ` · ${t(h.who)}` : ""}</span><em>{t(h.points)} · {h.at}</em></div>
        : <div key={h.key} className="mi"><I n="flag" />{h.label}{t(h.who) ? ` · ${t(h.who)}` : ""}<em>{t(h.points)} · {h.at}</em></div>) : null;
      if (mobile) return { ...empty, mobileOverlay: <SheetM title={t(OX.historyTitle)} close={close} body={<div className="mw-ml">{items ?? <div className="mw-p s">{t(OX.historyNone)}</div>}</div>} /> };
      return { ...empty, desktop: <div className="pop" ref={a.pop} style={{ width: 300 }}><div className="mlab">{t(OX.historyTitle)}</div>{items ?? <div className="mlab">{t(OX.historyNone)}</div>}</div> };
    }
    const full = b.quota.activeGoals >= b.quota.activeLimit;
    const act = (fn: () => void) => () => { a.setOverlay(null); fn(); };
    const ach = b.goals.achieved;
    const hasLegacy = Boolean(a.legacy && a.legacy.length);
    const legacyHref = a.legacy?.[0]?.planId ? planLegacyHref("web", a.legacy[0].planId) : null;
    if (mobile) {
      const body = (
        <div className="mw-ml"><div className="mw-grp">{t(OX.activeGoals)}</div>
          {b.goals.active.map((g) => <div key={g.planId} className={`mw-mi${g.current ? " cur" : ""}`} {...go(() => (g.current ? close() : a.switchTo(g.planId)))}><I n="flag" /><span>{g.goal}</span><em><PbM p={Math.min(100, g.total)} />{t({ t: OX.scoreN, p: { n: g.total } })}</em></div>)}
          {ach.length || hasLegacy ? <><div className="mw-sep" /><div className="mw-grp">{t(OX.doneGoals)}</div>
            {ach.map((g) => <div key={g.planId} className="mw-mi" {...go(act(() => a.router.push(planDoneHref("web", g.planId))))}><I n="check" /><span>{g.goal}</span><em>{t({ t: OX.achievedN, p: { n: g.total } })}</em></div>)}
            {hasLegacy ? <div className="mw-mi" {...go(act(() => { if (legacyHref) a.router.push(legacyHref); }))}><I n="layers" /><span>{t(OX.legacy)}</span><em>{t(OX.viewOnly)}</em></div> : null}</> : null}
          <div className="mw-sep" /><div className="mw-grp">{b.goal}</div>
          <div className="mw-mi" {...go(() => a.setOverlay("edit"))}><I n="pen" /><span>{t(OX.edit)}</span></div>
          <div className="mw-mi" {...go(a.openReview)}><I n="refresh" /><span>{t(OX.review)}</span><em>{t({ t: OX.leftN, p: { n: b.quota.reviewLeft } })}</em></div>
          <div className="mw-mi" {...go(() => a.setOverlay("achieve"))}><I n="flag" /><span>{t(OX.achieve)}</span></div>
          <div className="mw-sep" /><div className={`mw-mi${full ? " off" : ""}`} {...go(act(() => { if (!full && a.live) a.router.push(planNewGoalHref("web")); }))}><I n="plus" /><span>{t(OX.add)}</span><em>{b.quota.activeGoals} / {b.quota.activeLimit}</em></div>
          {full ? <div className="mw-p s">{t(OX.addHint)}</div> : null}</div>
      );
      return { ...empty, mobileOverlay: <SheetM title={t(OX.goal)} close={close} body={body} /> };
    }
    return { ...empty, desktop: (
      <div className="pop" ref={a.pop} style={{ width: 300 }}><div className="mlab">{t(OX.activeGoals)}</div>
        {b.goals.active.map((g) => <div key={g.planId} className={`mi${g.current ? " on" : ""}`} {...go(() => (g.current ? close() : a.switchTo(g.planId)))}><I n="flag" />{g.goal}<PbD p={Math.min(100, g.total)} s /><em>{t({ t: OX.scoreN, p: { n: g.total } })}</em></div>)}
        {ach.length || hasLegacy ? <><div className="sep" /><div className="mlab">{t(OX.doneGoals)}</div>
          {ach.map((g) => <div key={g.planId} className="mi" {...go(act(() => a.router.push(planDoneHref("web", g.planId))))}><I n="check" />{g.goal}<em>{t({ t: OX.achievedN, p: { n: g.total } })}</em></div>)}
          {hasLegacy ? <div className="mi" {...go(act(() => { if (legacyHref) a.router.push(legacyHref); }))}><I n="layers" />{t(OX.legacy)}<em>{t(OX.viewOnly)}</em></div> : null}</> : null}
        <div className="sep" /><div className="mlab">{b.goal}</div>
        <div className="mi" {...go(() => a.setOverlay("edit"))}><I n="pen" />{t(OX.edit)}</div>
        <div className="mi" {...go(a.openReview)}><I n="refresh" />{t(OX.review)}<em>{t({ t: OX.leftN, p: { n: b.quota.reviewLeft } })}</em></div>
        <div className="mi" {...go(() => a.setOverlay("achieve"))}><I n="flag" />{t(OX.achieve)}</div>
        <div className="sep" /><div className={`mi${full ? " tk2-dis" : ""}`} {...go(act(() => { if (!full && a.live) a.router.push(planNewGoalHref("web")); }))}><I n="plus" />{t(OX.add)}<em>{b.quota.activeGoals} / {b.quota.activeLimit}</em></div>
        {full ? <div className="mlab">{t(OX.addHint)}</div> : null}</div>
    ) };
  }

  if (overlay === "prep" && a.prep) return prepLayer(a, a.prep);
  if (overlay === "edit") return { ...empty, ...editLayer(a, goalObjD(stepLine), goalObjM(stepLine)) };
  if (overlay === "review") return reviewLayer(a, goalObjD, goalObjM);

  if (overlay === "used") {
    const r = resetDay(a.vm.now ? new Date(a.vm.now) : new Date());
    const sub = t({ t: OX.resets, p: r });
    const lines = [["check", OX.used1], ["check", OX.used2], ["pen", OX.used3]] as const;
    const manual = () => { close(); a.openManual(); };
    if (mobile) return { ...empty, mobileOverlay: <SheetM title={t(OX.usedTitle)} close={close}
      body={<><div className="mw-obj"><span className="mw-th s"><I n="refresh" /></span><div className="m"><b>{t(OX.usedObj)}</b><span>{sub}</span></div><span className="r"><Pips n={b.quota.reviewLimit} on={b.quota.reviewLimit} /><b>{b.quota.reviewLimit}</b><span>{t({ t: OX.ofN, p: { n: b.quota.reviewLimit } })}</span></span></div><div className="mw-ul s">{lines.map(([i, x], k) => <span key={k}><I n={i} /><span>{t(x)}</span></span>)}</div></>}
      foot={<><span className="btnS " style={off(!b.quota.manual)} {...go(manual)}>{t(OX.manual)}</span><span className="btnP " {...go(close)}>{t(OX.backPlan)}</span></>} /> };
    return { ...empty, desktop: <MdlD size="s" title={t(OX.usedTitle)} close={close}
      body={<><div className="tk3-obj"><i className="tk2-lt"><I n="refresh" /></i><div className="m"><b>{t(OX.usedObj)}</b><span>{sub}</span></div><div className="r"><Qc n={b.quota.reviewLimit} used={b.quota.reviewLimit} /><b className="num">{b.quota.reviewLimit}</b><span>{t({ t: OX.ofN, p: { n: b.quota.reviewLimit } })}</span></div></div><div className="tk2-li">{lines.map(([i, x], k) => <span key={k}><I n={i} />{t(x)}</span>)}</div></>}
      foot={<><span className="sp" /><span className="btn3" style={off(!b.quota.manual)} {...go(manual)}>{t(OX.manual)}</span><span className="btn3 p" {...go(close)}>{t(OX.backPlan)}</span></>} /> };
  }

  if (overlay === "achieve") {
    const sub = b.talkedPeople !== null ? t({ t: OX.achieveSub, p: { d: md(b.startsOn), n: b.talkedPeople } }) : t({ t: OX.achieveSubBare, p: { d: md(b.startsOn) } });
    const go2 = async () => {
      const r = await a.write<{ planId: string }>("achieve", v2Path(b.planId, "/achieve"), { expectedRevision: b.revision });
      if (r) a.router.push(planDoneHref("web", b.planId));
    };
    const sc = b.achieveScore ?? b.score;
    const p = b.total > 0 ? Math.max(0, Math.min(100, Math.round((sc / b.total) * 100))) : 0;
    if (mobile) return { ...empty, mobileOverlay: <SheetM title={t(OX.achieveTitle)} close={close}
      body={<><div className="mw-obj"><span className="mw-ring" style={{ "--p": p } as CSSProperties}>{sc}</span><div className="m"><b>{b.goal}</b><span>{sub}</span></div><span /></div><p className="mw-p">{t({ t: OX.achieveBody, p: { n: sc } })}</p></>}
      foot={<><span className="btnS " {...go(close)}>{t(OX.cancel)}</span><span className="btnP " style={off(a.busy !== null)} {...go(() => void go2())}>{t(OX.achieveGo)}</span></>} /> };
    return { ...empty, desktop: <MdlD size="s" title={t(OX.achieveTitle)} close={close}
      body={<><div className="tk3-obj"><span className="tk3-ring s" style={{ "--p": p } as CSSProperties}><b className="num">{sc}</b></span><div className="m"><b>{b.goal}</b><span>{sub}</span></div><span /></div><p className="tk2-p">{t({ t: OX.achieveBody, p: { n: sc } })}</p></>}
      foot={<><span className="sp" /><span className="btn3" {...go(close)}>{t(OX.cancel)}</span><span className="btn3 p" style={off(a.busy !== null)} {...go(() => void go2())}>{t(OX.achieveGo)}</span></>} /> };
  }
  return empty;
}

function prepLayer(a: OvArgs, p: NsPlanPrep) {
  const { t, mobile, close } = a;
  const copy = async () => { try { await navigator.clipboard.writeText(p.draft.text); a.showToast({ text: OX.copied }); } catch { /* 没有剪贴板权限：不提示 */ } };
  const regen = async () => {
    const r = await a.write<PlanHomeView>(`regen:${p.actionKey}`, v2Path(a.b.planId, `/home/actions/${enc(p.actionKey)}/regenerate`));
    if (r) await a.live?.reload(); else if (a.live) a.showToast({ text: OX.regenFailed });
  };
  const note = () => { if (p.contactId && a.live) a.router.push(`/app/contacts/${enc(p.contactId)}?log=1`); };
  const kvD = p.rows.map((r, i) => <div key={i} className="kvr"><span>{t(r.label)}</span><div>{r.value}{r.note ? <span className="tk2-s">{t(r.note)}</span> : null}</div></div>);
  const head = t({ t: OX.hook, p: { h: p.hook.label } });
  if (mobile) return { desktop: null, mobileOverlay: null, mobilePage: {
    body: <>
      <NavM back={t(PLAN)} title={t(OX.prep)} sub={p.sub ? `${p.name} · ${p.sub}` : p.name} onBack={close} />
      <div className="card"><div>{p.rows.map((r, i) => <div key={i} className="mw-kv t"><span className="l">{t(r.label)}</span><div className="v">{r.value}{r.note ? <small>{t(r.note)}</small> : null}</div></div>)}</div></div>
      <div className="card mw-band"><p><b>{head}</b></p><span className="w">{p.hook.reason}</span></div>
      <div className="card mw-stack s"><div className="mw-p s">{t(OX.draftHead)}</div><p className="mw-p"><Marked text={p.draft.text} marks={p.draft.marks} m /></p></div>
    </>,
    bar: <div className="mw-actbar"><div className="bts"><span className="btnS " style={off(!p.contactId)} {...go(note)}><I n="pen" />{t(OX.noteOne)}</span></div><div className="bts"><span className="btnS " style={off(a.busy !== null)} {...go(() => void regen())}>{t(OX.regen)}</span><span className="btnP " {...go(() => void copy())}><I n="check" />{t(OX.copy)}</span></div></div>,
  } };
  return { mobilePage: null, mobileOverlay: null, desktop: (
    <div className="ovl right ns-x-task ns-fixed" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}><div className="drw w" role="dialog" aria-modal="true" aria-label={t(OX.prep)}><div className="mh"><div className="t"><b>{t(OX.prep)}</b><span>{p.sub ? `${p.name} · ${p.sub}` : p.name}</span></div><span className="ib3 xs" {...go(close)}><I n="x" /></span></div>
      <div className="mb"><div className="att tk2-prep tk2-indr"><div className="ab">{kvD}<div className="hk"><b>{head}</b><span>{p.hook.reason}</span></div><div className="dr"><small>{t(OX.draftHead)}</small><p><Marked text={p.draft.text} marks={p.draft.marks} m={false} /></p></div></div></div></div>
      <div className="mf"><span className="nt"><I n="lock" /></span><span className="sp" /><span className="btn3 xs" style={off(!p.contactId)} {...go(note)}><I n="pen" />{t(OX.noteOne)}</span><span className="btn3 xs" style={off(a.busy !== null)} {...go(() => void regen())}>{t(OX.regen)}</span><span className="btn3 xs p" {...go(() => void copy())}><I n="check" />{t(OX.copy)}</span></div></div></div>
  ) };
}

const PLAN = { ja: "プラン", zh: "计划", en: "Plan" };
const KINDS: readonly PlanGoalKind[] = ["fundraising", "sales", "hiring", "partnership", "launch", "career"];

/** 目標を編集 的输入（在 NsPlanView 里持有：手机整页的内容与底部操作条是两棵树）。 */
function useEditForm(b: NsPlanBody | null, open: boolean, fixture?: NsPlanFixtureEdit) {
  const goal = b?.goal ?? "";
  const init = useMemo(() => { const x = splitGoalAmount(goal); return fixture ? { ...x, amount: fixture.was } : x; }, [goal, fixture]);
  const [base, setBase] = useState(fixture?.goal ?? init.base);
  const [amount, setAmount] = useState(fixture?.amount ?? init.amount ?? "");
  const [note, setNote] = useState(fixture?.note ?? b?.goalNote ?? "");
  const [kind, setKind] = useState<string>(b?.goalKind ?? "");
  useEffect(() => {
    if (!open || fixture) return;
    setBase(init.base); setAmount(init.amount ?? ""); setNote(b?.goalNote ?? ""); setKind(b?.goalKind ?? "");
  }, [open, fixture, init, b?.goalNote, b?.goalKind]);
  return { amount, base, init, kind, note, setAmount, setBase, setKind, setNote };
}
type EditForm = ReturnType<typeof useEditForm>;

function editLayer(a: OvArgs, objD: ReactNode, objM: ReactNode) {
  const { b, t, mobile, close } = a;
  const e = a.edit;
  const { base, amount, note, kind, init } = e;
  const next = joinGoalAmount(base, amount);
  const goalChanged = base.trim() !== "" && base.trim() !== init.base;
  const amountChanged = amount.trim() !== (init.amount ?? "");
  const kindChanged = kind !== b.goalKind;
  const noteChanged = note.trim() !== (b.goalNote ?? "").trim();
  const changed = (goalChanged || amountChanged || kindChanged) && base.trim() !== "";
  const left = b.quota.reviewLeft;
  const save = async (mode: "save_only" | "save_and_rebuild") => {
    if ((!changed && !noteChanged) || !a.live) return;
    const r = await a.write<PlanGoalEditResult>(`goal:${mode}`, v2Path(b.planId, "/goal"), {
      expectedRevision: b.revision, mode,
      ...(goalChanged || amountChanged ? { goalText: next } : {}), ...(kindChanged ? { goalKind: kind } : {}), ...(noteChanged ? { goalNote: note.trim() || null } : {}),
    }, "PATCH");
    if (!r) return;
    if (mode === "save_and_rebuild" && r.reviewDraftId) { a.router.push(`${planReviewHref("web", b.planId)}?draft=${enc(r.reviewDraftId)}`); return; }
    close();
    a.showToast({ text: OX.saved });
    void a.live.reload();
  };
  const kindLabel = KINDS.includes(kind as PlanGoalKind) ? t(PLAN_GOAL_KIND_COPY[kind as PlanGoalKind]) : "—";
  const fld = (label: ReactNode, inner: ReactNode, hint?: string) => <div className="fld"><label>{label}</label>{inner}{hint ? <div className="hint">{hint}</div> : null}</div>;
  const inp = (value: string, set: (v: string) => void, ph: string, focus = false) => <NsInputOverlay as="div" cls={`inp${focus ? " focus" : ""}${value ? "" : " ph"}`} value={value} placeholder={ph} onChange={set} />;
  const sel = <div className="sel ns-srch">{kindLabel}<I n="down" /><select className="ns-srch-in" style={HIDDEN_IN} aria-label={t(OX.goalType)} value={kind} onChange={(ev) => e.setKind(ev.target.value)}>{KINDS.map((k) => <option key={k} value={k}>{t(PLAN_GOAL_KIND_COPY[k])}</option>)}</select></div>;
  const hint = amountChanged && init.amount && amount.trim() ? `${init.amount} → ${amount.trim()}` : undefined;
  const label = <>{t(OX.goal)} {goalChanged || amountChanged ? <span className="mk2 chg"><I n="refresh" />{t(OX.changed)}</span> : null}</>;
  const banner = changed ? (mobile
    ? <div className="bnr "><I n="refresh" /><div className="t2"><b>{t(amountChanged ? OX.amountChanged : OX.goalChanged)}</b><span>{t(OX.keeps)}</span></div></div>
    : <div className="bnr"><I n="refresh" /><span>{t(amountChanged ? OX.amountChanged : OX.goalChanged)}</span><span className="sub">{t(OX.keeps)}</span></div>) : null;
  const form = <>
    {fld(label, inp(base, e.setBase, "", true), hint)}
    <div className="frow">{fld(t(OX.goalType), sel)}{fld(t(OX.amount), inp(amount, e.setAmount, ""))}</div>
    {fld(t(OX.note), inp(note, e.setNote, t(OX.notePh)))}
    <div className={mobile ? "mw-p s" : "tk2-s"}>{t(OX.noDeadline)}</div>
    {banner}
  </>;
  const redo = left > 0 ? t({ t: OX.useRedo, p: { a: left, b: left - 1 } }) : t(OX.noRedo);
  const dis = (!changed && !noteChanged) || a.busy !== null;
  if (mobile) return { mobilePage: {
    body: <><NavM back={t(PLAN)} title={t(OX.edit)} onBack={close} /><div className="card mw-form">{objM}{form}</div></>,
    bar: <div className="mw-actbar"><div className="nt"><I n="layers" />{redo}</div><div className="bts"><span className="btnS " style={off(dis)} {...go(() => void save("save_only"))}>{t(OX.saveOnly)}</span><span className="btnP " style={off(dis || !changed || left <= 0)} {...go(() => void save("save_and_rebuild"))}>{t(OX.saveRebuild)}</span></div></div>,
  } };
  return { desktop: <MdlD title={t(OX.edit)} close={close} body={<>{objD}{form}</>}
    foot={<><span className="nt"><I n="layers" />{redo}</span><span className="sp" /><span className="btn3" style={off(dis)} {...go(() => void save("save_only"))}>{t(OX.saveOnly)}</span><span className="btn3 p" style={off(dis || !changed || left <= 0)} {...go(() => void save("save_and_rebuild"))}>{t(OX.saveRebuild)}</span></>} /> };
}

function ReviewBody({ a, objD, objM }: { a: OvArgs; objD: (s: string) => ReactNode; objM: (s: string) => ReactNode }) {
  const { b, t, mobile, close } = a;
  // 前回の確定：概要接口没有「最近一次见直确定」的时刻（只有 /reviews/current 在有进行中的见直时才有）→ 用 计划开始日（首次确定）；示例数据给设计稿的日期。
  const confirmed = b.confirmedOn;
  const day = confirmed ?? b.startsOn;
  const now = a.vm.now ? new Date(a.vm.now).getTime() : Date.now();
  const weeks = Math.max(0, Math.floor((now - new Date(`${day.slice(0, 10)}T00:00:00`).getTime()) / (7 * 86400000)));
  const sub = t({ t: OX.sinceConfirm, p: { d: md(day), w: weeks } });
  const used = b.quota.reviewLimit - b.quota.reviewLeft;
  const s = b.since ?? { events: 0, steps: 0, talked: 0 };
  const chips = [["users", t({ t: OX.talkedN, p: { n: s.talked } })], ["ticket", t({ t: OX.eventsN, p: { n: s.events } })], ["check", t({ t: OX.stepsN, p: { n: s.steps } })]] as const;
  const start = async () => {
    const r = await a.write<PlanReviewView>("review", v2Path(b.planId, "/reviews"));
    if (r) a.router.push(`${planReviewHref("web", b.planId)}?draft=${enc(r.draft.draftId)}`);
  };
  if (mobile) return <SheetM title={t(OX.reviewTitle)} close={close}
    body={<>{objM(sub)}<p className="mw-p">{t(OX.reviewBody)}</p><div><div className="mw-kv"><span className="l">{t(OX.reviewMonth)}</span><div className="v"><Pips n={b.quota.reviewLimit} on={used} /> {t({ t: OX.leftN, p: { n: b.quota.reviewLeft } })}</div></div></div>
      <div className="fld"><label>{t(OX.reviewData)}</label><div className="mw-choice">{chips.map(([i, x]) => <span key={i} className="mw-chip"><I n={i} />{x}</span>)}</div></div><div className="mw-p s">{t(OX.reviewRules)}</div></>}
    foot={<><span className="btnS " {...go(close)}>{t(OX.cancel)}</span><span className="btnP " style={off(a.busy !== null)} {...go(() => void start())}><I n="sparkle" />{t(OX.reviewGo)}</span></>} />;
  return <MdlD title={t(OX.reviewTitle)} close={close}
    body={<>{objD(sub)}<p className="tk2-p">{t(OX.reviewBody)}</p>
      <div className="tk2-kv"><span>{t(OX.reviewMonth)}</span><div><Qc n={b.quota.reviewLimit} used={used}><span>{t({ t: OX.leftN, p: { n: b.quota.reviewLeft } })}</span></Qc></div><span /></div>
      <div className="sect">{t(OX.reviewData)}</div>
      <div className="tk2-chips">{chips.map(([i, x]) => <span key={i} className="tk2-chip"><I n={i} />{x}</span>)}</div>
      <div className="tk2-s">{t(OX.reviewRules)}</div></>}
    foot={<><span className="nt"><I n="info" /></span><span className="sp" /><span className="btn3" {...go(close)}>{t(OX.cancel)}</span><span className="btn3 p" style={off(a.busy !== null)} {...go(() => void start())}><I n="sparkle" />{t(OX.reviewGo)}</span></>} />;
}

function reviewLayer(a: OvArgs, objD: (s: string) => ReactNode, objM: (s: string) => ReactNode) {
  const el = <ReviewBody a={a} objD={objD} objM={objM} />;
  return a.mobile ? { desktop: null, mobilePage: null, mobileOverlay: el } : { desktop: el, mobilePage: null, mobileOverlay: null };
}
