"use client";

// 方案を見直す（新风格 · task-detail 稿 #57 #58 #60；手机 58 59 61）：/app/plans/<planId>/review（?draft=）。
// DOM 与类名逐段照抄设计稿：
//   电脑 task-detail-new-style.html 的 REVHEAD + RSTEPS / REV('send')（確定した前提 kv2 + ptag ask + tarea + tk2-pa）/ REV('turn')（bnr + listcard tk2-ty + ✓✕ + bnr check）/
//     RRAIL（見直し · 今月 tk2-qc · 今回参考にするデータ · 送った前提）/ DONE4('review') + HIST4
//   手机 task-detail-mobile.html 的 REVF（FULL + RSTP）/ RQUOTA / RDATA / DONE4M('review') / BAR
// 数据与写入：review-live.ts（与旧 PlanReviewScreen 同一套接口）。
import type { ReactNode } from "react";

import type { LocalizedFixture } from "../../../../../../shared/mock/ns-design/fixture-locales";
import { useOrbitLanguage } from "../../../orbit-language-context";
import { NsShell } from "../../NsShell";
import { useNsText, type NsMsg, type NsTextFn } from "../../ns-ui";
import { I, TASK_RCOL, go } from "../task-frame";
import { FC } from "./flow-copy";
import { BarM, FieldBox, GridD, HeadD, ImpRow, KvM, LtM, NavM, StepsD, StepsM, XS, off } from "./flow-parts";
import { RC } from "./rev-copy";
import { useNsPlanReviewLive, type ReviewAct } from "./review-live";
import type { RevKv, RevPremRow, ReviewVM } from "./review-vm";

type T = NsTextFn;
const NOOP = new Proxy({}, { get: () => () => undefined }) as ReviewAct;
const TY_COLS = "minmax(0,1fr) 112px 112px 72px";
const CUR: Record<ReviewVM["stage"], number> = { done: 3, send: 0, turn: 1 };
const longVal = (v: string) => [...v].length > 16;

export function NsPlanReviewScreen({ planId, draftId, fixture }: { planId: string; draftId: string | null; fixture?: LocalizedFixture<ReviewVM> }) {
  const { language } = useOrbitLanguage();
  if (fixture && language !== "ja") fixture = fixture.locales?.[language] ?? fixture;
  return fixture ? <ReviewView vm={fixture} act={null} loadFailed={false} /> : <ReviewLive planId={planId} draftId={draftId} />;
}

function ReviewLive({ planId, draftId }: { planId: string; draftId: string | null }) {
  const live = useNsPlanReviewLive(planId, draftId);
  return <ReviewView vm={live.vm} act={live.act} loadFailed={live.loadFailed} />;
}

function sinceText(s: NonNullable<ReviewVM["send"]>["since"], t: T): string {
  if (!s) return "";
  if (s.days < 1) return t(RC.sinceToday);
  return t(RC.since, { date: s.date, span: s.days >= 14 ? t(RC.spanWeeks, { n: Math.floor(s.days / 7) }) : t(RC.spanDays, { n: s.days }) });
}
const leadText = (send: NonNullable<ReviewVM["send"]>, t: T) => `${sinceText(send.since, t)}${t(RC.marked)}${t(RC.fixAsk)}`;
const basisText = (m: NonNullable<RevPremRow["mark"]>, t: T) => (m.basis ? t(RC.basis, { v: m.basis }) : m.records ? t(RC.basis, { v: t(RC.basisN, { n: m.records }) }) : null);
function unchangedText(turn: NonNullable<ReviewVM["turn"]>, t: T): string | null {
  const list = [...turn.unchanged, ...(turn.earned ? [t(RC.earnedKept, { n: turn.earned })] : [])];
  return list.length ? t(RC.unchanged, { v: list.join(" · ") }) : null;
}

function ReviewView({ vm, act, loadFailed }: { vm: ReviewVM | null; act: ReviewAct | null; loadFailed: boolean }) {
  const t = useNsText();
  const a = act ?? NOOP;
  const labels = [t(RC.sPremise), t(RC.sFix), t(RC.sManual)];
  const head = (cur: number, goal: string | null) => <HeadD back={t(FC.back)} title={t(RC.title)} sub={goal ? t(FC.goalLine, { g: goal }) : null} r2={<StepsD labels={labels} cur={cur} />} onBack={a.back} />;
  const nav = (cur: number, goal: string | null) => <><NavM back={t(FC.back)} title={t(RC.title)} sub={goal ? t(FC.goalLine, { g: goal }) : null} onBack={a.back} /><StepsM labels={labels} cur={cur} /></>;
  if (!vm) {
    const fail = loadFailed ? <div className="bnr bad"><I n="alert" /><span>{t(RC.loadFailed)}</span><span className="sp" /><span className="btn3" {...go(a.retry)}>{t(RC.retry)}</span></div> : null;
    return <NsShell active="sparkle" mainStyle={TASK_RCOL} rootClass="ns-x-task ns-x-mwt2" main={<>{head(0, null)}{fail}</>} mobile={<>{nav(0, null)}{fail}</>} mobileBare />;
  }
  const cur = CUR[vm.stage];
  const notice = vm.notice ? <div className="bnr bad"><I n="alert" /><span>{t(vm.notice.text)}</span>{vm.notice.action ? <><span className="sp" /><span className="btn3" {...go(vm.notice.action === "reload" ? a.reload : a.retry)}>{t(vm.notice.action === "reload" ? RC.loadLatest : RC.retry)}</span></> : null}</div> : null;
  const d = desktopBody(vm, a, t);
  const m = mobileBody(vm, a, t);
  return <NsShell active="sparkle" mainStyle={TASK_RCOL} rootClass="ns-x-task ns-x-mwt2" main={<>{head(cur, vm.goal)}{notice}{d}</>} mobile={<>{nav(cur, vm.goal)}{notice}{m.body}</>} mobileBare mobileOverlay={m.bar} />;
}

/* ============ 电脑 ============ */

function QuotaD({ vm, t }: { vm: ReviewVM; t: T }) {
  const used = Math.max(0, vm.quota.limit - vm.quota.left);
  return <div className="card"><div className="ch"><b>{t(RC.quota)}</b><span className="sp" /><span className="tk2-qc">{Array.from({ length: vm.quota.limit }, (_, i) => <i key={i} className={i < used ? "u" : ""} />)}<span>{t(FC.leftN, { n: vm.quota.left })}</span></span></div>
    <div className="tk2-li"><span><I n="info" />{t(RC.quotaRule)}</span></div></div>;
}
const KvD = ({ l, v, src }: { l: ReactNode; v: ReactNode; src?: ReactNode }) => <div className="kv2"><div className="l"><span>{l}</span>{src}</div><div className="v">{v}</div></div>;
function DataD({ vm, t }: { vm: ReviewVM; t: T }) {
  return <div className="card"><div className="ch"><b>{t(RC.data)}</b><span className="sp" /><span>{t(RC.dataSub)}</span></div>
    <KvD l={t(RC.talked)} v={t(RC.ePplShort, { n: vm.data.talked })} /><KvD l={t(RC.events)} v={t(RC.eTimesShort, { n: vm.data.events })} /><KvD l={t(RC.stepsDone)} v={vm.data.steps} /></div>;
}

function PremRowD({ r, a, t, locked }: { r: RevPremRow; a: ReviewAct; t: T; locked: boolean }) {
  const open = locked ? {} : go(() => a.edit(r.key));
  if (r.editing) {
    return <div className="kv2"><div className="l"><span>{r.label}</span><span>{t(r.src)}</span></div><div className="v">
      <FieldBox cls="inp wl" value={r.editing.value} onChange={a.editValue} label={r.label} max={500} />
      <div className="tk2-pa" style={{ marginTop: 8 }}><span className="btn3 xs" {...go(() => a.edit(null))}>{t(FC.cancel)}</span><span className="btn3 xs p" style={off(!r.editing.value.trim())} {...go(a.applyEdit)}>{t(FC.apply)}</span></div></div></div>;
  }
  const value = r.edited !== null ? t(RC.toArrow, { a: r.value, b: r.edited }) : r.value;
  if (r.mark) {
    const basis = basisText(r.mark, t);
    return <div className="kv2"><div className="l"><span>{r.label}<span className="ptag ask" style={{ marginLeft: 6 }}>{t(RC.maybe)}</span></span>
      {r.mark.suggest ? <span className="btn3 xs" {...(locked ? {} : go(() => a.suggest(r.key)))}>{t(RC.useSuggest, { v: r.mark.suggest })}</span> : <span>{t(r.src)}</span>}</div>
      <div className="v" {...open}>{value}</div>{basis ? <div className="tk2-s" style={{ marginTop: 4 }}>{basis}</div> : null}</div>;
  }
  return <div className="kv2" {...open}><div className="l"><span>{r.label}</span><span>{t(r.src)}</span></div><div className="v">{value}</div></div>;
}

function SendD({ vm, a, t }: { vm: ReviewVM; a: ReviewAct; t: T }) {
  const s = vm.send!;
  const locked = Boolean(s.usedUp) || vm.busy;
  const left = vm.quota.left;
  return <div className="card"><div className="ch"><b>{t(RC.premTitle)}</b><span className="sp" /><span>{t(RC.markLegend)}</span></div>
    <p className="tk2-s" style={{ marginBottom: 10 }}>{leadText(s, t)}</p>
    {s.rows.map((r) => <PremRowD key={r.key} r={r} a={a} t={t} locked={locked} />)}
    <div className="fld" style={{ marginTop: 12 }}><label>{t(RC.other)}</label><FieldBox cls="tarea wl" multi style={{ minHeight: 72 }} value={s.other} placeholder={t(RC.otherEx)} phStyle={{ color: "var(--ink-2)" }} onChange={locked ? null : a.other} label={t(RC.other)} max={1000} /></div>
    <div className="tk2-pa" style={{ marginTop: 12 }}>{s.usedUp
      ? <span className="nt"><I n="info" />{t(s.usedUp)}</span>
      : <span className="nt"><I n="layers" />{t(RC.sendNote, { from: left, to: Math.max(0, left - 1) })}</span>}
      <span className="btn3 p" style={off(!s.canSend)} aria-busy={vm.busy || undefined} {...go(a.send)}><I n="sparkle" />{t(RC.send)}</span></div></div>;
}

function TurnD({ vm, a, t }: { vm: ReviewVM; a: ReviewAct; t: T }) {
  const tu = vm.turn!;
  const sub = unchangedText(tu, t);
  return <>
    <div className="bnr"><I n="refresh" /><span>{tu.noChange ? t(RC.noChange) : t(RC.turnBanner, { k: tu.k, m: tu.m })}</span>{sub ? <span className="sub">{sub}</span> : null}</div>
    <div className="card listcard"><div className="ch"><b>{t(RC.typesTitle)}</b><span className="sp" /><span>{t(RC.pickHint)}</span></div>
      <ImpRow cols={TY_COLS} className="thead tk2-ty"><span>{t(RC.thType)}</span><span>{t(RC.thPeople)}</span><span>{t(RC.thPoints)}</span><span>{t(RC.thAccept)}</span></ImpRow><div className="lbody">
        {tu.rows.map((x) => <ImpRow key={x.key} cols={TY_COLS} className="crow tk2-ty"><div className="nm"><i className="tk2-lt">{x.letter || <I n={x.icon} />}</i><div style={{ minWidth: 0 }}><b>{x.name}</b><span>{t(x.sub)}</span></div></div>
          <span className="tk4-cnt">{t(x.count)}</span><span className="tk4-cnt">{t(x.points)}</span>
          {x.toggle ? <span className="tk2-pa"><span className={`btn3 xs${x.toggle.accepted ? " p" : ""}`} aria-pressed={x.toggle.accepted} {...go(() => a.toggle(x.key, true))}><I n="check" /></span><span className={`btn3 xs${x.toggle.accepted ? "" : " p"}`} aria-pressed={!x.toggle.accepted} {...go(() => a.toggle(x.key, false))}><I n="x" /></span></span> : <span />}</ImpRow>)}</div>
      <div className="tk2-tot"><span>{t(RC.reflow)}</span><span className="sp" /><span>{t(RC.total)} </span><b>{tu.total}</b><span>{t(RC.of100)}</span></div></div>
    <div className="bnr"><I n="check" />{tu.earned ? <span>{t(RC.earnedLine, { n: tu.earned })}</span> : null}<span className="sp" />
      <span className="btn3" style={off(!tu.manual)} title={tu.manual ? undefined : t(RC.eUsed)} {...go(a.manual)}>{t(RC.manualOnce)}</span>
      <span className="btn3" style={off(tu.left <= 0 || vm.busy)} {...go(a.again)}>{t(RC.again, { n: tu.left })}</span>
      <span className="btn3" {...go(a.keep)}>{t(RC.keep)}</span>
      <span className="btn3 p" style={off(!tu.canConfirm)} aria-busy={vm.busy || undefined} {...go(a.confirm)}>{t(RC.confirm)}</span></div>
  </>;
}

const SentD = ({ rows, t }: { rows: RevKv[]; t: T }) => (rows.length ? <div className="card"><div className="ch"><b>{t(RC.sent)}</b></div>{rows.map((r, i) => <KvD key={i} l={t(r.label)} v={t(r.value)} />)}</div> : null);

function DoneD({ vm, a, t }: { vm: ReviewVM; a: ReviewAct; t: T }) {
  const dn = vm.done!;
  return <div className="card"><div className="tk2-q" style={{ borderTop: 0, paddingTop: 0 }}><i className="done"><I n="check" /></i><div><b>{t(RC.updated)}</b><span>{dn.earned ? t(RC.updatedSub, { d: dn.date, n: dn.earned }) : t(RC.updatedSubNoEarned, { d: dn.date })}</span></div><span className="btn3 p" {...go(a.openPlan)}>{t(RC.openPlan)}<I n="right" /></span></div></div>;
}
function ChangesD({ vm, t }: { vm: ReviewVM; t: T }) {
  const dn = vm.done!;
  return <div className="card"><div className="ch"><b>{t(RC.changes)}</b><span className="sp" />{dn.changes.length ? <span>{t(RC.accepted, { n: dn.accepted })}</span> : null}</div>
    {dn.changes.length ? dn.changes.map((r, i) => <KvD key={i} l={t(r.label)} v={t(r.value)} />) : <div className="tk2-s">{t(RC.noChangeDone)}</div>}</div>;
}
const logRows = (vm: ReviewVM): RevKv[] => vm.done!.log ?? [{ label: RC.logReview, value: { p: { k: vm.done!.k, n: vm.done!.left }, t: RC.logReviewV } }];

function desktopBody(vm: ReviewVM, a: ReviewAct, t: T): ReactNode {
  if (vm.stage === "done") {
    return <GridD l={<><DoneD vm={vm} a={a} t={t} /><ChangesD vm={vm} t={t} /><div className="tk2-s">{t(RC.viewOnly)}</div></>}
      r={<div className="card"><div className="ch"><b>{t(RC.log)}</b></div>{logRows(vm).map((r, i) => <KvD key={i} l={t(r.label)} v={t(r.value)} />)}</div>} />;
  }
  if (vm.stage === "turn") return <GridD l={<TurnD vm={vm} a={a} t={t} />} r={<><QuotaD vm={vm} t={t} /><DataD vm={vm} t={t} /><SentD rows={vm.turn!.sent} t={t} /></>} />;
  return <GridD l={<SendD vm={vm} a={a} t={t} />} r={<><QuotaD vm={vm} t={t} /><DataD vm={vm} t={t} /></>} />;
}

/* ============ 手机 ============ */

function QuotaM({ vm, t }: { vm: ReviewVM; t: T }) {
  const used = Math.max(0, vm.quota.limit - vm.quota.left);
  return <div className="card"><div className="ch"><b>{t(RC.quota)}</b><span className="sp" /><span className="mw-pips">{Array.from({ length: vm.quota.limit }, (_, i) => <i key={i} className={i < used ? "on" : ""} />)}</span><span>{t(FC.leftN, { n: vm.quota.left })}</span></div>
    <div className="mw-ul s"><span><I n="info" /><span>{t(RC.quotaRule)}</span></span></div></div>;
}
function DataM({ vm, t }: { vm: ReviewVM; t: T }) {
  return <div className="card"><div className="ch"><b>{t(RC.data)}</b><span className="sp" /><span>{t(RC.dataSub)}</span></div><div className="mw-stack s"><div>
    <KvM l={t(RC.talked)} v={t(RC.ePplShort, { n: vm.data.talked })} /><KvM l={t(RC.events)} v={t(RC.eTimesShort, { n: vm.data.events })} /><KvM l={t(RC.stepsDone)} v={vm.data.steps} /></div></div></div>;
}

function premRowsM(rows: RevPremRow[], a: ReviewAct, t: T, locked: boolean): ReactNode[] {
  // 设计稿 KV()：连续的普通行装在一个 <div> 里；印付き / 正在改的行单独一块。
  const out: ReactNode[] = [];
  let group: ReactNode[] = [];
  const flush = () => { if (group.length) out.push(<div key={`g${out.length}`}>{group}</div>); group = []; };
  for (const r of rows) {
    const open = locked ? {} : go(() => a.edit(r.key));
    if (r.editing) {
      flush();
      out.push(<div key={r.key} className="mw-kv t"><span className="l">{r.label}</span><div className="v"><FieldBox cls="inp" value={r.editing.value} onChange={a.editValue} label={r.label} max={500} />
        <div className="mw-line" style={{ justifyContent: "flex-end", gap: 8, marginTop: 8 }}><XS on={() => a.edit(null)}>{t(FC.cancel)}</XS><XS p on={a.applyEdit}>{t(FC.apply)}</XS></div></div></div>);
      continue;
    }
    const value = r.edited !== null ? t(RC.toArrow, { a: r.value, b: r.edited }) : r.value;
    if (r.mark) {
      flush();
      const basis = basisText(r.mark, t);
      out.push(<div key={r.key} className="mw-kv t"><span className="l">{r.label}</span><div className="v"><span {...open}>{value}</span> <span className="ptag ask">{t(RC.maybe)}</span>
        {basis ? <div className="mw-p s">{basis}</div> : null}{r.mark.suggest ? <div style={{ marginTop: 6 }}><XS on={locked ? undefined : () => a.suggest(r.key)}>{t(RC.useSuggest, { v: r.mark.suggest })}</XS></div> : null}</div></div>);
      continue;
    }
    group.push(<div key={r.key} className={`mw-kv${longVal(value) ? " t" : ""}`} {...open}><span className="l">{r.label}</span><div className="v">{value}</div><span className="r">{t(r.src)}</span></div>);
  }
  flush();
  return out;
}

function mobileBody(vm: ReviewVM, a: ReviewAct, t: T): { body: ReactNode; bar: ReactNode } {
  if (vm.stage === "done") {
    const dn = vm.done!;
    return {
      bar: <BarM rows={[<span key="p" className="btnP " {...go(a.openPlan)}>{t(RC.openPlan)}<I n="right" /></span>]} />,
      body: <>
        <div className="card mw-stack"><div className="mw-chk"><div className="d"><i><I n="check" /></i><span><b>{t(RC.updated)}</b><br />{dn.earned ? t(RC.updatedSub, { d: dn.date, n: dn.earned }) : t(RC.updatedSubNoEarned, { d: dn.date })}</span></div></div></div>
        <div className="card"><div className="ch"><b>{t(RC.changes)}</b><span className="sp" />{dn.changes.length ? <span>{t(RC.accepted, { n: dn.accepted })}</span> : null}</div><div className="mw-stack s">
          {dn.changes.length ? <div>{dn.changes.map((r, i) => <KvM key={i} l={t(r.label)} v={t(r.value)} />)}</div> : <div className="mw-p s">{t(RC.noChangeDone)}</div>}</div></div>
        <div className="card"><div className="ch"><b>{t(RC.log)}</b></div><div className="mw-stack s"><div>{logRows(vm).map((r, i) => <KvM key={i} l={t(r.label)} v={t(r.value)} />)}</div></div></div>
        <div className="mw-p s" style={{ padding: "0 14px" }}>{t(RC.viewOnly)}</div>
      </>,
    };
  }
  if (vm.stage === "turn") {
    const tu = vm.turn!;
    const sub = unchangedText(tu, t);
    const tail = [t(RC.reflow), ...(tu.earned ? [t(RC.earnedLine, { n: tu.earned })] : [])].join(" · ");
    return {
      bar: <BarM rows={[<><span className={`btnS ${tu.manual ? "" : "off"}`} {...go(a.manual)}>{t(RC.manualShort)}</span><span className={`btnS ${tu.left > 0 && !vm.busy ? "" : "off"}`} {...go(a.again)}>{t(RC.againShort)}</span><span className="btnS " {...go(a.keep)}>{t(RC.keepShort)}</span></>,
        <span key="c" className={`btnP ${tu.canConfirm ? "" : "off"}`} {...go(a.confirm)}>{t(RC.confirm)}</span>]} />,
      body: <>
        <div className="bnr "><I n="refresh" /><div className="t2"><b>{tu.noChange ? t(RC.noChange) : t(RC.turnBanner, { k: tu.k, m: tu.m })}</b>{sub ? <span>{sub}</span> : null}</div></div>
        <div className="card mw-list"><div className="ch"><b>{t(RC.typesTitle)}</b><span className="sp" /><span>{t(RC.pickHintM)}</span></div>
          {tu.rows.map((x) => <div key={x.key} className="mw-row"><LtM icon={x.icon} /><div className="m"><b>{x.name}</b><div className="s"><span>{x.letter ? t({ j: [x.count, x.points] } as NsMsg) : t(x.sub)}</span></div></div>
            <span className="r">{x.toggle ? <span className="mw-line" style={{ gap: 6 }}><XS p={x.toggle.accepted} on={() => a.toggle(x.key, true)}><I n="check" /></XS><XS p={!x.toggle.accepted} on={() => a.toggle(x.key, false)}><I n="x" /></XS></span> : null}</span></div>)}
          <div className="mw-p s">{tail}</div></div>
        <QuotaM vm={vm} t={t} />
        {tu.sent.length ? <div className="card"><div className="ch"><b>{t(RC.sent)}</b></div><div className="mw-stack s"><div>{tu.sent.map((r, i) => { const v = t(r.value); return <KvM key={i} l={t(r.label)} v={v} wrap={longVal(v)} />; })}</div></div></div> : null}
      </>,
    };
  }
  const s = vm.send!;
  const locked = Boolean(s.usedUp) || vm.busy;
  const left = vm.quota.left;
  return {
    bar: <BarM nt={s.usedUp ? <><I n="info" />{t(s.usedUp)}</> : <><I n="layers" />{t(RC.sendNote, { from: left, to: Math.max(0, left - 1) })}</>} rows={[<span key="s" className={`btnP ${s.canSend ? "" : "off"}`} {...go(a.send)}><I n="sparkle" />{t(RC.send)}</span>]} />,
    body: <>
      <div className="card"><div className="ch"><b>{t(RC.premTitle)}</b><span className="sp" /><span>{t(RC.markLegendM)}</span></div><div className="mw-stack s"><div className="mw-p s">{leadText(s, t)}</div>
        {premRowsM(s.rows, a, t, locked)}</div></div>
      <div className="card mw-form"><div className="fld"><label>{t(RC.other)}</label><FieldBox cls="tarea mid" multi value={s.other} placeholder={t(RC.otherEx)} phStyle={{ color: "var(--ink-2)" }} onChange={locked ? null : a.other} label={t(RC.other)} max={1000} /></div></div>
      <QuotaM vm={vm} t={t} /><DataM vm={vm} t={t} />
    </>,
  };
}
