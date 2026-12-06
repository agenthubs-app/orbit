"use client";

// プランを手動で編集（新风格 · task-detail 稿 #61 #62；手机 62 63）：/app/plans/drafts/<draftId>/edit。
// DOM 与类名逐段照抄设计稿：
//   电脑 task-detail-new-style.html 的 MANUAL（SUB + ME_HEAD；ステップ tk4-er · 人物タイプと配点 tk4-et · 変更点 tk4-chg · 合計 · 说明）/ MANUAL_USED（bnr）
//   手机 task-detail-mobile.html 的 MANUALM（FULL + mwt4-er · mw-row al + mwt4-ba · mwt4-chg · BAR）/ MANUALM_USED（BNR）
// 数据与写入：edit-live.ts（与旧 PlanManualEditScreen 同一套接口）。外す确认 / タイプを追加 两个浮层设计稿没画：电脑 MDL（size s）、手机 SHEET。
import { useState, type CSSProperties, type DragEvent, type KeyboardEvent } from "react";

import type { LocalizedFixture } from "../../../../../../shared/mock/ns-design/fixture-locales";
import { useOrbitLanguage } from "../../../orbit-language-context";
import { planFlowCopy } from "../../../orbit-2026/copy/plan";
import { NsShell } from "../../NsShell";
import { useNsText, type NsTextFn } from "../../ns-ui";
import { useEscape, useMobile } from "../../overlays/ns-overlay";
import { I, TASK_RCOL, go } from "../task-frame";
import { useNsPlanEditLive, type EditAct } from "./edit-live";
import type { EditStepRow, EditTypeRow, EditVM } from "./edit-vm";
import { FC } from "./flow-copy";
import { BarM, FieldBox, GridD, HeadD, KvM, LtM, MdlD, NavM, SheetM, XS, off } from "./flow-parts";
import { RC } from "./rev-copy";

type T = NsTextFn;
const NOOP = new Proxy({}, { get: () => () => undefined }) as EditAct;
const BAD: CSSProperties = { color: "var(--bad)" };

export function NsPlanEditScreen({ draftId, fixture }: { draftId: string; fixture?: LocalizedFixture<EditVM> }) {
  const { language } = useOrbitLanguage();
  if (fixture && language !== "ja") fixture = fixture.locales?.[language] ?? fixture;
  return fixture ? <EditView vm={fixture} act={null} loadFailed={false} /> : <EditLive draftId={draftId} />;
}

function EditLive({ draftId }: { draftId: string }) {
  const live = useNsPlanEditLive(draftId);
  return <EditView vm={live.vm} act={live.act} loadFailed={live.loadFailed} />;
}

/** 变更点一行 → 跳到对应的行（电脑 / 手机两份 DOM 都在，取看得见的那个）。 */
function jump(anchor: string) {
  const all = Array.from(document.querySelectorAll<HTMLElement>(`[data-plan-anchor="${anchor}"]`));
  const target = all.find((el) => el.offsetParent !== null) ?? all[0];
  target?.scrollIntoView({ behavior: "smooth", block: "center" });
  target?.querySelector<HTMLElement>("input, textarea")?.focus();
}

function EditView({ vm, act, loadFailed }: { vm: EditVM | null; act: EditAct | null; loadFailed: boolean }) {
  const t = useNsText();
  const mobile = useMobile();
  const a = act ?? NOOP;
  const close = () => a.closeOverlay();
  useEscape(Boolean(vm?.overlay), close);
  const back = t(vm?.kind === "review" ? FC.back : RC.make);
  if (!vm) {
    const fail = loadFailed ? <div className="bnr bad"><I n="alert" /><span>{t(RC.eLoadFailed)}</span><span className="sp" /><span className="btn3" {...go(a.retry)}>{t(RC.retry)}</span></div> : null;
    return <NsShell active="sparkle" mainStyle={TASK_RCOL} rootClass="ns-x-task ns-x-mwt2"
      main={<><HeadD back={back} title={t(RC.eTitle)} sub={null} onBack={a.back} />{fail}</>}
      mobile={<><NavM back={back} title={t(RC.eTitle)} sub={null} onBack={a.back} />{fail}</>} mobileBare />;
  }
  const backLabel = t(vm.kind === "review" ? RC.eBackReview : RC.eBackDraft);
  const notice = vm.notice ? <div className="bnr bad"><I n="alert" /><span>{t(vm.notice.text)}</span>{vm.notice.retry || vm.notice.reload ? <><span className="sp" /><span className="btn3" {...go(vm.notice.reload ? a.reload : a.retry)}>{t(vm.notice.reload ? RC.loadLatest : RC.retry)}</span></> : null}</div> : null;

  if (vm.used) {
    const desktop = <><HeadD back={back} title={t(RC.eTitle)} sub={t(RC.eSub, { p: vm.purpose })} onBack={a.back} />
      <div className="bnr"><I n="info" /><span>{t(RC.eUsed)}</span><span className="sp" /><span className="btn3" {...go(a.back)}>{backLabel}</span></div></>;
    const mobileEl = <><NavM back={back} title={t(RC.eTitle)} sub={vm.purpose} onBack={a.back} />
      <div className="bnr "><I n="info" /><div className="t2"><b>{t(RC.eUsed)}</b></div><XS on={a.back}>{backLabel}</XS></div></>;
    return <NsShell active="sparkle" mainStyle={TASK_RCOL} rootClass="ns-x-task ns-x-mwt2" main={desktop} mobile={mobileEl} mobileBare />;
  }

  const desktop = <><HeadD back={back} title={t(RC.eTitle)} sub={t(RC.eSub, { p: vm.purpose })} onBack={a.back}
    right={<><span className="sp" /><span className="btn3" {...go(a.reset)}>{t(RC.eReset)}</span></>} />{notice}
    <GridD l={<><StepsCardD vm={vm} a={a} t={t} /><TypesCardD vm={vm} a={a} t={t} /></>} r={<RailD vm={vm} a={a} t={t} />} /></>;
  const mobileEl = <><NavM back={back} title={t(RC.eTitle)} sub={vm.purpose} onBack={a.back} />{notice}<BodyM vm={vm} a={a} t={t} /></>;
  const bar = <BarM nt={t(RC.eBarNote, { n: vm.changes.length, t: vm.total })} rows={[<span key="s" className={`btnP ${vm.canStart ? "" : "off"}`} {...go(a.start)}>{t(RC.eStart)}</span>]} />;
  const ov = overlayLayer(vm, a, t, mobile, close);
  return <NsShell active="sparkle" mainStyle={TASK_RCOL} rootClass="ns-x-task ns-x-mwt2" main={desktop} mobile={mobileEl} mobileBare
    mobileOverlay={<>{bar}{mobile ? ov : null}</>} layers={{ desktop: mobile ? null : ov, mobileOverlay: null, mobilePage: null }} />;
}

/* ============ 电脑 ============ */

function StepsCardD({ vm, a, t }: { vm: EditVM; a: EditAct; t: T }) {
  const [dragging, setDragging] = useState<string | null>(null);
  const single = vm.steps.length <= 1;
  return <div className="card" data-plan-anchor="plan-edit-steps"><div className="ch"><b>{t(RC.eSteps)}</b><span className="sp" /><span>{t(RC.eStepsHint)}</span></div>
    <div>{vm.steps.map((s, i) => {
      const keys = (e: KeyboardEvent) => {
        if (!e.altKey) return;
        if (e.key === "ArrowUp" && i > 0) { e.preventDefault(); a.moveStep(s.uid, i - 1); }
        if (e.key === "ArrowDown" && i < vm.steps.length - 1) { e.preventDefault(); a.moveStep(s.uid, i + 1); }
      };
      const drag = {
        draggable: true,
        onDragEnd: () => setDragging(null),
        onDragOver: (e: DragEvent) => e.preventDefault(),
        onDragStart: (e: DragEvent) => { setDragging(s.uid); e.dataTransfer.effectAllowed = "move"; },
        onDrop: (e: DragEvent) => { e.preventDefault(); if (dragging && dragging !== s.uid) a.moveStep(dragging, i); setDragging(null); },
        onKeyDown: keys,
      };
      const x = <span className="ib3 xs" style={off(single)} aria-label={t(planFlowCopy.removeStep)} {...go(() => a.removeStep(s.uid))}><I n="x" /></span>;
      const mv = s.mv ? <span className="tk4-mv">{t(s.mv)}</span> : <span />;
      if (s.isNew || s.open) {
        return <div key={s.uid} className="tk4-er" style={{ alignItems: "start" }} data-plan-anchor={`plan-edit-step-${s.uid}`} {...drag}>
          <span className="tk4-gr" style={{ marginTop: 8 }} /><i className="tk2-lt s" style={{ marginTop: 4 }}>{s.n}</i>
          <div className="m" style={{ gap: 6 }}>
            <FieldBox cls="inp" value={s.title} placeholder={t(RC.eStepName)} onChange={(v) => a.setTitle(s.uid, v)} label={t(RC.eStepName)} max={120} />
            <FieldBox cls="inp" value={s.done} placeholder={t(RC.eStepDone)} onChange={(v) => a.setDone(s.uid, v)} label={t(RC.eStepDone)} max={300} />
            {s.was ? <span>{t(RC.eWas, { v: s.was })}</span> : null}
            {s.isNew ? <><span>{t(RC.eStepTypes)}</span><div className="tk2-chips">{s.chips.map((c) => <span key={c.key} className={`tk2-chip${c.on ? " on" : ""}`} {...go(() => a.toggleStepType(s.uid, c.key))}>{c.label}</span>)}</div></> : null}
          </div>{mv}{x}</div>;
      }
      return <div key={s.uid} className="tk4-er" data-plan-anchor={`plan-edit-step-${s.uid}`} style={dragging === s.uid ? { opacity: 0.5 } : undefined} {...drag}>
        <span className="tk4-gr" /><i className="tk2-lt s">{s.n}</i>
        {s.editTitle
          ? <div className="m"><FieldBox cls="inp focus" value={s.title} onChange={(v) => a.setTitle(s.uid, v)} label={t(RC.eStepName)} max={120} /><span {...go(() => a.editTitle(s.uid))}>{t(RC.eWas, { v: s.was ?? "" })}</span></div>
          : <div className="m" {...go(() => a.editTitle(s.uid))}><b>{s.title}</b><span>{t(RC.eDone, { v: s.done })}</span></div>}
        {mv}{x}</div>;
    })}</div>
    <div className="tk2-s" style={{ marginTop: 8 }}><span className="btn3" style={off(!vm.canAddStep)} {...go(a.addStep)}><I n="plus" />{t(RC.eAddStep)}</span></div></div>;
}

function PinD({ x, a, t }: { x: EditTypeRow; a: EditAct; t: T }) {
  const overlay: CSSProperties = { position: "absolute", inset: 0, width: "100%", height: "100%", margin: 0, border: 0, outline: 0, padding: 0, font: "inherit", textAlign: "center", background: "transparent", color: "transparent", caretColor: "var(--ink)" };
  return <span className={`tk4-pin${x.pointsChanged ? " chg" : ""}`} style={{ position: "relative", ...(x.skipped ? { opacity: 0.5 } : null) }}>{x.input}
    <input inputMode="numeric" aria-label={t(planFlowCopy.pointsOf, { type: x.name })} aria-invalid={x.error ? true : undefined} disabled={x.skipped} value={x.input} style={overlay}
      onChange={(e) => a.setInput(x.key, e.target.value)} onBlur={() => a.commitPoints(x.key)} onKeyDown={(e) => { if (e.key === "Enter") a.commitPoints(x.key); }} /></span>;
}

function TypesCardD({ vm, a, t }: { vm: EditVM; a: EditAct; t: T }) {
  const unit = (x: EditTypeRow, n: number) => t(x.isEvent ? RC.eNTimes : RC.eNPpl, { n });
  const short = (x: EditTypeRow, n: number) => t(x.isEvent ? RC.eTimesShort : RC.ePplShort, { n });
  return <div className="card listcard" data-plan-anchor="plan-edit-types"><div className="ch"><b>{t(RC.eTypes)}</b><span className="sp" /><span>{t(RC.eTypesHint)}</span></div>
    <div className="thead tk4-et"><span>{t(RC.eThType)}</span><span>{t(RC.eThTarget)}</span><span>{t(RC.eThPoints)}</span><span>{t(RC.eThCompare)}</span><span /></div>
    <div className="lbody">{vm.types.map((x) => <div key={x.key} className="crow tk4-et" data-plan-anchor={`plan-edit-type-${x.key}`}>
      <div className="nm"><i className="tk2-lt">{x.letter ?? <I n="calendar" />}</i><div style={{ minWidth: 0 }}><b>{x.name}</b><span>{x.skipped ? t(planFlowCopy.skippedType) : t(x.sub)}</span>{x.error ? <span role="alert" style={BAD}>{t(x.error)}</span> : null}</div></div>
      <span className={`tk2-stp${x.countChanged ? " chg" : ""}`}><span style={off(!x.canDec)} aria-label={t(planFlowCopy.decrease, { type: x.name })} {...go(() => a.count(x.key, -1))}>−</span><b>{unit(x, x.count)}</b><span style={off(!x.canInc)} aria-label={t(planFlowCopy.increase, { type: x.name })} {...go(() => a.count(x.key, 1))}>＋</span></span>
      <PinD x={x} a={a} t={t} />
      <span className="tk4-ba">{x.p0 !== null ? <><s>{x.p0}</s> → <b>{x.points}</b></> : x.points}{x.c0 !== null ? <><br /><s>{short(x, x.c0)}</s> → <b>{short(x, x.count)}</b></> : null}</span>
      <span>{x.isEvent ? null : <span className="ib3 xs" style={off(!x.removable)} aria-label={t(planFlowCopy.removeType, { type: x.name })} {...go(() => a.askRemove(x.key))}><I n="x" /></span>}</span>
    </div>)}</div>
    <div className="tk2-tot">{vm.canAddType ? <span className="btn3" {...go(a.openAdd)}><I n="plus" />{t(RC.eAddType)}</span> : null}<span className="sp" /><span>{t(RC.total)} </span><b style={vm.total === 100 ? undefined : BAD}>{vm.total}</b><span>{t(RC.eOf100)}</span></div></div>;
}

function RailD({ vm, a, t }: { vm: EditVM; a: EditAct; t: T }) {
  return <>
    <div className="card"><div className="ch"><b><I n="pen" /> {t(RC.eChanges)}</b></div>
      {vm.changes.length ? vm.changes.map((c, i) => <div key={i} className="tk4-chg" {...go(() => jump(c.anchor))}><span className="t">{t(c.tag)}</span><span>{t(c.text)}</span></div>) : <div className="tk2-s">{t(planFlowCopy.noChanges)}</div>}</div>
    <div className="card"><div className="ch"><b>{t(RC.total)}</b><span className="sp" /><b className="tk4-cnt" style={{ font: "600 24px var(--num)", ...(vm.total === 100 ? null : BAD) }}>{vm.total}</b></div><div className="tk2-s">{t(RC.eTotalNote, { n: vm.changes.length })}</div>
      <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 12 }}><span className="btn3 p" style={off(!vm.canStart)} aria-busy={vm.busy || undefined} {...go(a.start)}>{t(RC.eStart)}</span></div></div>
    <div className="card"><div className="tk2-s">{t(RC.eSaved)}</div></div>
  </>;
}

/* ============ 手机 ============ */

function StepRowM({ s, a, t, single }: { s: EditStepRow; a: EditAct; t: T; single: boolean }) {
  const x = <span className="ib3 xs" style={off(single)} aria-label={t(planFlowCopy.removeStep)} {...go(() => a.removeStep(s.uid))}><I n="x" /></span>;
  let m;
  if (s.isNew || s.open) {
    m = <div className="m">
      <FieldBox cls="inp" value={s.title} placeholder={t(RC.eStepName)} onChange={(v) => a.setTitle(s.uid, v)} label={t(RC.eStepName)} max={120} />
      <FieldBox cls="inp" value={s.done} placeholder={t(RC.eStepDone)} onChange={(v) => a.setDone(s.uid, v)} label={t(RC.eStepDone)} max={300} />
      {s.was ? <span>{t(RC.eWas, { v: s.was })}</span> : null}
      {s.isNew ? <><span>{t(RC.eStepTypes)}</span><div className="mw-choice">{s.chips.map((c) => <span key={c.key} className={`mw-chip${c.on ? " on" : ""}`} aria-label={c.label} {...go(() => a.toggleStepType(s.uid, c.key))}>{c.letter}</span>)}</div></> : null}
    </div>;
  } else if (s.editTitle) {
    m = <div className="m"><FieldBox cls="inp focus" value={s.title} onChange={(v) => a.setTitle(s.uid, v)} label={t(RC.eStepName)} max={120} /><span {...go(() => a.editTitle(s.uid))}>{t(RC.eWas, { v: s.was ?? "" })}</span></div>;
  } else {
    m = <div className="m" {...go(() => a.editTitle(s.uid))}><b>{s.title}</b><span>{t(RC.eDone, { v: s.done })}</span></div>;
  }
  return <div className={`mwt4-er${s.isNew || s.open || s.editTitle ? " t" : ""}`} data-plan-anchor={`plan-edit-step-${s.uid}`}><span className="mwt4-gr" /><span className="mwt4-n">{s.n}</span>{m}{x}</div>;
}

function BodyM({ vm, a, t }: { vm: EditVM; a: EditAct; t: T }) {
  const step = (v: string, on: boolean, minus: () => void, plus: () => void, dec: boolean, inc: boolean) => <span className={`mw-step${on ? " on" : ""}`}><span className="ib3" style={off(!dec)} {...go(minus)}>−</span><b>{v}</b><span className="ib3" style={off(!inc)} {...go(plus)}>＋</span></span>;
  const short = (x: EditTypeRow, n: number) => t(x.isEvent ? RC.eTimesShort : RC.ePplShort, { n });
  const single = vm.steps.length <= 1;
  return <>
    <div className="mw-line" style={{ padding: "0 4px" }}><span className="mw-p s">{t(RC.eOnce)}</span><span className="sp" /><XS on={a.reset}>{t(RC.eReset)}</XS></div>
    <div className="card" data-plan-anchor="plan-edit-steps"><div className="ch"><b>{t(RC.eSteps)}</b><span className="sp" /><span>{t(RC.eStepsHintM)}</span></div>
      <div>{vm.steps.map((s) => <StepRowM key={s.uid} s={s} a={a} t={t} single={single} />)}</div>
      <div style={{ marginTop: 10, ...off(!vm.canAddStep) }}><XS on={a.addStep}><I n="plus" />{t(RC.eAddStep)}</XS></div></div>
    <div className="card mw-list" data-plan-anchor="plan-edit-types"><div className="ch"><b>{t(RC.eTypes)}</b></div><div className="mw-p s">{t(RC.eTypesHint)}</div>
      {vm.types.map((x) => <div key={x.key} className="mw-row al" data-plan-anchor={`plan-edit-type-${x.key}`}><LtM icon={x.icon} />
        <div className="m"><b>{x.name}</b><div className="s"><span className="mwt4-ba">{t(RC.eCompareM)}{x.p0 !== null ? <><s>{x.p0}</s> → <b>{x.points}</b></> : x.points}{x.c0 !== null ? <> · <s>{short(x, x.c0)}</s> → <b>{short(x, x.count)}</b></> : null}</span></div>
          {x.skipped ? <div className="s"><span>{t(planFlowCopy.skippedType)}</span></div> : null}{x.error ? <div className="s" role="alert"><span style={BAD}>{t(x.error)}</span></div> : null}</div>
        {x.isEvent ? <span /> : <span className="ib3 xs" style={off(!x.removable)} aria-label={t(planFlowCopy.removeType, { type: x.name })} {...go(() => a.askRemove(x.key))}><I n="x" /></span>}
        <div className="mw-line">{t(RC.eThTarget)}{step(t(x.isEvent ? RC.eNTimes : RC.eNPpl, { n: x.count }), x.countChanged, () => a.count(x.key, -1), () => a.count(x.key, 1), x.canDec, x.canInc)}<span className="sp" />{t(RC.eThPoints)}{step(t(RC.eNPts, { n: x.points }), x.pointsChanged, () => a.pointsBy(x.key, -5), () => a.pointsBy(x.key, 5), !x.skipped && x.points > 0, !x.skipped && x.points < 100)}</div></div>)}
      <div className="mw-stack">{vm.canAddType ? <div><XS on={a.openAdd}><I n="plus" />{t(RC.eAddType)}</XS></div> : null}<div className={`mw-big m${vm.total === 100 ? "" : " bad"}`}><span className="sp" /><span>{t(RC.total)}</span><b>{vm.total}</b><span>{t(RC.of100)}</span></div></div></div>
    <div className="card"><div className="ch"><b><I n="pen" />{t(RC.eChanges)}</b><span className="sp" /><span>{t(RC.eNItems, { n: vm.changes.length })}</span></div>
      <div>{vm.changes.length ? vm.changes.map((c, i) => <div key={i} className="mwt4-chg" {...go(() => jump(c.anchor))}><span className="t">{t(c.tag)}</span><span>{t(c.text)}</span></div>) : <div className="mw-p s">{t(planFlowCopy.noChanges)}</div>}</div></div>
    <div className="mw-p s" style={{ padding: "0 14px" }}>{t(RC.eSaved)}</div>
  </>;
}

/* ============ 浮层（设计稿没画：电脑 MDL s / 手机 SHEET） ============ */

function overlayLayer(vm: EditVM, a: EditAct, t: T, mobile: boolean, close: () => void) {
  const ov = vm.overlay;
  if (!ov) return null;
  if (ov.kind === "add") {
    const title = t(planFlowCopy.addTypeTitle);
    const empty = <p className={mobile ? "mw-p" : "tk2-p"}>{t(planFlowCopy.noMoreTypes)}</p>;
    if (mobile) return <SheetM title={title} close={close} body={ov.options.length ? <div className="mw-choice">{ov.options.map((o) => <span key={o.slot} className="mw-chip" {...go(() => a.addType(o.slot))}>{o.label}</span>)}</div> : empty} />;
    return <MdlD size="s" title={title} close={close} body={ov.options.length ? <div className="tk2-chips">{ov.options.map((o) => <span key={o.slot} className="tk2-chip" {...go(() => a.addType(o.slot))}>{o.label}</span>)}</div> : empty}
      foot={<><span className="sp" /><span className="btn3" {...go(close)}>{t(RC.eCancel)}</span></>} />;
  }
  const title = t(planFlowCopy.removeTitleWeb, { letter: ov.letter });
  const obj = t(planFlowCopy.removeSub, { name: ov.name, points: ov.points });
  const val = (r: (typeof ov.rows)[number]) => (r.from !== null ? t(RC.toArrow, { a: r.from, b: r.to }) : String(r.to));
  if (mobile) {
    return <SheetM title={title} close={close} body={<><div className="mw-obj"><span className="mw-ic sq"><b>{ov.letter}</b></span><div className="m"><b>{obj}</b></div><span /></div><p className="mw-p">{t(ov.body)}</p>
      <div>{ov.rows.map((r) => <KvM key={r.key} l={r.name} v={val(r)} />)}<KvM l={t(RC.total)} v={String(ov.total)} /></div><p className="mw-p s">{t(ov.note)}</p></>}
      foot={<><span className="btnS " {...go(close)}>{t(RC.eCancel)}</span><span className="btnP " {...go(a.confirmRemove)}>{t(planFlowCopy.removeConfirm)}</span></>} />;
  }
  return <MdlD size="s" title={title} close={close} body={<><div className="tk3-obj"><i className="tk2-lt">{ov.letter}</i><div className="m"><b>{obj}</b></div><span /></div><p className="tk2-p">{t(ov.body)}</p>
    {ov.rows.map((r) => <div key={r.key} className="tk2-pl"><b>{r.name}</b><span className="sp" /><em>{val(r)}</em></div>)}<div className="tk2-pl"><b>{t(RC.total)}</b><span className="sp" /><em>{ov.total}</em></div><p className="tk2-p">{t(ov.note)}</p></>}
    foot={<><span className="sp" /><span className="btn3" {...go(close)}>{t(RC.eCancel)}</span><span className="btn3 p" {...go(a.confirmRemove)}>{t(planFlowCopy.removeConfirm)}</span></>} />;
}
