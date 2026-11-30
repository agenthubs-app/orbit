"use client";

// Task › To-do 的浮层与状态（NSW4-E part 3）。DOM 与类名逐段照抄设计稿：
//   电脑 task-detail-new-style.html #8 下書き / #9 下書き·AI 利用不可（DRW 'w'）、#10 送りましたか（NEXT 'sent'）、#11 行にホバー → 完了 → ひとこと（.pop）、
//        #12 Toast、#15 期限超過をまとめて明日へ（MDL 's'）、#16 フォロー完了（MDL 'l'）、#17 / #18 日程提案 ① / ③（MDL 'l'）
//   手机 task-detail-mobile.html 9 / 10 下書き（整页）、11 送りましたか、12 完了 → ひとこと（底部面板）、13 Toast、16 まとめて明日へ（底部面板）、
//        17 フォロー完了（整页）、18 / 19 日程提案 ① / ③（整页）
// 逻辑沿用现有组件（行为不变）：下書き = orbit-2026/todo/TodoDraftDrawer（只在本页保存、复制、mailto，永不代发，AI 下書き 不可用）；
//   フォロー完了 = FollowupCompletionModal（relationship-followup client / actions：/api/encounters 存メモ、complete 写 outcome）；
//   まとめて明日へ = TaskListWorkspace.moveOverduePage（loadTask → taskTomorrowPatch → updateSchedule，逐条）；
//   日程提案 = MeetingProposalModal 的新建流程（schedulingRulesFor + availabilityGrid + client.create）；ひとこと = 人物ページ「交流を記録」同一写法（PATCH /api/contacts/<id> note）。
import { useLayoutEffect, useRef, type ReactNode } from "react";

import { Av } from "../../ns-avatar";
import type { NsTextFn } from "../../ns-ui";
import type { NsLayers } from "../../overlays/ns-overlay";
import { I, go } from "../task-frame";
import { OV } from "./tk-copy";
import { TkDrawer, TkFn, TkInp, TkKv, TkMObj, TkMObjCard, TkModal, TkObj, TkSheet, TkTextArea, tkFullPage, tkOff, useTkDismiss, useTkPlace } from "./tk-ui";
import type { NsDraftVM, NsFollowKind, NsFollowMedium, NsFollowVM, NsMoveVM, NsNoteVM, NsProposeVM, NsSentVM, NsTkTag } from "./overlays-vm";

type T = NsTextFn;
const tagD = (tag: NsTkTag | null, t: T) => (tag ? <span className={`ptag ${tag.kind}`}>{t(tag.label)}</span> : null);
const tagM = (tag: NsTkTag | null, t: T) => (tag ? <span className={`ptag ${tag.mobileKind}`}>{t(tag.label)}</span> : null);

// ———————————————————————— 下書き ————————————————————————
export interface DraftHandlers { onChange: (d: NsDraftVM) => void; onClose: () => void; onSave: () => void; onCopy: () => void; onOpenMail: () => void; canMail: boolean; designFocus: boolean }
export function draftLayers(vm: NsDraftVM, h: DraftHandlers, t: T): NsLayers {
  const edit = (p: Partial<NsDraftVM>) => h.onChange({ ...vm, ...p });
  const fields = (mobile: boolean) => <>
    <div className="fld"><label>{t(OV.to)}</label><TkInp value={vm.to} onChange={(v) => edit({ to: v })} label={t(OV.to)} type="email" maxLength={254} /></div>
    <div className="fld"><label>{t(OV.subject)}</label><TkInp value={vm.subject} onChange={(v) => edit({ subject: v })} label={t(OV.subject)} maxLength={998} /></div>
    <div className="fld"><label>{t(OV.body)}</label><TkTextArea cls={mobile ? "tall" : "tk2-tall"} focus={h.designFocus && vm.ai} value={vm.body} onChange={(v) => edit({ body: v })} label={t(OV.body)} maxLength={50000} />{vm.basic ? <div className="hint">{t(OV.basicHint)}</div> : null}</div>
  </>;
  const tone = (cls: string) => <div className={vm.ai ? cls : `${cls} ${cls === "tk2-row" ? "tk2-dis" : "off"}`}><span className="seg3"><span className="on">{t(OV.polite)}</span><span>{t(OV.casual)}</span></span><span className="btn3"><I n="sparkle" />{t(OV.rewrite)}</span></div>;
  const mail = { ...go(h.onOpenMail), style: tkOff(!h.canMail) };
  const desktop = (
    <TkDrawer wide title={t(OV.draftTitle)} sub={t(OV.fromMove)} onClose={h.onClose}
      foot={<><span className="sp" /><span className="btn3" {...go(h.onSave)}>{t(OV.saveDraft)}</span><span className="btn3" {...go(h.onCopy)}><I n="check" />{t(OV.copy)}</span><span className="btn3 p" {...mail}><I n="mail" />{t(OV.openMail)}</span></>}>
      {vm.contact ? <TkObj lead={<Av cls="avM m" t={vm.contact.initial} seed={vm.contact.id} />} b={vm.contact.name} s={vm.contact.sub} r={tagD(vm.tag, t)} /> : null}
      {vm.ai ? null : <div className="bnr warn"><I n="alert" /><span>{t(OV.aiOff)}</span></div>}
      {fields(false)}
      <div className="fld"><label>{t(OV.tone)}</label>{tone("tk2-row")}</div>
      <div className="tk2-s" style={{ display: "flex", alignItems: "center", gap: 5 }}><I n="lock" /></div>
    </TkDrawer>
  );
  const page = tkFullPage({
    back: "Task", title: t(OV.draftTitle), sub: t(OV.fromMove), onBack: h.onClose,
    body: <div className="card mw-form">
      {vm.contact ? <TkMObj lead={<Av cls="avM" t={vm.contact.initial} seed={vm.contact.id} />} b={vm.contact.name} s={vm.contact.sub} r={tagM(vm.tag, t)} /> : null}
      {vm.ai ? null : <div className="bnr warn"><I n="alert" /><div className="t2"><b>{t(OV.aiOff)}</b></div></div>}
      {fields(true)}
      <div className="fld"><label>{t(OV.tone)}</label>{tone("mw-line")}</div>
    </div>,
    rows: [<><span className="btnS" {...go(h.onSave)}>{t(OV.saveDraft)}</span><span className="btnS" {...go(h.onCopy)}><I n="check" />{t(OV.copy)}</span></>, <span className="btnP" {...mail}><I n="mail" />{t(OV.openMail)}</span>],
  });
  return { desktop, mobilePage: page };
}

// ———————————————————————— 送りましたか？（今日の一手 卡原地） ————————————————————————
export function NsSentCardD({ vm, pager, onYes, onNo, t }: { vm: NsSentVM; pager: ReactNode; onYes: () => void; onNo: () => void; t: T }) {
  return (
    <div className="card nm2">
      <div className="ch"><b>{t({ ja: "今日の一手", zh: "今日一步", en: "Today's move" })}</b>{pager}</div>
      <div className="tt">{vm.name ? t(OV.sentQ, { name: vm.name }) : t(OV.sentQ, { name: vm.to || vm.subject })}</div>
      <div className="rsn"><I n="mail" />{t(OV.sentAt, { t: vm.at })}</div>
      <TkObj lead={<Av cls="avM m" t={vm.initial} seed={vm.seed} />} b={vm.subject} s={vm.to} sm />
      <div className="acts"><span className="btnP" {...go(onYes)}><I n="check" />{t(OV.yesSent)}</span><span className="btnS" {...go(onNo)}>{t(OV.notYet)}</span></div>
    </div>
  );
}
export function NsSentCardM({ vm, dots, onYes, onNo, t }: { vm: NsSentVM; dots: ReactNode; onYes: () => void; onNo: () => void; t: T }) {
  return (
    <div className="card mw-nudge">
      <div className="ch"><b>{t({ ja: "今日の一手", zh: "今日一步", en: "Today's move" })}</b><span className="sp" />{dots}</div>
      <h4>{vm.name ? t(OV.sentQ, { name: vm.name }) : t(OV.sentQ, { name: vm.to || vm.subject })}</h4>
      <p className="mw-p s">{t(OV.sentAtM, { k: vm.kindLabel ? t(vm.kindLabel) : vm.subject, t: vm.at })}</p>
      <div className="ft"><span className="sp" /><span className="btn3 xs" {...go(onNo)}>{t(OV.notYet)}</span><span className="btn3 xs p" {...go(onYes)}><I n="check" />{t(OV.yesSent)}</span></div>
    </div>
  );
}

// ———————————————————————— 完了 → ひとこと ————————————————————————
/** 电脑：贴在那一行「完了」下方的 Popover（行带 .on.tk2-hv，「完了」的格子 = .anc）。 */
export function NsNotePop({ vm, text, setText, onSkip, onRecord, busy, designFocus, t }: { vm: NsNoteVM; text: string; setText: (v: string) => void; onSkip: () => void; onRecord: () => void; busy: boolean; designFocus: boolean; t: T }) {
  const pop = useRef<HTMLDivElement>(null);
  const anchor = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => { anchor.current = document.querySelector<HTMLElement>(`[data-ns-row="${CSS.escape(vm.rowId)}"] .act`); });
  useTkPlace(true, anchor, pop, {}, [vm.rowId]);
  useTkDismiss(!busy, onSkip, [pop, anchor]);
  return (
    <div className="pop" ref={pop}><div className="tk2-pf">
      <TkObj lead={<Av cls="avM m" t={vm.contact.initial} seed={vm.contact.id} />} b={vm.contact.name} s={vm.contact.sub} r={<><I n="check" />{t(OV.doneIt)}</>} sm />
      <div className="fld"><label>{t(OV.noteLabel)}</label><TkInp value={text} onChange={setText} label={t(OV.noteLabel)} placeholder={t(OV.notePh)} focus={designFocus} maxLength={2000} onEnter={onRecord} autoFocus={!designFocus} /><div className="hint">{t(OV.noteHint, { name: vm.contact.name })}</div></div>
      <div className="tk2-pa"><span className="btn3 xs" {...go(onSkip)} style={tkOff(busy)}>{t(OV.skip)}</span><span className="btn3 xs p" {...go(onRecord)} style={tkOff(busy)}>{t(OV.record)}</span></div>
    </div></div>
  );
}
/** 手机：底部面板「完了にしました」。 */
export function NsNoteSheet({ vm, text, setText, onSkip, onRecord, busy, designFocus, t }: { vm: NsNoteVM; text: string; setText: (v: string) => void; onSkip: () => void; onRecord: () => void; busy: boolean; designFocus: boolean; t: T }) {
  return (
    <TkSheet title={t(OV.doneIt)} onClose={onSkip} busy={busy} ft={<><span className="btnS" {...go(onSkip)} style={tkOff(busy)}>{t(OV.skip)}</span><span className="btnP" {...go(onRecord)} style={tkOff(busy)}>{t(OV.record)}</span></>}>
      <TkMObj lead={<Av cls="avM" t={vm.contact.initial} seed={vm.contact.id} />} b={vm.contact.name} s={vm.contact.sub} />
      <div className="fld"><label>{t(OV.noteLabel)}</label><TkInp value={text} onChange={setText} label={t(OV.noteLabel)} placeholder={t(OV.notePh)} focus={designFocus} maxLength={2000} onEnter={onRecord} /><div className="hint">{t(OV.noteHint, { name: vm.contact.name })}</div></div>
    </TkSheet>
  );
}

// ———————————————————————— 期限超過をまとめて明日へ ————————————————————————
export function moveLayers(vm: NsMoveVM, h: { onClose: () => void; onConfirm: () => void; busy: boolean; error: string | null }, t: T): NsLayers {
  const first = vm.rows[0]!;
  const sub = vm.rows.length > 1 ? `${t(first.kind)} · +${vm.rows.length - 1}` : t(first.kind);
  const arrow = <>{first.from} → <b>{vm.to}</b></>;
  const lead = (cls: string) => (first.initial ? <Av cls={cls} t={first.initial} seed={first.seed} /> : <span className={cls === "avM m" ? "nic" : "mw-ic sq"}><I n="task" /></span>);
  const err = h.error ? <div className="bnr warn"><I n="alert" /><span>{h.error}</span></div> : null;
  return {
    desktop: (
      <TkModal size="s" title={t(OV.moveTitle)} onClose={h.onClose} busy={h.busy} foot={<><span className="sp" /><span className="btn3" {...go(h.onClose)} style={tkOff(h.busy)}>{t(OV.cancel)}</span><span className="btn3 p" {...go(h.onConfirm)} style={tkOff(h.busy)}>{t(OV.moveOk)}</span></>}>
        {err}<TkObj lead={lead("avM m")} b={first.title} s={sub} r={<span className="tk3-arr">{arrow}</span>} />
        <p className="tk2-p">{t(OV.moveMsg, { n: vm.rows.length })}</p>
      </TkModal>
    ),
    mobileOverlay: (
      <TkSheet title={t(OV.moveTitle)} onClose={h.onClose} busy={h.busy} ft={<><span className="btnS" {...go(h.onClose)} style={tkOff(h.busy)}>{t(OV.cancel)}</span><span className="btnP" {...go(h.onConfirm)} style={tkOff(h.busy)}>{t(OV.moveOk)}</span></>}>
        <TkMObj lead={lead("avM")} b={first.title} s={sub} r={arrow} />
        <p className="mw-p">{t(OV.moveMsg, { n: vm.rows.length })}</p>
        {h.error ? <div className="mw-note"><span>{h.error}</span></div> : null}
      </TkSheet>
    ),
  };
}

// ———————————————————————— フォロー完了 ————————————————————————
const MEDIA: [NsFollowMedium, string, keyof typeof OV][] = [["email", "mail", "email"], ["phone", "phone", "phone"], ["met", "users", "met"], ["message", "msg", "message"]];
const KINDS: [NsFollowKind, string, keyof typeof OV, keyof typeof OV, keyof typeof OV][] = [
  ["next_task", "refresh", "cont", "contS", "contS"], ["active", "target", "active", "activeS", "activeS"],
  ["nurture", "calendar", "nurture", "nurtureS", "nurtureSM"], ["archived", "inbox", "archive", "archiveS", "archiveS"],
];
const DAYS: [3 | 7 | 14, keyof typeof OV][] = [[3, "d3"], [7, "d7"], [14, "d14"]];
export interface FollowHandlers {
  onChange: (vm: NsFollowVM) => void; onClose: () => void; onSaveNote: () => void; onComplete: () => void;
  noteSaved: boolean; busy: boolean; canComplete: boolean; error: string | null; loading: boolean;
  /** 归档确认（设计稿未画；与旧弹窗同一确认）。 */
  archiveOk: boolean; setArchiveOk: (v: boolean) => void;
}
export function followLayers(vm: NsFollowVM, h: FollowHandlers, t: T): NsLayers {
  const edit = (p: Partial<NsFollowVM>) => h.onChange({ ...vm, ...p });
  const chipsD = <div className="tk2-chips">{MEDIA.map(([k, icon, l]) => <span key={k} className={`tk2-chip${vm.medium === k ? " on" : ""}`} role="radio" aria-checked={vm.medium === k} {...go(() => !h.noteSaved && edit({ medium: k }))}><I n={icon} />{t(OV[l])}</span>)}</div>;
  const chipsM = <div className="mw-choice">{MEDIA.map(([k, icon, l]) => <span key={k} className={`mw-chip${vm.medium === k ? " on" : ""}`} role="radio" aria-checked={vm.medium === k} {...go(() => !h.noteSaved && edit({ medium: k }))}><I n={icon} />{t(OV[l])}</span>)}</div>;
  const note = <TkTextArea value={vm.note} onChange={(v) => edit({ note: v })} label={t(OV.noteLabel)} maxLength={5000} disabled={h.noteSaved || h.busy} />;
  const saveNote = (cls: string) => <span className={cls} {...go(h.onSaveNote)} style={tkOff(h.noteSaved || h.busy || !vm.medium || !vm.note.trim())}>{t(OV.saveMemo)}</span>;
  const nextFields = (chips: (on: boolean, label: string, k: number, pick: () => void) => ReactNode, wrap: (x: ReactNode) => ReactNode) => vm.kind === "active"
    ? <div className="fld"><label>{t(OV.next)}</label><TkInp value={vm.goal} onChange={(v) => edit({ goal: v })} label={t(OV.active)} maxLength={2000} /></div>
    : vm.kind === "archived"
      ? <div className="fld"><label>{t(OV.archive)}</label><span className={`tk2-chip${h.archiveOk ? " on" : ""}`} role="checkbox" aria-checked={h.archiveOk} {...go(() => h.setArchiveOk(!h.archiveOk))}><I n="check" />{t(OV.archiveS)}{vm.others ? ` (${vm.others})` : ""}</span></div>
      : <>
        <div className="fld"><label>{t(OV.nextTask)}</label><TkInp value={vm.nextTitle} onChange={(v) => edit({ nextTitle: v })} label={t(OV.nextTask)} maxLength={500} /></div>
        <div className="fld"><label>{t(OV.nextDate)}</label>{wrap(DAYS.map(([d, l], k) => chips(vm.nextDays === d, t(OV[l]), k, () => edit({ nextDays: d }))))}</div>
      </>;
  const err = h.error ? <div className="bnr warn"><I n="alert" /><span>{h.error}</span></div> : null;
  const lead = (cls: string) => <Av cls={cls} t={vm.contact.initial} seed={vm.contact.id} />;
  const rD = <>{tagD(vm.tag, t)}{vm.due ? <span>{t({ ja: "期限 {d}", zh: "期限 {d}", en: "Due {d}" }, { d: vm.due })}</span> : null}</>;
  const loading = <div className="none"><I n="info" />…</div>;
  const desktop = (
    <TkModal size="l" title={t(OV.followTitle)} onClose={h.onClose} busy={h.busy}
      foot={<><TkFn icon="info" text={t(OV.separate)} /><span className="btn3" {...go(h.onClose)} style={tkOff(h.busy)}>{t(OV.later)}</span><span className="btn3 p" {...go(h.onComplete)} style={tkOff(!h.canComplete)}>{t(OV.completeNext)}</span></>}>
      {err}
      <TkObj lead={lead("avM m")} b={vm.title} s={[vm.contact.sub, vm.promise].filter(Boolean).join(" · ")} r={rD} />
      {h.loading ? loading : <div className="tk2-2c">
        <div><div className="sect">{t(OV.did)}</div>{chipsD}
          <div className="fld"><label>{t(OV.noteLabel)}</label>{note}<div className="hint">{t(OV.followHint)}</div></div>
          <div className="tk2-pa">{saveNote("btn3 xs")}</div></div>
        <div><div className="sect">{t(OV.next)}</div><div className="tk2-ocs">
          {KINDS.map(([k, icon, b, s]) => <div key={k} className={`ocard${vm.kind === k ? " on" : ""}`} role="radio" aria-checked={vm.kind === k} {...go(() => edit({ kind: k }))}><I n={icon} /><div><b>{t(OV[b])}</b><span>{t(OV[s])}</span></div></div>)}</div>
          {nextFields((on, label, k, pick) => <span key={k} className={`tk2-chip${on ? " on" : ""}`} role="radio" aria-checked={on} {...go(pick)}>{label}</span>, (x) => <div className="tk2-chips">{x}</div>)}</div>
      </div>}
    </TkModal>
  );
  const pick = (on: boolean, b: string, s: string, onClick: () => void, key: string) => <div key={key} className={`mw-pick${on ? " on" : ""}`} role="radio" aria-checked={on} {...go(onClick)}><span className={`opt rd${on ? " on" : ""}`}><i /></span><div className="m"><b>{b}</b>{s ? <span>{s}</span> : null}</div></div>;
  const page = tkFullPage({
    back: "Task", title: t(OV.followTitle), onBack: h.onClose, note: <I n="info" />,
    body: <>
      {h.error ? <div className="bnr warn"><I n="alert" /><div className="t2"><b>{h.error}</b></div></div> : null}
      <TkMObjCard lead={lead("avM m")} b={vm.title} s={[vm.contact.sub, vm.due ? t({ ja: "期限 {d}", zh: "期限 {d}", en: "Due {d}" }, { d: vm.due }) : null].filter(Boolean).join(" · ")} r={tagM(vm.tag, t)} note={vm.promise ?? undefined} />
      {h.loading ? null : <>
        <div className="card"><div className="ch"><b>{t(OV.did)}</b></div><div className="mw-form">{chipsM}
          <div className="fld"><label>{t(OV.noteLabel)}</label>{note}<div className="hint">{t(OV.followHintM)}</div><div className="mw-btns">{saveNote("btn3 xs")}</div></div></div></div>
        <div className="card"><div className="ch"><b>{t(OV.next)}</b></div><div className="mw-form">
          <div className="mw-ml">{KINDS.map(([k, , b, , s]) => pick(vm.kind === k, t(OV[b]), t(OV[s]), () => edit({ kind: k }), k))}</div>
          {nextFields((on, label, k, p) => <span key={k} className={`mw-chip${on ? " on" : ""}`} role="radio" aria-checked={on} {...go(p)}>{label}</span>, (x) => <div className="mw-choice">{x}</div>)}</div></div>
      </>}
    </>,
    rows: [<><span className="btnS" {...go(h.onClose)} style={tkOff(h.busy)}>{t(OV.later)}</span><span className="btnP" {...go(h.onComplete)} style={tkOff(!h.canComplete)}>{t(OV.completeNext)}</span></>],
  });
  return { desktop, mobilePage: page };
}

// ———————————————————————— 日程提案 ① / ③ ————————————————————————
export interface ProposeHandlers {
  onClose: () => void; onNext: () => void; onBack: () => void; onSave: () => void;
  onDuration: (n: number) => void; onCell: (row: number, col: number) => void; onDay: (d: number) => void; onTime: (k: number) => void; onRemove: (k: number) => void;
  onPrevMonth: () => void; onNextMonth: () => void; onRules: () => void;
  setFormat: (k: NsProposeVM["formatKind"]) => void; setPlace: (v: string) => void;
  canNext: boolean; busy: boolean; error: string | null; loading: boolean;
}
const FORMATS: [NsProposeVM["formatKind"], { ja: string; zh: string; en: string }][] = [
  ["video", { ja: "オンライン", zh: "线上", en: "Online" }], ["in_person", { ja: "対面", zh: "当面", en: "In person" }], ["phone", { ja: "電話", zh: "电话", en: "Phone" }],
];
export function proposeLayers(vm: NsProposeVM, h: ProposeHandlers, t: T): NsLayers {
  const steps = [OV.stepPick, OV.stepFormat, OV.stepReview];
  const stpD = <div className="stp">{steps.flatMap((s, i) => [i ? <span key={`l${i}`} className="ln" /> : null, <span key={i} className={`st${i + 1 < vm.step ? " done" : i + 1 === vm.step ? " cur" : ""}`}><i>{i + 1 < vm.step ? <I n="check" /> : i + 1}</i>{t(s)}</span>])}</div>;
  const stpM = <div className="mw-stp" style={{ ["--n" as string]: 3 }}><div className="t"><b>{t(steps[vm.step - 1]!)}</b><span className="sp" /><em>{vm.step} / 3</em></div><div className="trk">{steps.map((_, i) => <i key={i} className={i + 1 < vm.step ? "done" : i + 1 === vm.step ? "cur" : ""} />)}</div><div className="lbs">{steps.map((s, i) => <span key={i} className={i + 1 < vm.step ? "done" : i + 1 === vm.step ? "cur" : ""}>{t(s)}</span>)}</div></div>;
  const orbitTag = vm.orbit ? <span className="ptag goal">Orbit</span> : null;
  const objD = <TkObj lead={<Av cls="avM m" t={vm.contact.initial} seed={vm.contact.id} />} b={vm.contact.name} s={vm.contact.sub} r={orbitTag} />;
  const objM = <TkMObjCard lead={<Av cls="avM m" t={vm.contact.initial} seed={vm.contact.id} />} b={vm.contact.name} s={vm.contact.sub} r={orbitTag} />;
  const errD = h.error ? <div className="bnr warn"><I n="alert" /><span>{h.error}</span></div> : null;
  const errM = h.error ? <div className="bnr warn"><I n="alert" /><div className="t2"><b>{h.error}</b></div></div> : null;
  const n = vm.chosen.length;
  const durChip = (cls: string) => vm.durations.map((d) => <span key={d} className={`${cls}${vm.duration === d ? " on" : ""}`} role="radio" aria-checked={vm.duration === d} {...go(() => h.onDuration(d))}>{t(OV.minutes, { n: d })}</span>);
  const formatLabel = t(FORMATS.find(([k]) => k === vm.formatKind)![1]);
  const placeLabel = vm.formatKind === "video" ? t(OV.link) : vm.formatKind === "phone" ? t({ ja: "電話番号", zh: "电话号码", en: "Phone number" }) : t(OV.place);
  const formatFields = (mobile: boolean) => <>
    <div className="fld"><label>{t(OV.format)}</label><span className="seg3" style={mobile ? undefined : { justifySelf: "start" }}>{FORMATS.map(([k, l]) => <span key={k} className={vm.formatKind === k ? "on" : ""} {...go(() => h.setFormat(k))}>{t(l)}</span>)}</span></div>
    <div className="fld"><label>{placeLabel}</label><TkInp value={vm.place} onChange={h.setPlace} label={placeLabel} maxLength={vm.formatKind === "video" ? 2048 : 500} /></div>
    {vm.formatKind === "video" ? <div className="tk2-s">{t(OV.proposeLink)}</div> : null}
  </>;
  // ——— 电脑 ———
  const pickD = <>
    <div className="tk2-row"><span className="tk2-s">{vm.rules}</span><a className="tk2-go" {...go(h.onRules)}>{t(OV.change)}<I n="right" /></a><span className="sp" /><span className="tk2-s">{t(OV.duration)}</span><span className="tk2-chips">{durChip("tk2-chip")}</span></div>
    <div className="tk2-pk"><span />{vm.days.map((d) => <span key={d}>{d}</span>)}
      {vm.rows.map((r, ri) => [<span key={`t${ri}`} className="t">{r.label}</span>, ...r.cells.map((c, ci) => <i key={`${ri}:${ci}`} className={c} {...(c === "b" || c === "o" ? {} : { role: "button", tabIndex: 0, onClick: () => h.onCell(ri, ci) })} />)])}</div>
    <div className="tk2-row"><span className="tk2-pkl"><span><i />{t(OV.legendFree)}</span><span><i className="b" />{t(OV.legendBusy)}</span><span><i className="o" />{t(OV.legendOff)}</span><span><i className="p" />{t(OV.legendPick)}</span></span><span className="sp" />{vm.seeded ? <span className="tk2-s">{t(OV.seeded)}</span> : null}</div>
  </>;
  const reviewD = <>
    <div><div className="tk2-kv"><span>{t(OV.format)}</span><div>{formatLabel} · {t(OV.minutes, { n: vm.duration })}</div><span className="btn3 xs" {...go(h.onBack)}>{t(OV.change)}</span></div>
      {vm.place ? <div className="tk2-kv"><span>{placeLabel}</span><div>{vm.place}</div><span className="btn3 xs" {...go(h.onBack)}>{t(OV.change)}</span></div> : null}
      <div className="tk2-kv"><span>{t(OV.cands)}</span><div><span className="tk2-chips">{vm.chosen.map((c) => <span key={c.range} className="tk2-chip">{c.range}</span>)}</span></div><span className="btn3 xs" {...go(() => { h.onBack(); h.onBack(); })}>{t(OV.change)}</span></div></div>
    <div className="bnr"><I n="info" /><span>{t(OV.proposeInfo)}</span>{vm.orbit ? <span className="sub">{t(OV.proposeInbox, { name: vm.contact.name.split(" ")[0]! })}</span> : null}</div>
    {vm.formatKind === "video" ? <div className="tk2-s">{t(OV.proposeLink)}</div> : null}
  </>;
  const footD = vm.step === 3
    ? <><TkFn icon="lock" text={t(OV.noEntry)} /><span className="btn3" {...go(h.onBack)} style={tkOff(h.busy)}>{t(OV.back)}</span><span className="btn3 p" {...go(h.onSave)} style={tkOff(h.busy || !h.canNext)}>{t(OV.saveProposal)}</span></>
    : vm.step === 2
      ? <><TkFn icon="calendar" text={t(OV.sendN, { n, m: vm.duration })} /><span className="btn3" {...go(h.onBack)}>{t(OV.back)}</span><span className="btn3 p" {...go(h.onNext)} style={tkOff(!h.canNext)}>{t(OV.nextStep)}</span></>
      : <><TkFn icon="calendar" text={t(OV.sendN, { n, m: vm.duration })} /><span className="btn3" {...go(h.onClose)}>{t(OV.cancel)}</span><span className="btn3 p" {...go(h.onNext)} style={tkOff(!h.canNext)}>{t(OV.nextStep)}</span></>;
  const desktop = (
    <TkModal size="l" title={t(OV.proposeTitle)} sub={vm.step === 1 ? t(OV.proposeSub) : undefined} onClose={h.onClose} busy={h.busy} foot={footD}>
      {objD}{stpD}{errD}
      {h.loading ? <div className="none"><I n="info" />…</div> : vm.step === 1 ? pickD : vm.step === 2 ? formatFields(false) : reviewD}
    </TkModal>
  );
  // ——— 手机 ———
  const dpM = <div className="mw-dp">
    <div className="hd"><b>{vm.month.title}</b><span className="sp" /><span className="ib3 xs" {...go(h.onPrevMonth)}><I n="left" /></span><span className="ib3 xs" {...go(h.onNextMonth)}><I n="right" /></span></div>
    <div className="cal">{[{ ja: "日", zh: "日", en: "S" }, { ja: "月", zh: "一", en: "M" }, { ja: "火", zh: "二", en: "T" }, { ja: "水", zh: "三", en: "W" }, { ja: "木", zh: "四", en: "T" }, { ja: "金", zh: "五", en: "F" }, { ja: "土", zh: "六", en: "S" }].map((w, k) => <span key={`w${k}`} className="w">{t(w)}</span>)}
      {Array.from({ length: vm.month.lead }, (_, k) => <span key={`l${k}`} />)}
      {vm.month.days.map((d) => <span key={d.d} className={[d.on ? "pk" : "", d.free ? "free" : "off", d.has ? "has" : ""].join(" ")} {...(d.free ? go(() => h.onDay(d.d)) : {})}>{d.d}</span>)}</div>
    <div className="mw-grp t">{vm.month.dayTitle}</div><div className="tm">{vm.month.times.map((x, k) => <span key={x.t} className={x.on ? "on" : ""} {...go(() => h.onTime(k))}>{x.t}</span>)}</div>
    <div className="mw-grp t">{t({ ja: "選んだ候補 · {n} 件", zh: "已选候选 · {n} 个", en: "Picked · {n}" }, { n })}</div><div className="mw-choice">{vm.chosen.map((c, k) => <span key={c.short} className="mw-chip on" {...go(() => h.onRemove(k))}>{c.short}<I n="x" /></span>)}</div>
  </div>;
  const pickM = <div className="card mw-form"><div className="mw-line"><span>{vm.rules}</span><span className="sp" /><a {...go(h.onRules)}>{t(OV.change)}<I n="right" /></a></div>
    <div className="fld"><label>{t(OV.duration)}</label><div className="mw-choice">{durChip("mw-chip")}</div></div>
    {dpM}</div>;
  const reviewM = <div className="card mw-form">
    <TkKv rows={[
      [t(OV.format), `${formatLabel} · ${t(OV.minutes, { n: vm.duration })}`, <span key="f" className="btn3 xs" {...go(h.onBack)}>{t(OV.change)}</span>],
      ...(vm.place ? [[placeLabel, vm.place, <span key="p" className="btn3 xs" {...go(h.onBack)}>{t(OV.change)}</span>] as [string, ReactNode, ReactNode]] : []),
      [t(OV.cands), <div key="c" className="mw-choice">{vm.chosen.map((c) => <span key={c.range} className="mw-chip">{c.range}</span>)}</div>, <span key="cc" className="btn3 xs" {...go(() => { h.onBack(); h.onBack(); })}>{t(OV.change)}</span>, true],
    ]} />
    <div className="bnr"><I n="info" /><div className="t2"><b>{t(OV.proposeInfo)}</b>{vm.orbit ? <span>{t(OV.proposeInbox, { name: vm.contact.name.split(" ")[0]! })}</span> : null}</div></div>
  </div>;
  const page = tkFullPage({
    back: "Task", title: t(OV.proposeTitle), sub: vm.step === 1 ? t(OV.proposeSub) : undefined, onBack: h.onClose,
    note: vm.step === 3 ? undefined : <><I n="calendar" />{t(OV.sendN, { n, m: vm.duration })}</>,
    body: <>{objM}{stpM}{errM}{h.loading ? <div className="mw-note"><span>…</span></div> : vm.step === 1 ? pickM : vm.step === 2 ? <div className="card mw-form">{formatFields(true)}</div> : reviewM}</>,
    rows: [vm.step === 3
      ? <><span className="btnS" {...go(h.onBack)} style={tkOff(h.busy)}>{t(OV.back)}</span><span className="btnP" {...go(h.onSave)} style={tkOff(h.busy || !h.canNext)}>{t(OV.saveProposal)}</span></>
      : <><span className="btnS" {...go(vm.step === 2 ? h.onBack : h.onClose)}>{t(vm.step === 2 ? OV.back : OV.cancel)}</span><span className="btnP" {...go(h.onNext)} style={tkOff(!h.canNext)}>{t(OV.nextStep)}</span></>],
  });
  return { desktop, mobilePage: page };
}

// ———————————————————————— To-do 空 / 読み込み失敗 ————————————————————————
const GHOST: [{ ja: string; zh: string; en: string }, { ja: string; zh: string; en: string }, { ja: string; zh: string; en: string }, "plain" | "goal"][] = [
  [{ ja: "高橋さんにお礼メールを送る", zh: "给高橋发感谢邮件", en: "Send Takahashi a thank-you email" }, { ja: "名刺を登録したあとに", zh: "登记名片之后", en: "After you add a card" }, { ja: "お礼", zh: "致谢", en: "Thanks" }, "plain"],
  [{ ja: "SaaS Summit の参加登録", zh: "报名 SaaS Summit", en: "Register for SaaS Summit" }, { ja: "イベントを評価したあとに", zh: "评估活动之后", en: "After you assess an event" }, { ja: "申込", zh: "报名", en: "Sign-up" }, "plain"],
  [{ ja: "渡辺さんと定期フォロー", zh: "与渡边定期维护", en: "Regular follow-up with Watanabe" }, { ja: "面談メモから", zh: "来自面谈笔记", en: "From a meeting note" }, { ja: "プラン", zh: "计划", en: "Plan" }, "goal"],
];
export function NsTodoEmptyD({ qadd, t }: { qadd: ReactNode; t: T }) {
  return (
    <div className="card listcard"><div className="lbody">{qadd}
      {GHOST.map(([ti, f, g, k]) => <div key={ti.ja} className="tk2-gh"><span className="ck" /><div className="m"><b>{t(ti)}</b><span>{t(f)}</span></div><span className={`ptag ${k}`}>{t(g)}</span><span className="sm">{t(OV.sample)}</span></div>)}</div>
      <p className="tk2-ghn"><I n="info" />{t(OV.emptyHint)}</p></div>
  );
}
export function NsTodoEmptyM({ qadd, t }: { qadd: ReactNode; t: T }) {
  return (
    <div className="card mw-list">{qadd}<div className="mw-smph"><span className="ptag">{t(OV.sample)}</span></div>
      <div className="mw-smp">{GHOST.map(([ti, f, g, k]) => <div key={ti.ja} className="mw-row t"><span className="ck" /><div className="m"><b>{t(ti)}</b><div className="s"><span className={`ptag ${k}`}>{t(g)}</span><span>{t(f)}</span></div></div><span /></div>)}</div>
      <div className="mw-ul s"><span><I n="info" /><span>{t(OV.emptyHint)}</span></span></div></div>
  );
}
export function NsTodoFailedD({ onRetry, t }: { onRetry: () => void; t: T }) {
  return (
    <div className="card listcard"><div className="bnr bad"><I n="alert" /><span>{t(OV.failTitle)}</span><span className="sub">{t(OV.failSub)}</span><span className="sp" /><span className="btn3 xs p" {...go(onRetry)}><I n="refresh" />{t(OV.reload)}</span></div>
      {[0, 1, 2, 3, 4].map((k) => <div key={k} className="tk2-bn"><span className="bone c" /><div><span className="bone t" /><span className="bone" style={{ width: "62%" }} /></div><span className="bone" style={{ width: 90 }} /></div>)}</div>
  );
}
export function NsTodoFailedM({ onRetry, t }: { onRetry: () => void; t: T }) {
  return (
    <div className="card mw-list"><div className="bnr bad"><I n="alert" /><div className="t2"><b>{t(OV.failTitle)}</b><span>{t(OV.failSub)}</span></div><span className="btn3 xs p" {...go(onRetry)}><I n="refresh" />{t(OV.reload)}</span></div>
      {[0, 1, 2, 3, 4].map((k) => <div key={k} className="mw-sk"><span className="bone c" /><div><span className="bone t" /><span className="bone" style={{ width: "72%" }} /></div><span className="bone" /></div>)}</div>
  );
}
export function NsNextNone({ mobile, t }: { mobile: boolean; t: T }) {
  return <div className={mobile ? "card" : "card nm2"}><div className="ch"><b>{t({ ja: "今日の一手", zh: "今日一步", en: "Today's move" })}</b></div><div className="none"><I n="info" />{t(OV.nextNone)}</div></div>;
}

