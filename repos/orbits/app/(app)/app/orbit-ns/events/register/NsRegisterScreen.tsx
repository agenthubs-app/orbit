"use client";

// 参加登録 · 新风格（NSW4-D）。DOM 与类名逐段照抄设计稿：
//   电脑 events-detail-new-style.html #6 質問に答える（APPLYTO / FLOW(0) / 参加用プロフィール）· #7 プロフィールを確認（src4）· #8 参加確定（FLOW(2)）
//   手机 events-detail-mobile.html 8–10（同名画板：顶部无壳层与胶囊，底部固定操作条 .mw-actbar）
// 读写 = register-live.ts（旧 RegisterFlow 的同一组接口）；本机门禁 = 设计稿示例数据（register-vm NsRegFixture，?nsfx=confirm|done）。
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";

import { NsShell } from "../../NsShell";
import { I, useNsText, type NsText, type NsTextFn } from "../../ns-ui";
import { go, NsToast, off } from "../../overlays/ns-overlay";
import { Back, Ch, EV_ROOT, NavM, ObE, Oc, Ph, rcol, Step } from "../detail/ev-parts";
import { nsCoverStyle } from "../../ns-cover";
import { RG } from "./register-copy";
import { NS_REG_LABEL, useNsRegisterLive } from "./register-live";
import type { NsRegEvent, NsRegFixture, NsRegItem, NsRegSession } from "./register-vm";

const SHORT: Record<NsRegItem["key"], NsText> = { company: RG.iCompany, purpose: RG.iPurpose, target: RG.iTarget, offer: RG.sOffer, topics: RG.sTopics };
/** 「会社・役職・業界は…」：最后两项之间用 pfAnd（英文 "A, B and C"），句首大写（英文；中日无影响）。 */
function prefilledLine(t: NsTextFn, items: readonly NsText[]): string {
  const xs = items.map((x) => t(x));
  const list = xs.length > 1 ? `${xs.slice(0, -1).join(t(RG.pfSep))}${t(RG.pfAnd)}${xs[xs.length - 1]}` : xs[0] ?? "";
  const line = t(RG.prefilled, { items: list });
  return line.charAt(0).toUpperCase() + line.slice(1);
}
const pct = (i: number, n: number) => `${Math.round((Math.max(0, i) / Math.max(1, n)) * 100)}%`;

/** FLOW(cur)：申込 → 参加確定 → グループ公開 → 当日。 */
function flowRows(ev: NsRegEvent | null, t: NsTextFn): [string, string][] {
  return [
    [t(RG.fApply), t(RG.fApplySub)],
    [t(RG.fConfirmed), t(RG.fConfirmedSub)],
    [t(RG.fGroup), ev?.publish ? t(RG.fGroupSub, { at: ev.publish }) : t(RG.fGroupSubNone)],
    [t(RG.fDay), t(RG.fDaySub)],
  ];
}
function Flow({ ev, cur, t }: { ev: NsRegEvent | null; cur: number; t: NsTextFn }) {
  return <div className="card"><Ch title={t(RG.flow)} /><div className="ev2-flow">{flowRows(ev, t).map(([b, s], i) => <div key={i} className={i < cur ? "done" : i === cur ? "cur" : ""}><i>{i < cur ? <I n="check" /> : i + 1}</i><div><b>{b}</b><span>{s}</span></div></div>)}</div></div>;
}
function FlowM({ ev, cur, t }: { ev: NsRegEvent | null; cur: number; t: NsTextFn }) {
  return <div className="card mw-list"><Ch title={t(RG.flow)} /><div className="mw-ul n">{flowRows(ev, t).map(([b, s], i) => <div key={i}><i>{i < cur ? <I n="check" /> : i + 1}</i><div><b>{b}</b><span>{s}</span></div></div>)}</div></div>;
}
// live 的 detailHref 由 nsRegEvent 用 eventId 编码生成；解码后与列表 / 详情使用同一个封面种子。
const coverSeed = (ev: NsRegEvent) => decodeURIComponent(ev.detailHref.slice("/app/events/".length));
const ApplyTo = ({ ev, t }: { ev: NsRegEvent | null; t: NsTextFn }) => <div className="card"><Ch title={t(RG.applyTo)} />{ev ? <ObE cv={ev.cover} eventId={coverSeed(ev)} t={ev.title} s={ev.when} /> : null}</div>;
const ObjM = ({ ev }: { ev: NsRegEvent | null }) => (ev ? <div className="mw-obj"><span className="mw-th" style={nsCoverStyle(ev.cover, coverSeed(ev), { withIcon: false })} /><div className="m"><b>{ev.title}</b><span>{ev.when}</span></div></div> : null);
const ApplyToM = ({ ev, t }: { ev: NsRegEvent | null; t: NsTextFn }) => <div className="card mw-list"><Ch title={t(RG.applyTo)} /><ObjM ev={ev} /></div>;

function Composer({ s, t, cls }: { s: NsRegSession; t: NsTextFn; cls: "cmpz" | "mw-cmp" }) {
  return (
    <>
      <textarea className="ta ns-ta" rows={1} aria-label={t(RG.free)} placeholder={t(RG.free)} value={s.free} onChange={(e) => s.setFree(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); s.submitAnswer(); } }} />
      <span className={cls === "cmpz" ? "ib3 xs" : "ib3 "} aria-label={t(RG.voice)} {...go(() => s.dictate?.(), !s.dictate)}><I n="mic" /></span>
    </>
  );
}
const nextLabel = (s: NsRegSession, t: NsTextFn) => (s.selected.length ? t(RG.nextN, { n: s.selected.length }) : t(RG.next));
const canNext = (s: NsRegSession) => !s.busy && (s.selected.length > 0 || s.free.trim() !== "");

export function NsRegisterScreen({ eventId, fixture }: { eventId: string; fixture?: NsRegFixture }) {
  return fixture ? <FixtureRegister fixture={fixture} /> : <LiveRegister eventId={eventId} />;
}
function LiveRegister({ eventId }: { eventId: string }) {
  const [toast, setToast] = useState<NsText | null>(null);
  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(null), 2000); return () => clearTimeout(timer); }, [toast]);
  const session = useNsRegisterLive(eventId, setToast);
  return <RegisterView s={session} toast={toast} />;
}
/** 设计稿示例数据：静态内容，选项 / 输入只改本地状态（门禁与预览用）。 */
function FixtureRegister({ fixture }: { fixture: NsRegFixture }) {
  const [selected, setSelected] = useState<readonly string[]>(fixture.selected);
  const [free, setFree] = useState("");
  const [editing, setEditing] = useState(false);
  const [intro, setIntro] = useState(fixture.intro);
  const s = useMemo<NsRegSession>(() => ({
    phase: fixture.variant === "done" ? "done" : fixture.variant === "confirm" ? "review" : "ask",
    event: fixture.event, editing: false, step: fixture.step, prefilled: fixture.prefilled, history: fixture.history, question: fixture.question,
    selected, free, setFree, toggle: (o) => setSelected((l) => (l.includes(o) ? l.filter((x) => x !== o) : [...l, o])), submitAnswer: () => undefined, dictate: null,
    items: fixture.items, rows: fixture.rows,
    intro: { text: intro, source: RG.fromAi, drafting: false, failed: false, editing, setEditing, set: setIntro },
    canBack: true, back: () => undefined, apply: () => undefined, busy: false, wechat: null,
    done: { review: false, calendar: { state: "added", final: true, line: fixture.calendarLine }, removeCalendar: () => undefined, addCalendar: () => undefined },
    blocked: null, retry: () => undefined, error: null,
  }), [fixture, selected, free, editing, intro]);
  return <RegisterView s={s} toast={null} />;
}

function RegisterView({ s, toast }: { s: NsRegSession; toast: NsText | null }) {
  const t = useNsText();
  const ev = s.event;
  const detail = ev?.detailHref ?? "/app/events";
  const backLabel = ev?.title ?? "";
  const done = s.phase === "done";
  const title = done ? t(s.editing ? RG.savedTitle : RG.doneTitle) : t(RG.title);
  const applyLabel = s.intro.drafting ? t(RG.drafting) : t(s.editing ? RG.joinSave : RG.apply);
  const applyOff = s.busy || s.intro.drafting || Boolean(s.wechat && !s.wechat.value);
  const note = s.wechat && !s.wechat.value ? t(RG.wechatFirst) : s.intro.failed ? t(RG.draftFailed) : t(RG.applyNote);

  // ——— 电脑 ———
  let left: ReactNode = null;
  let right: ReactNode = null;
  const q = s.question;
  if (s.phase === "blocked" || s.phase === "error") {
    left = <div className="card ev2-empty"><div className="none2"><I n="calendar" /><b>{t(s.blocked ?? s.error ?? RG.loadFailed)}</b><span className="btn3 p" {...go(() => (s.blocked ? window.location.assign(detail) : s.retry()))}>{t(s.blocked ? RG.toDetail : RG.retry)}</span></div></div>;
    right = <><ApplyTo ev={ev} t={t} /><Flow ev={ev} cur={0} t={t} /></>;
  } else if (s.phase === "ask" && q) {
    left = (
      <div className="card">
        {s.step ? <div className="ev2-prog"><span>{t(RG.questionNum)}<b>{s.step.index}</b> / {s.step.total}</span><div className="ev2-bar"><i style={{ width: pct(s.step.index, s.step.total) }} /></div><span>{t(RG.remain, { m: s.step.remaining })}</span></div> : null}
        {s.prefilled && s.step ? <div className="bnr ok"><I n="check" /><span>{prefilledLine(t, s.prefilled)}</span></div> : null}
        {s.step ? <div className="ev2-gap" /> : null}
        <div className="msgs ev2-thr">
          {s.history.map((h, i) => <HistoryPair key={i} prompt={h.prompt} answer={h.answer} />)}
          <div className="bb"><div className="bt">{q.help ? <><b>{q.prompt}</b><span>{q.help}</span></> : q.prompt}</div></div>
          <div className="ev2-ocs">{q.options.map((o) => <Oc key={o} l={o} on={s.selected.includes(o)} onClick={() => s.toggle(o)} />)}{q.allowCustom ? <Oc l={t(RG.other)} onClick={() => (document.querySelector<HTMLTextAreaElement>(".ns-d .cmpz textarea"))?.focus()} /> : null}</div>
        </div>
        <div className="ev2-gap" />
        <div className="cmpz"><Composer s={s} t={t} cls="cmpz" /><span className="btn3 p" {...go(s.submitAnswer, !canNext(s))} style={off(!canNext(s))}>{nextLabel(s, t)}</span></div>
      </div>
    );
    right = (
      <>
        <ApplyTo ev={ev} t={t} />
        <Flow ev={ev} cur={0} t={t} />
        <div className="card"><Ch title={t(RG.profile)} right={<span>{t(RG.updating)}</span>} /><div className="ev2-steps">{s.items.map((it) => <Step key={it.key} cls={it.done ? "done" : "todo"} l={t(NS_REG_LABEL[it.key])} em={it.done && it.fromProfile ? t(RG.fromProfile) : undefined} />)}</div></div>
      </>
    );
  } else if (s.phase === "review") {
    left = (
      <div className="card">
        <div className="ev3-hd"><div><span className="k">{t(RG.shown)}</span><b>{t(RG.shownLine)}</b></div></div>
        <div className="ev4-src h"><span>{t(RG.hItem)}</span><span>{t(RG.hValue)}</span><span>{t(RG.hFrom)}</span><span /></div>
        {s.rows.map((r) => <div key={r.key} className="ev4-src"><span>{t(r.label)}</span><span>{r.value}</span><em>{r.source ? t(r.source) : ""}</em>{r.action ? <span className="btn3 xs" {...go(() => r.onClick?.(), s.busy)}>{t(r.action === "edit" ? RG.edit : RG.add)}</span> : <span />}</div>)}
        <div className="ev4-src"><span>{t(RG.intro)}</span>{s.intro.editing ? <span><textarea className="tarea" rows={3} maxLength={400} aria-label={t(RG.intro)} value={s.intro.text} onChange={(e) => s.intro.set(e.target.value)} /></span> : <span>{s.intro.drafting ? t(RG.drafting) : s.intro.text}</span>}<em>{s.intro.source ? t(s.intro.source) : ""}</em><span className="btn3 xs" {...go(() => s.intro.setEditing(!s.intro.editing), s.intro.drafting)}>{t(s.intro.editing ? RG.save : RG.edit)}</span></div>
        {s.wechat ? <div className="fld"><label>{t(RG.wechatQ)}</label><div className="ev2-ocs">{(["joined", "not_yet"] as const).map((v) => <Oc key={v} l={t(v === "joined" ? RG.wechatJoined : RG.wechatNotYet)} on={s.wechat?.value === v} onClick={() => s.wechat?.set(v)} />)}</div></div> : null}
        <div className="ev2-acts"><span className="nt">{note}</span><span className="sp" />{s.canBack ? <span className="btnS" {...go(s.back, s.busy)}>{t(RG.back)}</span> : null}<span className="btnP" {...go(s.apply, applyOff)} style={off(applyOff)}>{applyLabel}</span></div>
      </div>
    );
    right = <><ApplyTo ev={ev} t={t} /><Flow ev={ev} cur={0} t={t} /></>;
  } else if (done && s.done) {
    const cal = s.done.calendar;
    left = (
      <div className="card">
        <div className="none2 ev2-ok"><I n="check" /><b>{s.done.review ? t(RG.doneReview) : t(s.editing ? RG.savedTitle : RG.doneOk)}</b><span>{t(s.done.review ? RG.reviewWait : RG.doneLine)}</span></div>
        <div className="ev2-gap" />
        {cal ? <div className="bnr"><I n="calendar" /><span>{t(calText(cal))} <span className="sub">{cal.line}</span></span><span className="sp" />{cal.state === "added" ? <span className="btn3 xs" {...go(s.done.removeCalendar, s.busy)}>{t(RG.calRemove)}</span> : <span className="btn3 xs" {...go(s.done.addCalendar, s.busy)}>{t(RG.calAdd)}</span>}</div> : null}
        <div className="ev2-acts"><span className="btnS" {...go(() => window.location.assign("/app/profile"))}>{t(RG.editProfile)}</span><span className="btnP" {...go(() => window.location.assign(detail))}>{t(RG.toDetail)}</span></div>
      </div>
    );
    right = <><ApplyTo ev={ev} t={t} /><Flow ev={ev} cur={s.done.review ? 1 : 2} t={t} /></>;
  }
  const sub = s.phase === "review" ? t(RG.confirmSub) : undefined;
  const desktop = (
    <>
      <Back href={detail} label={backLabel} />
      <Ph title={title} sub={sub} />
      <div className="grid"><div className="col">{left}</div><div className="col">{right}</div></div>
      {toast ? <NsToast msg={toast} mobile={false} /> : null}
    </>
  );

  // ——— 手机 ———
  let body: ReactNode = null;
  let bar: ReactNode = null;
  if (s.phase === "blocked" || s.phase === "error") {
    body = <div className="card"><div className="mw-done"><i><I n="calendar" /></i><b>{t(s.blocked ?? s.error ?? RG.loadFailed)}</b></div></div>;
    bar = <div className="mw-actbar"><div className="bts"><span className="btnP" {...go(() => (s.blocked ? window.location.assign(detail) : s.retry()))}>{t(s.blocked ? RG.toDetail : RG.retry)}</span></div></div>;
  } else if (s.phase === "ask" && q) {
    body = (
      <>
        <div className="card mw-stack"><ObjM ev={ev} />{s.step ? <div className="mw-prog"><span>{t(RG.question, { i: s.step.index, n: s.step.total })}</span><span className="mw-pb w" style={{ "--p": pct(s.step.index, s.step.total) } as CSSProperties}><i /></span><span>{t(RG.remain, { m: s.step.remaining })}</span></div> : null}</div>
        {s.prefilled && s.step ? <div className="bnr ok"><I n="check" /><span>{t(RG.prefilledM, { items: s.prefilled.map((x) => t(x)).join(t(RG.pfSep)) })}</span></div> : null}
        <div className="card">
          <div className="msgs mw-msgs">
            {s.history.map((h, i) => <HistoryPair key={i} prompt={h.prompt} answer={h.answer} />)}
            <div className="bb"><div className="bt">{q.prompt}</div>{q.help ? <div className="bm">{q.help}</div> : null}</div>
          </div>
          <div className="mw-choice">{q.options.map((o) => <span key={o} className={`mw-chip ${s.selected.includes(o) ? "on" : ""}`} {...go(() => s.toggle(o))}>{s.selected.includes(o) ? <I n="check" /> : null}{o}</span>)}{q.allowCustom ? <span className="mw-chip " {...go(() => (document.querySelector<HTMLTextAreaElement>(".ns-m .mw-cmp textarea"))?.focus())}>{t(RG.other)}</span> : null}</div>
        </div>
        <div className="card mw-list"><Ch title={t(RG.profile)} right={<span>{t(RG.updating)}</span>} /><div className="mw-stp" style={{ "--n": s.items.length } as CSSProperties}><div className="trk">{s.items.map((it) => <i key={it.key} className={it.done ? "done" : ""} />)}</div><div className="lbs">{s.items.map((it) => <span key={it.key}>{t(SHORT[it.key])}</span>)}</div></div></div>
        <FlowM ev={ev} cur={0} t={t} />
      </>
    );
    bar = <div className="mw-actbar"><div className="mw-cmp"><Composer s={s} t={t} cls="mw-cmp" /></div><div className="bts"><span className="btnP" {...go(s.submitAnswer, !canNext(s))} style={off(!canNext(s))}>{nextLabel(s, t)}</span></div></div>;
  } else if (s.phase === "review") {
    body = (
      <>
        <div className="mw-sub">{t(RG.confirmSub)}</div>
        <div className="card mw-stack s">
          <div className="mw-band"><span className="mw-k">{t(RG.shown)}</span><p>{t(RG.shownLine)}</p></div>
          <div>
            {s.rows.map((r) => <div key={r.key} className="mw-kv t" {...(r.action ? go(() => r.onClick?.(), s.busy) : {})}><span className="l">{t(r.label)}</span><div className="v">{r.value}{r.source ? <small>{t(r.source)}</small> : null}</div><span className="r"><I n="right" /></span></div>)}
            <div className="mw-kv t" {...(s.intro.editing ? {} : go(() => s.intro.setEditing(true), s.intro.drafting))}><span className="l">{t(RG.intro)}</span><div className="v">{s.intro.editing ? <><textarea className="tarea" rows={4} maxLength={400} aria-label={t(RG.intro)} value={s.intro.text} onChange={(e) => s.intro.set(e.target.value)} /><span className="btn3 xs" {...go(() => s.intro.setEditing(false))}>{t(RG.save)}</span></> : s.intro.drafting ? t(RG.drafting) : s.intro.text}{s.intro.source && !s.intro.editing ? <small>{t(s.intro.source)}</small> : null}</div><span className="r"><I n="right" /></span></div>
          </div>
        </div>
        {s.wechat ? <div className="card mw-list"><Ch title={t(RG.wechatQ)} /><div className="mw-choice">{(["joined", "not_yet"] as const).map((v) => <span key={v} className={`mw-chip ${s.wechat?.value === v ? "on" : ""}`} {...go(() => s.wechat?.set(v))}>{s.wechat?.value === v ? <I n="check" /> : null}{t(v === "joined" ? RG.wechatJoined : RG.wechatNotYet)}</span>)}</div></div> : null}
        <FlowM ev={ev} cur={0} t={t} />
        <ApplyToM ev={ev} t={t} />
      </>
    );
    bar = <div className="mw-actbar"><div className="nt"><span>{note}</span></div><div className="bts">{s.canBack ? <span className="btnS" {...go(s.back, s.busy)}>{t(RG.back)}</span> : null}<span className="btnP" {...go(s.apply, applyOff)} style={off(applyOff)}>{applyLabel}</span></div></div>;
  } else if (done && s.done) {
    const cal = s.done.calendar;
    body = (
      <>
        <div className="card"><div className="mw-done"><i><I n="check" /></i><b>{s.done.review ? t(RG.doneReview) : t(s.editing ? RG.savedTitle : RG.doneOk)}</b><span>{t(s.done.review ? RG.reviewWait : RG.doneLine)}</span></div></div>
        {cal ? <div className="bnr"><I n="calendar" /><div className="t2"><b>{t(calText(cal))}</b><span>{cal.line}</span></div>{cal.state === "added" ? <span className="btn3 xs" {...go(s.done.removeCalendar, s.busy)}>{t(RG.calRemove)}</span> : <span className="btn3 xs" {...go(s.done.addCalendar, s.busy)}>{t(RG.calAdd)}</span>}</div> : null}
        <FlowM ev={ev} cur={s.done.review ? 1 : 2} t={t} />
        <ApplyToM ev={ev} t={t} />
      </>
    );
    bar = <div className="mw-actbar"><div className="bts"><span className="btnS" {...go(() => window.location.assign("/app/profile"))}>{t(RG.editProfile)}</span><span className="btnP" {...go(() => window.location.assign(detail))}>{t(RG.toDetail)}</span></div></div>;
  }
  const mobile = (
    <>
      <NavM href={detail} label={backLabel} right={null} />
      <div className="mw-top"><h2>{title}</h2><span className="sp" /></div>
      {body}
    </>
  );
  return <NsShell active="calendar" rootClass={EV_ROOT} mainStyle={rcol(360)} main={desktop} mobile={mobile} mobileBare mobileOverlay={<>{bar}{toast ? <NsToast msg={toast} mobile /> : null}</>} />;
}

function calText(cal: { state: "added" | "removed" | "none"; final: boolean }): NsText {
  return cal.state === "removed" ? RG.calRemoved : cal.state === "none" ? RG.calNone : cal.final ? RG.calAdded : RG.calTentative;
}
const HistoryPair = ({ prompt, answer }: { prompt: string; answer: string }) => <><div className="bb"><div className="bt">{prompt}</div></div><div className="bb me"><div className="bt">{answer}</div></div></>;
