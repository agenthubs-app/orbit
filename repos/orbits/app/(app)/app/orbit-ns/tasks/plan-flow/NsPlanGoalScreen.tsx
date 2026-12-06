"use client";

// プランを作る ① 目標（新风格 · task-detail 稿 #37 / 手机 37）。入口：Task › プラン「プランをつくる」/ 目標の切替「目標を追加」（/app/tasks?tab=plan&new=1）。
// DOM 照抄设计稿 BOARDS「① 目標」；数据与写入同旧 PlanGoalEntry（/intakes 列表 · /goal-kind 推测 · POST /intakes → 流程页）。
// 本月新目标用完 / 同时进行的目标满了：设计稿没画 → 回旧页面（&legacy=1，旧页有上限卡与目标列表）。
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import type { OrbitLanguage } from "../../../../../../shared/contract/language";
import type { PlanGoalKind, PlanGoalKindResult, PlanIntakeListResponse, PlanIntakeStatus, PlanIntakeView } from "../../../../../../shared/contract/plan-v2";
import { PLAN_GOAL_KIND_COPY } from "../../../../../../shared/compute/plan-template-copy";
import { guessGoalKindByKeywords } from "../../../../../../shared/compute/plan-templates";
import type { LocalizedFixture } from "../../../../../../shared/mock/ns-design/fixture-locales";
import { useOrbitLanguage } from "../../../orbit-language-context";
import { planFlowCopy } from "../../../orbit-2026/copy/plan";
import { newActionKey, planApi } from "../../../orbit-2026/plan/plan-api";
import { goalGuessReady } from "../../../orbit-2026/plan/plan-model";
import { useSavedPlanGoalAnswer } from "../../../orbit-2026/plan/saved-goal";
import { NsShell } from "../../NsShell";
import { useNsText, type NsMsg } from "../../ns-ui";
import { I, TASK_RCOL, go } from "../task-frame";
import { FC } from "./flow-copy";
import { BarM, FieldBox, FlowHeadD, FlowNavM, FlowStepsM, GridD, off } from "./flow-parts";
import type { FlowGoalVM } from "./flow-vm";

const KINDS: readonly { kind: PlanGoalKind; icon: string }[] = [
  { icon: "wallet", kind: "fundraising" }, { icon: "chart", kind: "launch" }, { icon: "users", kind: "sales" },
  { icon: "user", kind: "hiring" }, { icon: "link", kind: "partnership" }, { icon: "route", kind: "career" },
];
const FLOW_ROWS = [[FC.f1, FC.f1s], [FC.f2, FC.f2s], [FC.f3, FC.f3s], [FC.f4, FC.f4s]] as const;
const STAGE: Record<PlanIntakeStatus, NsMsg> = { abandoned: FC.sGoal, background: FC.sBg, drafted: FC.sDraft, drafting: FC.sBg, planned: FC.sDraft, premise: FC.sQ, questions: FC.sQ };
const GUESS_DELAY_MS = 800;
const md = (iso: string) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? "" : `${d.getMonth() + 1}/${String(d.getDate()).padStart(2, "0")}`; };

export function NsPlanGoalScreen({ fixture }: { fixture?: LocalizedFixture<FlowGoalVM> }) {
  const { language } = useOrbitLanguage();
  if (fixture && language !== "ja") fixture = fixture.locales?.[language] ?? fixture;
  return fixture ? <GoalView vm={fixture} text={fixture.text} kind={fixture.kind} /> : <GoalLive />;
}

function GoalLive() {
  const { language } = useOrbitLanguage();
  const lang = language as OrbitLanguage;
  const router = useRouter();
  const [list, setList] = useState<PlanIntakeListResponse | null>(null);
  const [text, setText] = useState("");
  const [kind, setKind] = useState<PlanGoalKind | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<NsMsg | null>(null);
  const byHand = useRef(false);
  const guesses = useRef(new Map<string, PlanGoalKind>());
  const latest = useRef(text);
  latest.current = text;
  const saved = useSavedPlanGoalAnswer();
  const prefilled = useRef(false);
  if (saved && !prefilled.current) {
    prefilled.current = true;
    setText(saved.text);
    if (saved.suggestedKind) { byHand.current = true; setKind(saved.suggestedKind); }
  }
  useEffect(() => {
    let alive = true;
    void planApi<PlanIntakeListResponse>("/intakes", { language: lang }).then((r) => {
      if (!alive || !r.ok) return;
      // 上限（本月新目标 0 / 同时进行满）：设计稿没画 → 旧页面（上限卡 + 进行中的目标）。
      if (r.data.newGoalsLeftThisMonth <= 0 || r.data.activeGoals >= r.data.activeGoalLimit) { router.replace("/app/tasks?tab=plan&new=1&legacy=1"); return; }
      setList(r.data);
    });
    return () => { alive = false; };
  }, [lang, router]);
  useEffect(() => {
    const trimmed = text.trim();
    if (byHand.current || !goalGuessReady(trimmed)) return;
    const known = guesses.current.get(trimmed);
    if (known) { setKind(known); return; }
    const timer = window.setTimeout(() => {
      void planApi<PlanGoalKindResult>("/goal-kind", { body: { text: trimmed }, language: lang }).then((r) => {
        if (!r.ok) return;
        guesses.current.set(trimmed, r.data.goalKind);
        if (!byHand.current && latest.current.trim() === trimmed) setKind(r.data.goalKind);
      });
    }, GUESS_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [text, lang]);
  const start = async () => {
    const goalText = text.trim();
    if (!goalText || busy) return;
    setBusy(true);
    setNotice(null);
    const r = await planApi<PlanIntakeView>("/intakes", { body: { goalKind: kind ?? guessGoalKindByKeywords(goalText), goalText, idempotencyKey: newActionKey(), source: "task" }, language: lang });
    if (r.ok === false) { setBusy(false); setNotice(r.error.reason === "AI_LIMIT" ? planFlowCopy.limitMonthly : planFlowCopy.stepFailed); return; }
    router.push(r.data.href);
  };
  const resume = list?.intakes[0] ?? null;
  const vm: FlowGoalVM = {
    canGo: Boolean(text.trim()) && !busy && list !== null, designOnly: false, kind, notice,
    resume: resume ? { date: md(resume.updatedAt), goal: resume.goal, href: resume.href, stage: STAGE[resume.status] } : null, text,
  };
  return <GoalView vm={vm} text={text} kind={kind} onText={(v) => setText(v)} onKind={(k) => { byHand.current = true; setKind(k); }} onGo={() => void start()} />;
}

function GoalView({ vm, text, kind, onText, onKind, onGo }: { vm: FlowGoalVM; text: string; kind: string | null; onText?: (v: string) => void; onKind?: (k: PlanGoalKind) => void; onGo?: () => void }) {
  const t = useNsText();
  const router = useRouter();
  const back = () => { if (!vm.designOnly) router.push("/app/tasks?tab=plan"); };
  const resumeGo = () => { if (vm.resume && !vm.designOnly) router.push(vm.resume.href); };
  const resumeSub = vm.resume ? `${t(FC.upTo, { s: t(vm.resume.stage) })} · ${vm.resume.date}` : "";
  const go1 = () => { if (vm.canGo || vm.designOnly) onGo?.(); };
  const notice = vm.notice ? <div className="bnr bad" style={{ marginTop: 12 }}><I n="alert" /><span>{t(vm.notice)}</span></div> : null;
  const desktop = <>
    <FlowHeadD goal={null} cur={0} onBack={back} />
    <GridD l={<div className="card"><div className="ch"><b>{t(FC.goalQ)}</b></div><p className="tk2-s">{t(FC.goalLead)}</p>
      <div className="fld" style={{ marginTop: 12 }}><label>{t(FC.sGoal)}</label><FieldBox cls="tarea wl" style={{ minHeight: 72 }} value={text} onChange={onText ?? null} multi label={t(FC.sGoal)} max={2000} /><div className="hint">{t(FC.goalEx)}</div></div>
      <div className="fld" style={{ marginTop: 12 }}><label>{t(FC.kindLabel)}<span className="tk2-s" style={{ marginLeft: "auto" }}>{t(FC.kindHint)}</span></label>
        <div className="frow" style={{ gridTemplateColumns: "repeat(3,1fr)" }}>{KINDS.map((k) => <div key={k.kind} className={`ocard ${kind === k.kind ? "on" : ""}`} {...go(() => onKind?.(k.kind))}><I n={k.icon} /><div><b>{t(PLAN_GOAL_KIND_COPY[k.kind])}</b></div></div>)}</div></div>
      {notice}
      <div className="tk2-pa" style={{ marginTop: 14 }}><span className="btn3 p" style={off(!vm.canGo && !vm.designOnly)} {...go(go1)}><I n="sparkle" />{t(FC.goalGo)}</span></div></div>}
      r={<><div className="card"><div className="ch"><b>{t(FC.flowTitle)}</b><span className="sp" /><span>{t(FC.flowLimit)}</span></div>{FLOW_ROWS.map(([b, s], i) => <div key={i} className="tk2-q"><i>{i + 1}</i><div><b>{t(b)}</b><span>{t(s)}</span></div></div>)}</div>
        {vm.resume ? <div className="card"><div className="ch"><b>{t(FC.resume)}</b></div><div className="tk2-act"><i className="tk2-lt"><I n="flag" /></i><div className="m"><b>{vm.resume.goal}</b><span>{resumeSub}</span></div><span className="btn3 xs" {...go(resumeGo)}>{t(FC.resumeGo)}</span></div></div> : null}</>} />
  </>;
  const mobile = <>
    <FlowNavM goal={null} onBack={back} />
    <FlowStepsM cur={0} />
    <div className="card mw-form"><div className="mw-fsec"><b>{t(FC.goalQ)}</b><span>{t(FC.goalLead)}</span></div>
      <div className="fld"><label>{t(FC.sGoal)}</label><FieldBox cls="tarea mid" value={text} onChange={onText ?? null} multi label={t(FC.sGoal)} max={2000} /><div className="hint">{t(FC.goalEx)}</div></div>
      <div className="fld"><label>{t(FC.kindLabel)}</label><div className="mw-tiles c2">{KINDS.map((k) => <div key={k.kind} className={kind === k.kind ? "on" : ""} {...go(() => onKind?.(k.kind))}><I n={k.icon} /><b>{t(PLAN_GOAL_KIND_COPY[k.kind])}</b></div>)}</div><div className="hint">{t(FC.kindHint)}</div></div>
      {notice}</div>
    <div className="card"><div className="ch"><b>{t(FC.flowTitle)}</b><span className="sp" /><span>{t(FC.flowLimit)}</span></div><div className="mw-ul n">{FLOW_ROWS.map(([b, s], i) => <div key={i}><i>{i + 1}</i><div><b>{t(b)}</b><span>{t(s)}</span></div></div>)}</div></div>
    {vm.resume ? <div className="card mw-list"><div className="ch"><b>{t(FC.resume)}</b></div><div className="mw-row"><span className="mw-ic sq"><I n="flag" /></span><div className="m"><b>{vm.resume.goal}</b><div className="s"><span>{resumeSub}</span></div></div><span className="btn3 xs" {...go(resumeGo)}>{t(FC.resumeGo)}</span></div></div> : null}
  </>;
  const bar = <BarM rows={[<span key="go" className="btnP " style={off(!vm.canGo && !vm.designOnly)} {...go(go1)}><I n="sparkle" />{t(FC.goalGo)}</span>]} />;
  return <NsShell active="sparkle" mainStyle={TASK_RCOL} rootClass="ns-x-task ns-x-mwt2" main={desktop} mobile={mobile} mobileBare mobileOverlay={bar} />;
}
