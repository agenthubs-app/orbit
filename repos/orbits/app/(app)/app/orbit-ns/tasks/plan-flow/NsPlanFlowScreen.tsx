"use client";

// プランを作る ②–④（新风格 · task-detail 稿 #38–#44、#48–#56、#59；手机 38–44、49–57、60）：/app/plans/flow/<intakeId>。
// DOM 与类名逐段照抄设计稿：
//   电脑 docs/designs/redesign-2026-10/new-style/ja-web-desktop_2026-11-29/task-detail-new-style.html 的 FLOW / STEPS / KNOWN · KNOWN4 / BGCARD（ME_FORM · TEAM_FORM ·
//     CAPTAB · ROW4）/ Q3MAIN / PREM4 / DRAFT / DONE4 · HIST4，浮层 ADDMEM（Modal M）/ 背景を直す · この案と修正履歴を破棄（Modal S）
//   手机 ja-web-mobile_2026-11-30/task-detail-mobile.html 的 FLOW（FULL + STP + BAR）/ KNOWN · KNOWN4 / BG4（ME4 · TEAM4 · CAPTAB4）/ PREMISE · PREM4 / DRAFT / DONE4M，
//     浮层 ADDM4 · 背景を直す · 破棄（SHEET）
// 数据与写入：flow-live.ts（与旧 PlanFlowScreen 同一套接口）。旧版（非 v3）草稿没有设计稿 → 旧页面（?legacy=1）。
import { useRouter } from "next/navigation";
import { useCallback, type CSSProperties, type ReactNode } from "react";

import type { LocalizedFixture } from "../../../../../../shared/mock/ns-design/fixture-locales";
import { useOrbitLanguage } from "../../../orbit-language-context";
import { NsShell } from "../../NsShell";
import { Av } from "../../ns-avatar";
import { useNsText, type NsMsg, type NsTextFn } from "../../ns-ui";
import { useEscape, useMobile } from "../../overlays/ns-overlay";
import { I, NsInputOverlay, TASK_RCOL, go } from "../task-frame";
import { FC } from "./flow-copy";
import { useNsPlanFlowLive, type FlowAct } from "./flow-live";
import { BarM, FieldBox, FlowHeadD, FlowNavM, FlowStepsM, GridD, MdlD, SheetM, off } from "./flow-parts";
import { FLOW_RELATIONS, FLOW_SHADES, FLOW_STANCES, type FlowAdd, type FlowBg, type FlowDraft, type FlowKnown, type FlowPremRow, type FlowQuestion, type FlowStance, type FlowVM } from "./flow-vm";

type T = NsTextFn;
const STANCE_TEXT: Record<FlowStance, typeof FC.stOwner> = { cofounder: FC.stCofounder, employee: FC.stEmployee, individual: FC.stIndividual, owner: FC.stOwner };
const RELATION_TEXT = { advisor: FC.rAdvisor, cofounder: FC.rCofounder, contractor: FC.rContractor, employee: FC.rEmployee } as const;
const SRC_TEXT = { manual: FC.srcManual, network: FC.srcNetwork, profile: FC.srcProfile } as const;
const NOOP = new Proxy({}, { get: () => () => undefined }) as FlowAct;
const STEP_AT: Record<FlowVM["stage"], number> = { bg: 1, draft: 3, failed: 3, generating: 3, planned: 4, premise: 3, questions: 2 };
const pctOf = (done: number, n: number) => `${(done / n) * 100}%`;

export function NsPlanFlowScreen({ intakeId, fixture }: { intakeId: string; fixture?: LocalizedFixture<FlowVM> }) {
  const { language } = useOrbitLanguage();
  if (fixture && language !== "ja") fixture = fixture.locales?.[language] ?? fixture;
  return fixture ? <FlowView vm={fixture} act={null} /> : <FlowLive intakeId={intakeId} />;
}

function FlowLive({ intakeId }: { intakeId: string }) {
  const live = useNsPlanFlowLive(intakeId);
  return <FlowView vm={live.vm} act={live.act} />;
}

const Mk = ({ t }: { t: T }) => <span className="mk2 chg"><I n="refresh" />{t(FC.changed)}</span>;

function FlowView({ vm, act }: { vm: FlowVM | null; act: FlowAct | null }) {
  const t = useNsText();
  const router = useRouter();
  const mobile = useMobile();
  const a = act ?? NOOP;
  const back = useCallback(() => { if (act) router.push("/app/tasks?tab=plan"); }, [act, router]);
  const close = useCallback(() => a.closeOverlay(), [a]);
  useEscape(Boolean(vm?.overlay), close);
  if (!vm) {
    return <NsShell active="sparkle" mainStyle={TASK_RCOL} rootClass="ns-x-task ns-x-mwt2" main={<FlowHeadD goal={null} cur={1} onBack={back} />} mobile={<><FlowNavM goal={null} onBack={back} /><FlowStepsM cur={1} /></>} mobileBare />;
  }
  const cur = STEP_AT[vm.stage];
  const notice = vm.notice ? <div className={`bnr ${vm.notice.tone === "bad" ? "bad" : ""}`}><I n={vm.notice.tone === "bad" ? "alert" : "refresh"} /><span>{t(vm.notice.text)}</span>{vm.notice.retry ? <><span className="sp" /><span className="btn3" {...go(a.retry)}>{t(FC.retry)}</span></> : null}</div> : null;
  const d = desktopBody(vm, a, t);
  const m = mobileBody(vm, a, t);
  const ov = overlayLayer(vm, a, t, mobile, close);
  const desktop = <><FlowHeadD goal={vm.goal} cur={cur} onBack={back} />{notice}{d}</>;
  const mobileEl = <><FlowNavM goal={vm.goal} onBack={back} /><FlowStepsM cur={cur} />{notice}{m.body}</>;
  return <NsShell active="sparkle" mainStyle={TASK_RCOL} rootClass="ns-x-task ns-x-mwt2" main={desktop} mobile={mobileEl} mobileBare
    mobileOverlay={<>{m.bar}{mobile ? ov : null}</>} layers={{ desktop: mobile ? null : ov, mobileOverlay: null, mobilePage: null }} />;
}

/* ============ 电脑 ============ */

function desktopBody(vm: FlowVM, a: FlowAct, t: T): ReactNode {
  switch (vm.stage) {
    case "bg": return vm.bg ? <GridD l={<BgCardD bg={vm.bg} a={a} t={t} />} r={vm.known ? <KnownD k={vm.known} a={a} t={t} /> : null} /> : null;
    case "questions": return vm.questions ? <GridD l={<QuestionsD q={vm.questions} a={a} t={t} />} r={vm.known ? <KnownD k={vm.known} a={a} t={t} /> : null} /> : null;
    case "premise": return vm.premise ? <GridD l={<PremCardD rows={vm.premise.rows} a={a} t={t} />} r={vm.known ? <KnownD k={vm.known} a={a} t={t} /> : null} /> : null;
    case "generating": return <GridD l={<>
      <div className="prog"><span className="spin" />{t(FC.genTitle)}<span className="mut">{t(FC.genSub)}</span><span className="sp" /><span className="mut">{t(FC.genFree)}</span></div>
      <div className="card"><div className="ch"><b>{t(FC.conclusion)}</b></div><span className="bone t" /><span className="bone" style={{ marginTop: 10 }} /><span className="bone" style={{ marginTop: 8, width: "80%" }} /></div>
      <div className="card"><div className="ch"><b>{t(FC.typesTitle)}</b></div>{[0, 1, 2, 3].map((i) => <div key={i} className="tk2-bn"><span className="bone c" /><div><span className="bone t" /><span className="bone" style={{ width: "55%" }} /></div><span className="bone" style={{ width: 110 }} /><span className="bone" style={{ width: 110 }} /></div>)}</div>
    </>} r={vm.premise ? <PremSumD p={vm.premise} a={a} t={t} /> : null} />;
    case "failed": return <GridD l={<div className="card"><div className="tk2-emp"><div className="none2"><I n="alert" /><b>{t(FC.failTitle)}</b><span>{t(FC.failBody)}</span><span className="btn3 p" {...go(a.makeDraft)}><I n="refresh" />{t(FC.retry)}</span></div></div></div>}
      r={vm.premise ? <PremSumD p={vm.premise} a={a} t={t} /> : null} />;
    case "draft": return vm.draft ? <DraftD dr={vm.draft} a={a} t={t} /> : null;
    case "planned": return vm.done ? <GridD l={<>
      <div className="card"><div className="tk2-q" style={{ borderTop: 0, paddingTop: 0 }}><i className="done"><I n="check" /></i><div><b>{t(FC.doneTitle)}</b><span>{t(FC.doneSub, { d: vm.done.date })}</span></div><span className="btn3 p" {...go(a.openPlan)}>{t(FC.openPlan)}<I n="right" /></span></div></div>
      <div className="card"><div className="ch"><b>{t(FC.donePlan)}</b></div><div className="tk2-cc">{vm.done.headline}</div>{vm.done.types.map((x) => <div key={x.letter} className="tk2-pl"><i className="tk2-lt s">{x.letter}</i><b>{x.name}</b><span className="sp" /><em>{t(FC.typeVal, { n: x.count, p: x.points })}</em></div>)}</div>
      <div className="tk2-s">{t(FC.viewOnly)}</div>
    </>} r={<div className="card"><div className="ch"><b>{t(FC.log)}</b></div>{vm.done.log.map((r, i) => <div key={i} className="kv2"><div className="l"><span>{t(r.label)}</span></div><div className="v">{t(r.value)}</div></div>)}</div>} /> : null;
  }
}

function KnownD({ k, a, t }: { k: FlowKnown; a: FlowAct; t: T }) {
  const done = k.rows.filter((r) => r.s === 1).length;
  return <div className="card"><div className="ch"><b>{t(FC.known)}</b>{k.reopen ? <><span className="sp" /><span className="btn3 xs anc" {...go(a.askReopen)}>{t(FC.reopen)}</span></> : null}</div>
    <div className="tk3-kh"><span className="tk3-pb"><i style={{ width: pctOf(done, k.rows.length) }} /></span><span><b className="num">{done}</b>{t(FC.confirmedOf, { m: k.rows.length })}</span></div>
    {k.rows.map((r, i) => <div key={i} className="tk3-kr"><span className="l">{t(r.label)}</span><span className={`v${r.s === 1 ? "" : " mut"}`}>{t(r.value)}</span><span className={`s${r.s === 0 ? " on" : ""}`}>{r.s === 1 ? <I n="check" /> : r.s === 0 ? t(k.asking ? FC.asking : FC.checking) : t(FC.later)}</span></div>)}</div>;
}

const RowD = ({ n, st, b, s, btn }: { n: number; st: "" | "on" | "done"; b: string; s: string; btn?: ReactNode }) => <div className="tk2-q"><i className={st}>{st === "done" ? <I n="check" /> : n}</i><div><b>{b}</b><span>{s}</span></div>{btn}</div>;

function BgCardD({ bg, a, t }: { bg: FlowBg; a: FlowAct; t: T }) {
  const fixBtn = (b: "me" | "team") => <span className="btn3 xs" {...go(() => a.editBlock(b))}>{t(FC.fix)}</span>;
  const meDone = <RowD n={1} st="done" b={t(FC.me)} s={t(bg.me.done)} btn={fixBtn("me")} />;
  const purposeNext = <RowD n={3} st="" b={t(FC.purpose)} s={t(FC.draftOf, { v: t(bg.purpose.draft) })} />;
  const purposeCur = <RowD n={3} st="on" b={t(FC.purpose)} s={t(FC.purposeCur)} />;
  let rows: ReactNode;
  if (bg.block === "purpose") {
    rows = <>{meDone}<RowD n={2} st="done" b={t(FC.team)} s={t(bg.team.done)} btn={fixBtn("team")} />
      <div className="tk2-q"><i className="on">3</i><div><b>{t(FC.purposeQ)}</b><span>{t(FC.purposeLead)}</span>
        <div className="tk2-ocs" style={{ marginTop: 10 }}>{bg.purpose.rungs.map((r) => <div key={r.level} className={`ocard${bg.purpose.selected === r.level ? " on" : ""}`} {...go(() => a.setPurpose(r.level))}><I n={r.icon} /><div><b>{r.text}</b><span>{t(r.sub)}</span></div></div>)}</div>
        <div className="tk2-s" style={{ marginTop: 8 }}>{t(FC.ladderNote)}</div>
        <div className="tk2-pa" style={{ marginTop: 12 }}><span className="btn3 p" style={off(!bg.canGo)} {...go(a.confirm)}>{t(FC.purposeGo)}</span></div></div></div></>;
  } else if (bg.block === "me") {
    rows = <><MeFormD bg={bg} a={a} t={t} />{bg.editing ? <RowD n={2} st="done" b={t(FC.team)} s={t(bg.team.done)} btn={fixBtn("team")} /> : <RowD n={2} st="" b={t(FC.team)} s={t(FC.draftOf, { v: t(bg.team.draft) })} />}{bg.editing ? purposeCur : purposeNext}</>;
  } else {
    rows = <>{meDone}<TeamFormD bg={bg} a={a} t={t} />{bg.editing ? purposeCur : purposeNext}</>;
  }
  return <div className="card"><div className="ch"><b>{t(FC.sBg)}</b><span className="sp" /><span>{t(FC.bgHint)}</span></div>
    {bg.intro ? <p className="tk2-s" style={{ marginBottom: 10 }}>{t(FC.bgIntro)}</p> : null}{rows}</div>;
}

function EditActsD({ bg, a, t, go: goText }: { bg: FlowBg; a: FlowAct; t: T; go: NsMsg }) {
  return bg.editing
    ? <><span className="nt"><I n="info" />{t(FC.editNote)}</span><span className="btn3" {...go(a.cancelEdit)}>{t(FC.cancel)}</span><span className="btn3 p" style={off(!bg.canGo)} {...go(a.confirm)}>{t(FC.save)}</span></>
    : <span className="btn3 p" style={off(!bg.canGo)} {...go(a.confirm)}>{t(goText)}</span>;
}

function MeFormD({ bg, a, t }: { bg: FlowBg; a: FlowAct; t: T }) {
  const me = bg.me;
  const changed = bg.editing && me.was !== null && me.stance !== me.was;
  return <div className="tk2-q"><i className="on">1</i><div><b>{t(FC.me)}</b>
    <div style={{ marginTop: 10 }}><div className="tk3-obj s"><Av cls="avM m" t={me.t} seed={me.seed} /><div className="m"><b>{me.name}</b>{me.sub ? <span>{me.sub}</span> : null}</div><div className="r"><span className="ptag plain">{t(FC.fromProfile)}</span></div></div></div>
    <div className="fld" style={{ marginTop: 12 }}><label>{t(FC.stanceLabel)}{changed ? <Mk t={t} /> : null}</label><div className="tk2-chips">{FLOW_STANCES.map((s) => <span key={s} className={`tk2-chip${me.stance === s ? " on" : ""}`} {...go(() => a.setStance(s))}>{t(STANCE_TEXT[s])}</span>)}</div>
      {changed && me.was && me.stance ? <div className="hint">{t(STANCE_TEXT[me.was])} → {t(STANCE_TEXT[me.stance])}</div> : null}</div>
    <div className="fld" style={{ marginTop: 12 }}><label>{t(FC.wants)}<span className="ptag plain" style={{ marginLeft: 6 }}>{t(FC.fromGoal)}</span></label><FieldBox cls="inp wl" value={me.wants} placeholder={t(FC.wants)} onChange={a.setWants} label={t(FC.wants)} max={300} /></div>
    <div className="tk2-pa" style={{ marginTop: 12 }}><EditActsD bg={bg} a={a} t={t} go={FC.meGo} /></div></div></div>;
}

function TeamFormD({ bg, a, t }: { bg: FlowBg; a: FlowAct; t: T }) {
  const tm = bg.team;
  const n = tm.members.length + 1;
  return <div className="tk2-q"><i className="on">2</i><div><b>{t(FC.team)}</b>
    <div className="fld" style={{ marginTop: 10 }}><label>{t(FC.setup)}</label><span className="seg3" style={{ justifySelf: "start" }}><span className={tm.solo ? "on" : ""} {...go(() => a.setSolo(true))}>{t(FC.solo)}</span><span className={tm.solo ? "" : "on"} {...go(() => a.setSolo(false))}>{t(FC.teamOpt)}</span></span></div>
    <div style={{ marginTop: 12 }}><div className="tk4-capw">
      <div className="thead tk4-cap" style={{ "--n": n } as CSSProperties}><span>{t(FC.capsHead, { k: t(tm.kind), n: tm.caps.length })}</span>
        {tm.members.map((m) => <div key={m.id} className="tk4-mh"><span><Av cls="avM xs" t={m.t} seed={m.seed} />{m.name}</span><span className={`ptag ${m.src === "profile" ? "goal" : "plain"}`}>{m.self ? t(FC.you) : t(SRC_TEXT[m.src])}</span></div>)}
        <span className="btn3 xs" {...go(a.openAdd)}><I n="plus" />{t(FC.add)}</span><span /></div>
      {tm.caps.map((c, i) => { const cnt = tm.ck[i]!.filter(Boolean).length; return <div key={c.id} className="crow tk4-cap" style={{ "--n": n } as CSSProperties}><div className="nm"><b>{t(c.label)}{bg.editing && tm.changed[i] ? <Mk t={t} /> : null}</b></div>
        {tm.ck[i]!.map((v, j) => <span key={j} className="ckslot" {...go(() => a.toggleCk(i, j))}><i className={`ck ${v ? "dn" : ""}`}>{v ? <I n="check" /> : null}</i></span>)}<span />{cnt ? <span className="tk4-cnt">{t(FC.nPeople, { n: cnt })}</span> : <span className="ptag goal">{t(FC.gap)}</span>}</div>; })}
    </div></div>
    <div className="tk2-pa" style={{ marginTop: 12 }}>{bg.editing ? null : <span className="nt"><I n="info" />{t(FC.teamNote)}</span>}<EditActsD bg={bg} a={a} t={t} go={FC.teamGo} /></div></div></div>;
}

function QuestionsD({ q, a, t }: { q: NonNullable<FlowVM["questions"]>; a: FlowAct; t: T }) {
  return <div className="card"><div className="ch"><b>{t(FC.qTitle, { n: q.items.length })}</b><span className="sp" /><span>{t(q.bank)}</span></div>
    {(q.bare ? q.items.slice(0, 2) : q.items).map((x, i) => <div key={x.id} className="tk2-q"><i>{i + 1}</i><div><b>{t(x.prompt)}</b><span>{t(FC.why, { w: t(x.why) })}</span><QOptsD x={x} a={a} t={t} /></div></div>)}
    {q.bare ? null : <div className="tk2-pa" style={{ marginTop: 6, paddingTop: 12, borderTop: "1px solid var(--line)" }}><span className="nt"><I n="info" />{t(FC.qNote)}</span><span className="btn3 p" {...go(a.submitAnswers)}>{t(FC.qGo, { n: q.items.length })}</span></div>}</div>;
}
function QOptsD({ x, a, t }: { x: FlowQuestion; a: FlowAct; t: T }) {
  if (x.kind === "chips") return <div className="tk2-chips" style={{ marginTop: 8 }}>{x.options.map((o) => <span key={o.v} className={`tk2-chip${x.values.includes(o.v) ? " on" : ""}`} {...go(() => a.answer(x.id, o.v))}>{t(o.label)}</span>)}{x.guessed ? <span className="ptag ask">{t(FC.guess)}</span> : null}</div>;
  const cb = x.kind === "check";
  return <><div style={{ marginTop: 8 }}>{x.options.map((o) => { const on = x.values.includes(o.v); return <div key={o.v} className={`opt ${cb ? "cb" : "rd"}${on ? " on" : ""}`} {...go(() => a.answer(x.id, o.v))}><i>{on && cb ? <I n="check" /> : null}</i>{t(o.label)}</div>; })}</div>
    {cb ? <FieldBox cls={`inp${x.text ? "" : " ph"}`} style={{ marginTop: 8 }} value={x.text ?? ""} placeholder={t(FC.freeText)} onChange={(v) => a.answerText(x.id, v)} label={t(FC.freeText)} max={300} /> : null}</>;
}

function PremCardD({ rows, a, t }: { rows: FlowPremRow[]; a: FlowAct; t: T }) {
  return <div className="card"><div className="ch"><b>{t(FC.premTitle)}</b><span className="sp" /><span>{t(FC.premHint)}</span></div>
    {rows.map((r) => <div key={r.key} className="kv2" {...(r.edit ? {} : go(() => a.editPrem(r.key)))}><div className="l"><span>{r.label}</span><span>{t(r.src)}</span></div>
      {r.edit ? <div className="v">{r.edit.options
        ? <div className="tk2-chips" style={{ marginTop: 4 }}>{r.edit.options.map((o) => <span key={o.v} className={`tk2-chip${r.edit!.value === o.v ? " on" : ""}`} {...go(() => a.premValue(o.v))}>{t(o.label)}</span>)}</div>
        : <FieldBox cls="inp wl" value={r.edit.value} onChange={a.premValue} label={r.label} max={300} />}
        <div className="tk2-pa" style={{ marginTop: 8 }}><span className="btn3 xs" {...go(() => a.editPrem(null))}>{t(FC.cancel)}</span><span className="btn3 xs p" style={off(!r.edit.value.trim())} {...go(a.applyPrem)}>{t(FC.apply)}</span></div></div>
        : <div className="v">{r.value}</div>}</div>)}
    <div className="tk2-pa" style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid var(--line)" }}><span className="nt"><I n="info" />{t(FC.premFoot, { n: 3 })}</span><span className="btn3 p" {...go(a.makeDraft)}><I n="sparkle" />{t(FC.makeDraft)}</span></div></div>;
}

function PremSumD({ p, a, t }: { p: NonNullable<FlowVM["premise"]>; a: FlowAct; t: T }) {
  return <div className="card"><div className="ch"><b>{t(FC.premTitle)}</b><span className="sp" /><span className="btn3 xs" {...go(a.openPremise)}>{t(FC.premFix)}</span></div>
    {p.rows.map((r) => <div key={r.key} className="kv2"><div className="l"><span>{r.label}</span>{r.guessed ? <span className="ptag ask">{t(FC.guess)}</span> : null}</div><div className="v">{r.value}</div></div>)}
    {p.note ? <div className="tk2-s" style={{ marginTop: 8 }}>{t(FC.premNote)}</div> : null}</div>;
}

const VERDICT = { conditional: { cls: "ask", short: FC.vConditional, long: FC.vConditionalLong }, feasible: { cls: "goal", short: FC.vFeasible, long: FC.vFeasible }, not_recommended: { cls: "plain", short: FC.vNot, long: FC.vNot } } as const;
const CONF = { high: FC.confHigh, low: FC.confLow, mid: FC.confMid } as const;
function verdictLine(dr: FlowDraft, t: T) { return [dr.verdict ? t(VERDICT[dr.verdict].long) : null, dr.confidence ? t(CONF[dr.confidence]) : null].filter(Boolean).join(" · "); }
function bodyText(dr: FlowDraft, ref: (n: number, k: number) => ReactNode): ReactNode[] {
  const out: ReactNode[] = [];
  let at = 0;
  dr.body.refs.forEach((r, k) => { out.push(dr.body.text.slice(at, r.at)); out.push(ref(r.n, k)); at = r.at; });
  out.push(dr.body.text.slice(at));
  return out;
}
const mixParts = (dr: FlowDraft) => dr.types.filter((x) => x.on).map((x, i) => ({ c: FLOW_SHADES[i % FLOW_SHADES.length]!, key: x.key, letter: x.letter, short: x.short, v: x.points }));

function DraftD({ dr, a, t }: { dr: FlowDraft; a: FlowAct; t: T }) {
  const left = Math.max(0, dr.fix.limit - dr.fix.used);
  const used = left === 0;
  const bad = dr.total !== 100;
  const empty = Math.max(0, 100 - dr.total);
  const parts = mixParts(dr);
  const kept = dr.types.filter((x) => x.on);
  const missing = [[FC.iHeadline, dr.info.headline], [FC.iCompany, dr.info.company], [FC.iFrom, dr.info.from]] as const;
  const l = <>
    {dr.banner ? <div className="bnr"><I n="refresh" /><span>{t(FC.fixBanner, { m: dr.banner.m, n: dr.banner.n })}</span>{dr.banner.unchanged ? <span className="sub">{t(FC.unchanged, { v: dr.banner.unchanged })}</span> : null}</div> : null}
    <div className="card"><div className="ch"><b>{t(FC.conclusion)}</b><span className="sp" /><span>{t(FC.basedOn, dr.basedOn)}</span></div>
      {dr.verdict || dr.confidence ? <div className="tk2-vd">{dr.verdict ? <span className={`ptag ${VERDICT[dr.verdict].cls}`}>{t(VERDICT[dr.verdict].short)}</span> : null}<span>{verdictLine(dr, t)}</span></div> : null}
      <div className="tk2-cc">{dr.headline}</div>
      {dr.body.text ? <p className="tk2-p" style={{ marginTop: 6 }}>{bodyText(dr, (n, k) => <span key={k} className="tk2-ref">{n}</span>)}</p> : null}</div>
    <div className="card listcard"><div className="ch"><b>{t(FC.typesTitle)}</b><span className="sp" /><span>{t(FC.typesHint)}</span></div>
      <div className="thead tk2-ty"><span>{t(FC.thType)}</span><span>{t(FC.people)}</span><span>{t(FC.points)}</span><span /></div>
      <div className="lbody">{dr.types.map((x) => <div key={x.key} className="crow tk2-ty" style={x.on ? undefined : { opacity: 0.45 }}><div className="nm"><i className="tk2-lt">{x.letter}</i><div style={{ minWidth: 0 }}><b>{x.name}</b><span>{t(x.sub)}</span></div></div>
        <span className={`tk2-stp${x.aiChanged || x.countChanged ? " chg" : ""}`}><span {...go(() => a.count(x.key, -1))}>−</span><b>{t(FC.nPpl, { n: x.count })}</b><span {...go(() => a.count(x.key, 1))}>＋</span></span>
        <span className={`tk2-stp${x.aiChanged || x.pointsChanged ? " chg" : ""}`}><span {...go(() => a.points(x.key, -5))}>−</span><b>{t(FC.nPts, { n: x.points })}</b><span {...go(() => a.points(x.key, 5))}>＋</span></span>
        <span className="act">{x.aiChanged ? <Mk t={t} /> : <span className="ib3 xs" {...go(() => a.toggle(x.key))}><I n={x.on ? "x" : "refresh"} /></span>}</span></div>)}</div>
      <div className="tk2-tot tk3-tt"><div className="tk3-mixw"><div className="tk3-mix">{parts.map((p) => <i key={p.key} style={{ flex: p.v, "--c": p.c } as CSSProperties} />)}<i style={{ flex: dr.event.points, "--c": "var(--ink-4)" } as CSSProperties} />{empty ? <i style={{ flex: empty, "--c": "transparent" } as CSSProperties} /> : null}</div>
        <div className="tk3-lg">{parts.map((p) => <span key={p.key} style={{ "--c": p.c } as CSSProperties}>{p.letter}</span>)}<span style={{ "--c": "var(--ink-4)" } as CSSProperties}>{t(FC.mixEvent)}</span>{empty ? <><span className="sp" /><span className="e">{t(FC.mixEmpty)}</span></> : null}</div></div>
        <span>{t(FC.totalLine, { e: dr.event.count, ep: dr.event.points, p: dr.people, t: kept.length })}</span><span className="sp" /><span>{t(FC.total)}</span><b className={bad ? "bad" : ""}>{dr.total}</b><span>{t(FC.of100)}</span></div></div>
    <div className="card"><div className="ch"><b>{t(FC.stageTitle)}</b><span className="sp" /><span>{t(FC.stageHint)}</span></div><div className="tk2-stg">
      {dr.stages.map((s, i) => <div key={i}><small>Step {i + 1}</small><b>{s.title}</b><span>{t(FC.doneWhen, { c: s.done })}</span><div className="tys">{s.letters.map((x) => <i key={x} className="tk2-lt s">{x}</i>)}</div></div>)}</div></div>
    <div className={`bnr${bad ? " bad" : ""}`}><I n={bad ? "alert" : "check"} /><span>{bad ? t(FC.badTotal, { n: dr.total }) : t(FC.confirmNote)}</span>{bad ? <span className="sub">{t(FC.badSub)}</span> : null}<span className="sp" />
      <span className={`btn3${dr.canRedraft ? "" : " tk2-dis"}`} {...go(a.redraft)}>{t(FC.redraft)}</span><span className={`btn3 p${bad ? " tk2-dis" : ""}`} {...go(a.confirmDraft)}>{t(FC.confirmGo)}</span></div>
  </>;
  const r = <>
    <div className="card"><div className="ch"><b><I n="sparkle" />{" "}{t(FC.aiFix)}</b><span className="sp" /><span className="tk2-qc">{Array.from({ length: dr.fix.limit }, (_, i) => <i key={i} className={i < dr.fix.used ? "u" : ""} />)}<span>{t(FC.leftN, { n: left })}</span></span></div>
      {used ? <><div className="tk2-li"><span><I n="info" /><b>{t(FC.usedTitle, { n: dr.fix.limit })}</b></span><span><I n="pen" />{t(FC.usedBody)}</span></div>
        <div className="cmpz tk2-dis" style={{ marginTop: 12 }}><span className="ta">{t(FC.usedPh)}</span><span className="btn3 p">{t(FC.fixGo)}</span></div></>
        : <><p className="tk2-s">{t(FC.fixLead)}</p><p className="tk2-s" style={{ marginTop: 4 }}>{t(FC.fixEx)}</p>
          <div className="cmpz" style={{ marginTop: 12 }}><NsInputOverlay cls="ta" value={dr.fixInput} placeholder={t(FC.fixPh)} onChange={a.fixText} onEnter={a.fixSend} /><span className="btn3 p" {...go(a.fixSend)}>{t(FC.fixGo)}</span></div>
          <div className="tk2-s" style={{ marginTop: 8 }}>{t(FC.fixNote)}</div></>}
      {dr.fix.history.length ? <><div className="sect" style={{ margin: "14px 0 6px" }}>{t(FC.history)}</div>{dr.fix.history.map((h, i) => <div key={i} className="tk2-pl"><b>{i + 1}</b><span>{h}</span></div>)}</> : null}</div>
    <div className="card"><div className="ch"><b>{t(FC.usedInfo)}</b>{dr.premFix ? <><span className="sp" /><span className="btn3 xs anc" {...go(a.openPremise)}>{t(FC.premFix)}</span></> : null}</div>
      {missing.map(([label, v], i) => <div key={i} className="kv2"><div className="l"><span>{t(label)}</span>{v ? null : <span className="btn3 xs" {...go(a.fill)}>{t(FC.fill)}</span>}</div><div className="v">{v ?? t(FC.notFilled)}</div></div>)}
      <div className="kv2"><div className="l"><span>{t(FC.iAnswers)}</span></div><div className="v">{dr.info.answers}</div></div>
      <div className="tk2-s" style={{ marginTop: 8 }}>{t(FC.noInvent)}</div></div>
    {dr.sources.length ? <div className="card"><div className="ch"><b>{t(FC.sources)}</b><span className="sp" /><span>{t(FC.nItems, { n: dr.sourceCount })}</span></div>
      {dr.sources.map((s) => <div key={s.n} className="tl2"><span className="nic s"><I n="link" /></span><div><b>{s.title}</b><span>{s.sub}</span></div><em>{s.n}</em></div>)}</div> : null}
  </>;
  return <GridD l={l} r={r} />;
}

/* ============ 手机 ============ */

const XS = ({ children, p = false, on }: { children: ReactNode; p?: boolean; on?: () => void }) => <span className={`btn3 xs${p ? " p" : ""}`} {...(on ? go(on) : {})}>{children}</span>;
const KvM = ({ l, v, b, wrap = false }: { l: ReactNode; v: ReactNode; b?: ReactNode; wrap?: boolean }) => <div className={`mw-kv${wrap ? " t" : ""}`}><span className="l">{l}</span><div className="v">{v}</div>{b}</div>;
const longVal = (v: string) => [...v].length > 16;
const PbM = ({ p }: { p: string }) => <span className="mw-pb w" style={{ "--p": p } as CSSProperties}><i /></span>;
const LtM = ({ icon, s = false }: { icon: string; s?: boolean }) => <i className={`mwt2-lt ic ${s ? "s" : ""}`}><I n={icon} /></i>;
const Pick = ({ on, b, s, cb = false, onClick }: { on: boolean; b: string; s?: string; cb?: boolean; onClick: () => void }) => <div className={`mw-pick${on ? " on" : ""}`} {...go(onClick)}><span className={`opt ${cb ? "cb" : "rd"}${on ? " on" : ""}`}><i>{on && cb ? <I n="check" /> : null}</i></span><div className="m"><b>{b}</b>{s ? <span>{s}</span> : null}</div></div>;

function mobileBody(vm: FlowVM, a: FlowAct, t: T): { body: ReactNode; bar: ReactNode } {
  const known = vm.known ? <KnownM k={vm.known} a={a} t={t} /> : null;
  switch (vm.stage) {
    case "bg": {
      const bg = vm.bg;
      if (!bg) return { bar: null, body: null };
      const goText = bg.block === "me" ? FC.meGo : bg.block === "team" ? FC.teamGo : FC.purposeGo;
      const bar = bg.editing
        ? <BarM nt={<><I n="info" />{t(FC.editNote)}</>} rows={[<><span className="btnS " {...go(a.cancelEdit)}>{t(FC.cancel)}</span><span className="btnP " style={off(!bg.canGo)} {...go(a.confirm)}>{t(FC.save)}</span></>]} />
        : <BarM rows={[<span key="g" className="btnP " style={off(!bg.canGo)} {...go(a.confirm)}>{t(goText)}</span>]} />;
      return { bar, body: <>{bg.block === "purpose" ? <PurposeM bg={bg} a={a} t={t} /> : <BgM bg={bg} a={a} t={t} />}{known}</> };
    }
    case "questions": {
      const q = vm.questions!;
      return {
        bar: q.bare ? <BarM rows={[<span key="g" className="btnP ">{t(FC.qGo, { n: q.items.length })}</span>]} /> : <BarM nt={<><I n="info" />{t(FC.qNote)}</>} rows={[<span key="g" className="btnP " {...go(a.submitAnswers)}>{t(FC.qGo, { n: q.items.length })}</span>]} />,
        body: <><div className="card mw-form"><div className="mw-fsec"><b>{t(FC.qTitle, { n: q.items.length })}</b><span>{t(q.bank)}</span></div>
          {(q.bare ? q.items.slice(0, 1) : q.items).map((x, i) => <div key={x.id} className="mw-ul n"><div><i>{i + 1}</i><div><b>{t(x.prompt)}</b><span>{t(FC.why, { w: t(x.why) })}</span><QOptsM x={x} a={a} t={t} /></div></div></div>)}</div>{q.bare ? null : known}</>,
      };
    }
    case "premise": return {
      bar: <BarM nt={<><I n="info" />{t(FC.premFoot, { n: 3 })}</>} rows={[<span key="g" className="btnP " {...go(a.makeDraft)}><I n="sparkle" />{t(FC.makeDraft)}</span>]} />,
      body: <><PremCardM rows={vm.premise?.rows ?? []} a={a} t={t} />{known}</>,
    };
    case "generating": return { bar: null, body: <>
      <div className="card"><div className="mw-prog run"><i className="spin" /><b>{t(FC.genTitle)}</b><span>{t(FC.genSubM)}</span></div></div>
      <div className="card mw-bones"><div className="ch"><b>{t(FC.conclusion)}</b></div><span className="bone t" style={{ width: "40%" }} /><span className="bone" /><span className="bone w80" /></div>
      <div className="card"><div className="ch"><b>{t(FC.typesTitle)}</b></div>{[0, 1, 2, 3].map((i) => <div key={i} className="mw-sk"><span className="bone c" /><div><span className="bone t" /><span className="bone" /></div><span className="bone" /></div>)}</div>
      {vm.premise ? <PremSumM p={vm.premise} a={a} t={t} /> : null}</> };
    case "failed": return { bar: null, body: <>
      <div className="card"><div className="mw-empty"><span className="mw-ic acc"><I n="alert" /></span><b>{t(FC.failTitle)}</b><span>{t(FC.failBody)}</span><span className="btnP " {...go(a.makeDraft)}><I n="refresh" />{t(FC.retry)}</span></div></div>
      {vm.premise ? <PremSumM p={vm.premise} a={a} t={t} /> : null}</> };
    case "draft": return vm.draft ? draftM(vm.draft, a, t) : { bar: null, body: null };
    case "planned": {
      const dn = vm.done;
      if (!dn) return { bar: null, body: null };
      return {
        bar: <BarM rows={[<span key="g" className="btnP " {...go(a.openPlan)}>{t(FC.openPlan)}<I n="right" /></span>]} />,
        body: <>
          <div className="card mw-stack"><div className="mw-chk"><div className="d"><i><I n="check" /></i><span><b>{t(FC.doneTitle)}</b><br />{t(FC.doneSub, { d: dn.date })}</span></div></div></div>
          <div className="card mw-list"><div className="ch"><b>{t(FC.donePlan)}</b></div><div className="mw-band"><p><b>{dn.headline}</b></p></div>{dn.types.map((x) => <div key={x.letter} className="mw-row"><LtM icon={x.icon} /><div className="m"><b>{x.name}</b></div><span className="r"><span>{t(FC.typeVal, { n: x.count, p: x.points })}</span></span></div>)}</div>
          <div className="card"><div className="ch"><b>{t(FC.log)}</b></div><div className="mw-stack s"><div>{dn.log.map((r, i) => <KvM key={i} l={t(r.label)} v={t(r.value)} />)}</div></div></div>
          <div className="mw-p s" style={{ padding: "0 14px" }}>{t(FC.viewOnly)}</div></>,
      };
    }
  }
}

function KnownM({ k, a, t }: { k: FlowKnown; a: FlowAct; t: T }) {
  const done = k.rows.filter((r) => r.s === 1).length;
  return <div className="card"><div className="ch"><b>{t(FC.known)}</b>{k.reopen ? <><span className="sp" /><XS on={a.askReopen}>{t(FC.reopen)}</XS></> : null}</div><div className="mw-prog"><span>{t(FC.confirmed)}</span><PbM p={pctOf(done, k.rows.length)} /><b>{done} / {k.rows.length}</b></div>
    {k.rows.map((r, i) => <div key={i} className="mw-kv s"><span className="l">{t(r.label)}</span><div className={`v${r.s === 1 ? "" : " none"}`}>{t(r.value)}</div><span className="r">{r.s === 1 ? <I n="check" /> : r.s === 0 ? <span className="mw-st acc">{t(k.asking ? FC.asking : FC.checking)}</span> : t(FC.later)}</span></div>)}</div>;
}

const DoneM = ({ text, onFix, t }: { text: string; onFix: () => void; t: T }) => <div className="d"><i><I n="check" /></i><span>{text}</span><XS on={onFix}>{t(FC.fix)}</XS></div>;
const LaterM = ({ rows }: { rows: string[] }) => <div className="mw-chk">{rows.map((r, i) => <div key={i}><i /><span>{r}</span></div>)}</div>;

function PurposeM({ bg, a, t }: { bg: FlowBg; a: FlowAct; t: T }) {
  return <div className="card"><div className="ch"><b>{t(FC.sBg)}</b><span className="sp" /><span>{t(FC.bgHint)}</span></div><div className="mw-form">
    <div className="mw-chk"><DoneM text={t(bg.doneMeM)} onFix={() => a.editBlock("me")} t={t} /><DoneM text={t(bg.doneTeamM)} onFix={() => a.editBlock("team")} t={t} /></div>
    <div className="mw-ul n"><div><i>3</i><div><b>{t(FC.purposeQ)}</b><span>{t(FC.purposeLead)}</span>
      <div className="mw-ml">{bg.purpose.rungs.map((r) => <Pick key={r.level} on={bg.purpose.selected === r.level} b={r.text} s={t(r.sub)} onClick={() => a.setPurpose(r.level)} />)}</div>
      <div className="mw-note"><I n="info" /><span>{t(FC.ladderNote)}</span></div></div></div></div></div></div>;
}

function BgM({ bg, a, t }: { bg: FlowBg; a: FlowAct; t: T }) {
  const purposeLater = t({ j: [FC.purpose, bg.editing ? FC.nowChecking : { t: FC.draftOf, p: { v: t(bg.purpose.draft) } }] });
  const me = bg.me;
  const tm = bg.team;
  const changed = bg.editing && me.was !== null && me.stance !== me.was;
  const meForm = <>
    <div className="mw-ul n"><div><i>1</i><div><b>{t(FC.me)}</b></div></div></div>
    <div className="mw-obj"><Av cls="avM m" t={me.t} seed={me.seed} /><div className="m"><b>{me.name}</b><span>{[me.sub, t(FC.fromProfile)].filter(Boolean).join(" · ")}</span></div><span /></div>
    <div className="fld"><label>{t(FC.stanceLabel)}{changed ? <> <Mk t={t} /></> : null}</label><div className="mw-choice">{FLOW_STANCES.map((s) => <span key={s} className={`mw-chip${me.stance === s ? " on" : ""}`} {...go(() => a.setStance(s))}>{t(STANCE_TEXT[s])}</span>)}</div>
      {changed && me.was && me.stance ? <div className="hint">{t(STANCE_TEXT[me.was])} → {t(STANCE_TEXT[me.stance])}</div> : null}</div>
    <div className="fld"><label>{t(FC.wantsM)}</label><FieldBox cls="inp" value={me.wants} placeholder={t(FC.wants)} onChange={a.setWants} label={t(FC.wants)} max={300} /></div>
  </>;
  const teamForm = <>
    <div className="mw-ul n"><div><i>2</i><div><b>{t(FC.team)}</b></div></div></div>
    <div className="fld"><label>{t(FC.setup)}</label><span className="seg3"><span className={tm.solo ? "on" : ""} {...go(() => a.setSolo(true))}>{t(FC.solo)}</span><span className={tm.solo ? "" : "on"} {...go(() => a.setSolo(false))}>{t(FC.teamOpt)}</span></span></div>
    <div className="fld"><label style={{ alignItems: "center", display: "flex" }}>{t(FC.capsLabelM, { k: t(tm.kind) })}<span className="sp" style={{ flex: 1 }} /><XS on={a.openAdd}><I n="plus" />{t(FC.addMember)}</XS></label>
      <div className="mwt4-cap" style={{ "--n": tm.members.length } as CSSProperties}><div><span>{t(FC.capsHeadM, { n: tm.caps.length })}</span>{tm.members.map((m) => <span key={m.id} className="mwt4-mh"><Av cls="avM xs" t={m.t} seed={m.seed} /><span>{m.self ? t(FC.you) : m.name}</span></span>)}<span /></div>
        {tm.caps.map((c, i) => { const cnt = tm.ck[i]!.filter(Boolean).length; return <div key={c.id}><span>{t(c.label)}{bg.editing && tm.changed[i] ? <> <Mk t={t} /></> : null}</span>{tm.ck[i]!.map((v, j) => <span key={j} className={`ck${v ? " on" : ""}`} {...go(() => a.toggleCk(i, j))}>{v ? <I n="check" /> : null}</span>)}<span className={cnt ? "" : "gap"}>{cnt ? t(FC.nPeople, { n: cnt }) : t(FC.gap)}</span></div>; })}</div>
      <div className="hint">{t(FC.teamHintM)}</div></div>
  </>;
  const doneMe = <div className="mw-chk"><DoneM text={t({ j: [FC.me, me.done] })} onFix={() => a.editBlock("me")} t={t} /></div>;
  const doneTeam = <div className="mw-chk"><DoneM text={t({ j: [FC.team, tm.doneM] })} onFix={() => a.editBlock("team")} t={t} /></div>;
  const body = bg.block === "me"
    ? <>{meForm}{bg.editing ? doneTeam : null}<LaterM rows={[...(bg.editing ? [] : [t({ j: [FC.team, { t: FC.draftOf, p: { v: t(tm.draft) } }] })]), purposeLater]} /></>
    : <>{doneMe}{teamForm}<LaterM rows={[purposeLater]} /></>;
  return <div className="card mw-form"><div className="mw-fsec"><b>{t(FC.sBg)}</b><span>{bg.intro ? t(FC.bgIntro) : t(FC.bgHint)}</span></div>{body}</div>;
}

function QOptsM({ x, a, t }: { x: FlowQuestion; a: FlowAct; t: T }) {
  if (x.kind === "chips") return <div className="mw-stack s"><div className="mw-choice">{x.options.map((o) => <span key={o.v} className={`mw-chip${x.values.includes(o.v) ? " on" : ""}`} {...go(() => a.answer(x.id, o.v))}>{t(o.label)}</span>)}</div>{x.guessed ? <div><span className="ptag plain">{t(FC.guess)}</span></div> : null}</div>;
  const cb = x.kind === "check";
  return <><div className="mw-ml">{x.options.map((o) => <Pick key={o.v} on={x.values.includes(o.v)} b={t(o.label)} cb={cb} onClick={() => a.answer(x.id, o.v)} />)}</div>
    {cb ? <FieldBox cls={`inp${x.text ? "" : " ph"}`} value={x.text ?? ""} placeholder={t(FC.freeText)} onChange={(v) => a.answerText(x.id, v)} label={t(FC.freeText)} max={300} /> : null}</>;
}

function PremCardM({ rows, a, t }: { rows: FlowPremRow[]; a: FlowAct; t: T }) {
  // 设计稿 PREM4：连续的普通行包在一个 <div> 里（KV），正在改的行单独一块。
  const groups: (FlowPremRow[] | FlowPremRow)[] = [];
  rows.forEach((r) => { if (r.edit) groups.push(r); else { const last = groups[groups.length - 1]; if (Array.isArray(last)) last.push(r); else groups.push([r]); } });
  return <div className="card"><div className="ch"><b>{t(FC.premTitle)}</b><span className="sp" /><span>{t(FC.premHintM)}</span></div><div className="mw-stack s">
    {groups.map((g, i) => Array.isArray(g)
      ? <div key={i}>{g.map((r) => <div key={r.key} {...go(() => a.editPrem(r.key))} style={{ display: "contents" }}><KvM l={r.label} v={r.value} wrap={longVal(r.value)} b={<span className="r">{t(r.src)}</span>} /></div>)}</div>
      : <div key={i} className="mw-kv t"><span className="l">{g.label} · {t(g.src)}</span><div className="v">{g.edit!.options
        ? <div className="mw-choice">{g.edit!.options.map((o) => <span key={o.v} className={`mw-chip${g.edit!.value === o.v ? " on" : ""}`} {...go(() => a.premValue(o.v))}>{t(o.label)}</span>)}</div>
        : <FieldBox cls="inp" value={g.edit!.value} onChange={a.premValue} label={g.label} max={300} />}
        <div className="mw-line" style={{ gap: 8, justifyContent: "flex-end", marginTop: 8 }}><XS on={() => a.editPrem(null)}>{t(FC.cancel)}</XS><XS p on={a.applyPrem}>{t(FC.apply)}</XS></div></div></div>)}
  </div></div>;
}

function PremSumM({ p, a, t }: { p: NonNullable<FlowVM["premise"]>; a: FlowAct; t: T }) {
  return <div className="card"><div className="ch"><b>{t(FC.premTitle)}</b><span className="sp" /><XS on={a.openPremise}>{t(FC.premFix)}</XS></div><div className="mw-stack s">
    <div>{p.rows.map((r) => <KvM key={r.key} l={r.label} v={<>{r.value}{r.guessed ? <small><span className="ptag plain">{t(FC.guess)}</span></small> : null}</>} wrap={longVal(r.value)} />)}</div>
    {p.note ? <div className="mw-p s">{t(FC.premNote)}</div> : null}</div></div>;
}

function draftM(dr: FlowDraft, a: FlowAct, t: T): { body: ReactNode; bar: ReactNode } {
  const left = Math.max(0, dr.fix.limit - dr.fix.used);
  const used = left === 0;
  const bad = dr.total !== 100;
  const empty = Math.max(0, 100 - dr.total);
  const parts = mixParts(dr);
  const kept = dr.types.filter((x) => x.on);
  const step = (v: string, on: boolean, minus: () => void, plus: () => void) => <span className={`mw-step${on ? " on" : ""}`}><span className="ib3" {...go(minus)}>−</span><b>{v}</b><span className="ib3" {...go(plus)}>＋</span></span>;
  const body = <>
    {dr.banner ? <div className="bnr "><I n="refresh" /><div className="t2"><b>{t(FC.fixBanner, { m: dr.banner.m, n: dr.banner.n })}</b>{dr.banner.unchanged ? <span>{t(FC.unchanged, { v: dr.banner.unchanged })}</span> : null}</div></div> : null}
    <div className="card"><div className="ch"><b>{t(FC.conclusion)}</b><span>{t(FC.basedOn, dr.basedOn)}</span></div><div className="mw-stack">
      {dr.verdict || dr.confidence ? <div className="mw-line">{dr.verdict ? <span className="ptag plain">{t(VERDICT[dr.verdict].short)}</span> : null}<span>{verdictLine(dr, t)}</span></div> : null}
      <div className="mw-band"><p><b>{dr.headline}</b></p></div>
      {dr.body.text ? <p className="mw-p">{bodyText(dr, (n, k) => <span key={k} className="mw-ref">{n}</span>)}</p> : null}</div></div>
    <div className="card mw-list"><div className="ch"><b>{t(FC.typesTitle)}</b></div><div className="mw-p s">{t(FC.typesHint)}</div>
      {dr.types.map((x) => <div key={x.key} className="mw-row al" style={x.on ? undefined : { opacity: 0.45 }}><LtM icon={x.icon} /><div className="m"><b>{x.name}</b><div className="s"><span>{t(x.sub)}</span></div></div>
        {x.aiChanged ? <Mk t={t} /> : <span className="ib3 xs" {...go(() => a.toggle(x.key))}><I n={x.on ? "x" : "refresh"} /></span>}
        <div className="mw-line">{t(FC.people)}{step(t(FC.nPpl, { n: x.count }), x.aiChanged || x.countChanged, () => a.count(x.key, -1), () => a.count(x.key, 1))}<span className="sp" />{t(FC.points)}{step(t(FC.nPts, { n: x.points }), x.aiChanged || x.pointsChanged, () => a.points(x.key, -5), () => a.points(x.key, 5))}</div></div>)}
      <div className="mw-stack"><div><div className="mw-stk">{parts.map((p) => <i key={p.key} style={{ flex: p.v, "--c": p.c } as CSSProperties} />)}<i style={{ flex: dr.event.points, "--c": "var(--ink-4)" } as CSSProperties} />{empty ? <i className="e" style={{ flex: empty }} /> : null}</div>
        <div className="mw-lg sq">{parts.map((p) => <span key={p.key} style={{ "--c": p.c } as CSSProperties}>{p.short}</span>)}<span style={{ "--c": "var(--ink-4)" } as CSSProperties}>{t(FC.mixEvent)}</span>{empty ? <span className="e">{t(FC.mixEmpty)}</span> : null}</div></div>
        <div className="mw-p s">{t(FC.totalLine, { e: dr.event.count, ep: dr.event.points, p: dr.people, t: kept.length })}</div>
        <div className={`mw-big m${bad ? " bad" : ""}`}><span className="sp" /><span>{t(FC.totalM)}</span><b>{dr.total}</b><span>{t(FC.of100)}</span></div></div></div>
    <div className="card"><div className="ch"><b>{t(FC.stageTitle)}</b><span className="sp" /><span>{t(FC.stageHint)}</span></div><div className="mw-tl">
      {dr.stages.map((s, i) => <div key={i}><span className="ic">{i + 1}</span><div className="m"><b>Step {i + 1} · {s.title}</b><span>{t(FC.doneWhen, { c: s.done })}</span><span className="mw-lts">{s.letters.map((l) => <LtM key={l} icon={dr.types.find((x) => x.letter === l)?.icon ?? "user"} s />)}</span></div></div>)}</div></div>
    <div className="card"><div className="ch"><b><I n="sparkle" />{t(FC.aiFix)}</b><span className="sp" /><span className="mw-pips">{Array.from({ length: dr.fix.limit }, (_, i) => <i key={i} className={i < dr.fix.used ? "on" : ""} />)}</span><span>{t(FC.leftN, { n: left })}</span></div>
      <div className="mw-stack">{used
        ? <><div className="mw-ul s"><span><I n="info" /><span><b>{t(FC.usedTitle, { n: dr.fix.limit })}</b></span></span><span><I n="pen" /><span>{t(FC.usedBody)}</span></span></div><div className="mw-cmp off"><span className="ta">{t(FC.usedPh)}</span><span className="btn3 xs p">{t(FC.fixGo)}</span></div></>
        : <><div><div className="mw-p s">{t(FC.fixLead)}</div><div className="mw-p s">{t(FC.fixEx)}</div></div><div className="mw-cmp"><NsInputOverlay cls="ta" value={dr.fixInput} placeholder={t(FC.fixPh)} onChange={a.fixText} onEnter={a.fixSend} /><XS p on={a.fixSend}>{t(FC.fixGo)}</XS></div><div className="mw-p s">{t(FC.fixNote)}</div></>}
        {dr.fix.history.length ? <div><div className="mw-grp">{t(FC.history)}</div><div className="mw-ul n">{dr.fix.history.map((h, i) => <div key={i}><i>{i + 1}</i><div>{h}</div></div>)}</div></div> : null}</div></div>
    <div className="card"><div className="ch"><b>{t(FC.usedInfo)}</b>{dr.premFix ? <><span className="sp" /><XS on={a.openPremise}>{t(FC.premFix)}</XS></> : null}</div><div className="mw-stack s"><div>
      {([[FC.iHeadline, dr.info.headline], [FC.iCompany, dr.info.company], [FC.iFrom, dr.info.from]] as const).map(([l, v], i) => <KvM key={i} l={t(l)} v={v ?? t(FC.notFilled)} b={v ? undefined : <XS on={a.fill}>{t(FC.fill)}</XS>} />)}
      <KvM l={t(FC.iAnswers)} v={dr.info.answers} wrap /></div></div></div>
    {dr.sources.length ? <div className="card mw-list"><div className="ch"><b>{t(FC.sources)}</b><span className="sp" /><span>{t(FC.nItems, { n: dr.sourceCount })}</span></div>
      {dr.sources.map((s) => <div key={s.n} className="mw-row"><span className="mw-ic sq"><I n="link" /></span><div className="m"><b>{s.title}</b><div className="s"><span>{s.sub}</span></div></div><span className="r"><span className="mw-ref">{s.n}</span></span></div>)}</div> : null}
  </>;
  const nt = bad ? <><I n="alert" />{t(FC.badTotal, { n: dr.total })} · {t(FC.badSub)}</> : <><I n="check" />{t(FC.confirmNote)}</>;
  const bar = <BarM nt={nt} rows={[<><span className={`btnS ${dr.canRedraft ? "" : "off"}`} {...go(a.redraft)}>{t(FC.redraft)}</span><span className={`btnP ${bad ? "off" : ""}`} {...go(a.confirmDraft)}>{t(FC.confirmGo)}</span></>]} />;
  return { bar, body };
}

/* ============ 浮层 ============ */

function overlayLayer(vm: FlowVM, a: FlowAct, t: T, mobile: boolean, close: () => void): ReactNode {
  if (!vm.overlay) return null;
  if (vm.overlay === "reopen") {
    const done = vm.known?.rows.filter((r) => r.s === 1 && r.label !== FC.premiseRow) ?? [];
    const obj = t(FC.reopenObj, { n: done.length });
    const sub = done.map((r) => t(r.label)).join(" · ");
    if (mobile) return <SheetM title={t(FC.reopenTitle)} close={close} body={<><div className="mw-obj"><span className="mw-ic sq"><I n="user" /></span><div className="m"><b>{obj}</b><span>{sub}</span></div><span /></div><p className="mw-p">{t(FC.reopenBody)}</p></>}
      foot={<><span className="btnS " {...go(close)}>{t(FC.cancel)}</span><span className="btnP " {...go(a.reopen)}>{t(FC.reopen)}</span></>} />;
    return <MdlD size="s" title={t(FC.reopenTitle)} close={close} body={<><div className="tk3-obj"><i className="tk2-lt"><I n="user" /></i><div className="m"><b>{obj}</b><span>{sub}</span></div><span /></div><p className="tk2-p">{t(FC.reopenBody)}</p></>}
      foot={<><span className="sp" /><span className="btn3" {...go(close)}>{t(FC.cancel)}</span><span className="btn3 p" {...go(a.reopen)}>{t(FC.reopen)}</span></>} />;
  }
  if (vm.overlay === "discard") {
    const dr = vm.draft;
    const obj = dr && dr.fix.used ? t(FC.discardObjN, { n: dr.fix.used }) : t(FC.sDraft);
    const sub = dr ? verdictLine(dr, t) : "";
    if (mobile) return <SheetM title={t(FC.discardTitle)} close={close} body={<><div className="mw-obj"><span className="mw-ic sq"><I n="flag" /></span><div className="m"><b>{obj}</b>{sub ? <span>{sub}</span> : null}</div><span /></div><p className="mw-p">{t(FC.discardBody)}</p></>}
      foot={<><span className="btnS " {...go(close)}>{t(FC.cancel)}</span><span className="btnP " {...go(a.discardGo)}>{t(FC.premFix)}</span></>} />;
    return <MdlD size="s" title={t(FC.discardTitle)} close={close} body={<><div className="tk3-obj"><i className="tk2-lt"><I n="flag" /></i><div className="m"><b>{obj}</b>{sub ? <span>{sub}</span> : null}</div><span /></div><p className="tk2-p">{t(FC.discardBody)}</p></>}
      foot={<><span className="sp" /><span className="btn3" {...go(close)}>{t(FC.cancel)}</span><span className="btn3 p" {...go(a.discardGo)}>{t(FC.premFix)}</span></>} />;
  }
  if (!vm.add) return null;
  return <AddLayer add={vm.add} tab={vm.overlay === "addNet" ? "net" : "man"} a={a} t={t} mobile={mobile} close={close} focus={vm.designOnly} />;
}

/** 设计稿行内样式带 !important（覆盖 kit 的 .crow.tk2-cd 列宽）：React style 不支持，用 ref 写。 */
const ImpRow = ({ cols, className, children, onClick }: { cols: string; className: string; children: ReactNode; onClick: () => void }) => (
  <div className={className} ref={(el) => { el?.style.setProperty("grid-template-columns", cols, "important"); }} {...go(onClick)}>{children}</div>
);

function AddLayer({ add, tab, a, t, mobile, close, focus }: { add: FlowAdd; tab: "net" | "man"; a: FlowAct; t: T; mobile: boolean; close: () => void; focus: boolean }) {
  const man = add.man;
  const canAdd = tab === "net" ? add.picked > 0 : Boolean(man.name.trim() && man.relation);
  const goText = tab === "net" ? t(FC.addN, { n: add.picked }) : t(FC.addGo);
  const seg = <span className="seg3" style={mobile ? undefined : { justifySelf: "start" }}><span className={tab === "net" ? "on" : ""} {...go(() => a.addTab("net"))}>{t(FC.fromNet)}</span><span className={tab === "man" ? "on" : ""} {...go(() => a.addTab("man"))}>{t(FC.manual)}</span></span>;
  const capsChips = (cls: string, chip: string) => <>{add.caps.map((c) => <span key={c.id} className={`${chip}${man.caps.includes(c.id) ? " on" : ""}`} {...go(() => a.addManCap(c.id))}>{t(c.label)}</span>)}<span className={`${chip}${man.other ? " on" : ""}`} {...go(a.addManOther)}><I n="plus" />{t(FC.other)}</span></>;
  const sw = <span className={`sw${man.net ? " on" : ""}`} {...go(a.addManNet)}><i /></span>;
  if (mobile) {
    const net = <>
      <div className="mw-form" style={{ marginTop: 12 }}><FieldBox cls="inp" value={add.query} placeholder={t(FC.searchPh)} phStyle={{ color: "var(--ink-2)" }} onChange={a.addQuery} label={t(FC.searchPh)} lead={<I n="search" />} /></div>
      <div className="mw-grp">{t(FC.candHintM)}</div>
      {add.empty ? <div className="mw-p s">{t(FC.emptyNet)}</div> : <div className="mw-ml">{add.cands.filter((c) => !c.mobileHide).map((c) => <div key={c.id} className={`mw-pick${c.state === "on" ? " on" : ""}`} style={{ gridTemplateColumns: "20px auto minmax(0,1fr)", ...(c.state === "dis" ? { opacity: 0.5 } : {}) }} {...go(() => a.addPick(c.id))}>
        <span className={`opt cb${c.state ? " on" : ""}`}><i>{c.state ? <I n="check" /> : null}</i></span><Av cls="avM" t={c.t} seed={c.seed} /><div className="m"><b>{c.name}</b><span>{c.tag ? t(c.tag.text) : c.sub}</span></div></div>)}</div>}
      {add.preview ? <div className="mw-obj"><Av cls="avM" t={add.preview.t} seed={add.preview.seed} /><div className="m"><b>{t(FC.canDo, { n: add.preview.name })}</b><span>{add.preview.caps.map((c) => t(add.caps.find((x) => x.id === c)?.label ?? c)).join(" · ")}</span></div><span /><div className="nt">{t(FC.canDoBasis)}</div></div> : null}
    </>;
    const manBody = <div className="mw-form" style={{ marginTop: 12 }}>
      <div className="fld"><label>{t(FC.nameLabel)}</label><FieldBox cls={`inp${focus ? " focus" : ""}`} value={man.name} onChange={a.addManName} label={t(FC.nameLabel)} max={80} /></div>
      <div className="fld"><label>{t(FC.relation)}</label><div className="mw-choice">{FLOW_RELATIONS.map((r) => <span key={r} className={`mw-chip${man.relation === r ? " on" : ""}`} {...go(() => a.addManRelation(r))}>{t(RELATION_TEXT[r])}</span>)}</div></div>
      <div className="fld"><label>{t(FC.capsPick)}</label><div className="mw-choice">{capsChips("", "mw-chip")}</div>{man.other ? <><FieldBox cls="inp" value={man.otherText} onChange={a.addManOtherText} label={t(FC.other)} max={300} /><div className="hint">{t(FC.otherHint)}</div></> : null}</div>
      <div className="mw-sw"><div className="m"><b>{t(FC.alsoNet)}</b><span>{t(FC.alsoNetSub)}</span></div>{sw}</div></div>;
    return <SheetM title={t(FC.addMember)} close={close} body={<><div className="mw-p s" style={{ margin: "-4px 0 10px" }}>{t(FC.addSub)}</div>{seg}{tab === "net" ? net : manBody}</>}
      foot={<><span className="btnS " {...go(close)}>{t(FC.cancel)}</span><span className="btnP " style={off(!canAdd)} {...go(a.addSubmit)}>{goText}</span></>} />;
  }
  const net = <>
    <FieldBox cls="inp wl" value={add.query} placeholder={t(FC.searchPh)} phStyle={{ color: "var(--ink-2)" }} onChange={a.addQuery} label={t(FC.searchPh)} lead={<I n="search" />} />
    <div className="tk2-s">{t(FC.candHint)}</div>
    {add.empty ? <div className="tk2-s">{t(FC.emptyNet)}</div> : <div className="mlist">{add.cands.map((c) => <ImpRow key={c.id} className="crow tk2-cd" cols="minmax(0,1fr) auto 36px" onClick={() => a.addPick(c.id)}>
      <div className="nm"><Av cls="avM " t={c.t} seed={c.seed} /><div style={{ minWidth: 0 }}><b>{c.name}</b><span>{c.sub}</span></div></div>
      {c.tag ? <span className={`ptag ${c.tag.kind === "gap" ? "goal" : "plain"}`}>{t(c.tag.text)}</span> : <span />}
      <span className="ckslot"><i className={`ck ${c.state === "on" ? "dn" : ""}`} style={c.state === "dis" ? { opacity: 0.35 } : undefined}>{c.state ? <I n="check" /> : null}</i></span></ImpRow>)}</div>}
    {add.preview ? <div className="tk3-obj s" style={{ display: "block" }}><div style={{ alignItems: "center", display: "flex", gap: 8 }}><b style={{ fontSize: 14 }}>{t(FC.canDo, { n: add.preview.name })}</b><span className="sp" style={{ flex: 1 }} /><span className="tk2-s">{t(FC.canDoBasis)}</span></div>
      <div className="tk2-chips" style={{ marginTop: 8 }}>{add.caps.map((c) => <span key={c.id} className={`tk2-chip${add.preview!.caps.includes(c.id) ? " on" : ""}`}>{t(c.label)}</span>)}</div></div> : null}
  </>;
  const manBody = <>
    <div className="fld"><label>{t(FC.nameLabel)}</label><FieldBox cls={`inp wl${focus ? " focus" : ""}`} value={man.name} onChange={a.addManName} label={t(FC.nameLabel)} max={80} /></div>
    <div className="fld"><label>{t(FC.relation)}</label><div className="tk2-chips">{FLOW_RELATIONS.map((r) => <span key={r} className={`tk2-chip${man.relation === r ? " on" : ""}`} {...go(() => a.addManRelation(r))}>{t(RELATION_TEXT[r])}</span>)}</div></div>
    <div className="fld"><label>{t(FC.capsPick)}</label><div className="tk2-chips">{capsChips("", "tk2-chip")}</div>{man.other ? <><FieldBox cls="inp wl" style={{ marginTop: 8 }} value={man.otherText} onChange={a.addManOtherText} label={t(FC.other)} max={300} /><div className="hint">{t(FC.otherHint)}</div></> : null}</div>
    <div className="tk2-memo"><div className="sw2"><div>{t(FC.alsoNet)}<span>{t(FC.alsoNetSub)}</span></div>{sw}</div></div>
  </>;
  return <MdlD title={t(FC.addMember)} sub={t(FC.addSub)} close={close} body={<>{seg}{tab === "net" ? net : manBody}</>}
    foot={<><span className="sp" /><span className="btn3" {...go(close)}>{t(FC.cancel)}</span><span className="btn3 p" style={off(!canAdd)} {...go(a.addSubmit)}>{goText}</span></>} />;
}
