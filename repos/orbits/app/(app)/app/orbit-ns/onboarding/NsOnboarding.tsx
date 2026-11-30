"use client";

// 新用户引导 · 新风格（NSW4-auth）。DOM 与类名逐段照抄设计稿：
//   电脑 auth-onboarding-new-style.html 画板 15–23（obLoading / step1 / step2 / step3 / qrM；顶栏 topOnb + 步骤条 stp，提醒条 vn）；
//   手机 auth-host-mobile.html 同名 C 画板（obPage = VN + OBTOP + STP + 内容 + 底部操作条 BAR；PICK_SHEET）。
// 无左栏、无外壳（同旧页：没完成资料不进产品）。状态与读写 = useOnboardingFlow（与旧界面同一份），这里只画 ObVM。
// 修复模式（迁移账号补资料）设计稿没画 → 沿用旧界面 OnboardingFlowView（同一个 hook 实例）。
import "../kit/ns-ext-auth.css";
import "../kit/ns-ext-network.css";
import "../kit/ns-mobile-ext-mwh.css";

import { Fragment, useEffect, useMemo, useRef, useState, type CSSProperties, type DragEvent, type ReactNode } from "react";

import { useEmailVerification } from "../../email-verification-state";
import { useOrbitLanguage } from "../../orbit-language-context";
import { inviteQrPath } from "../../orbit-2026/add/invite/InviteQr";
import { OnboardingFlowView } from "../../orbit-2026/onboarding/onboarding-flow";
import { onboardingStepsDone } from "../../orbit-2026/onboarding/onboarding-model";
import { useOnboardingFlow, type OnboardingFlowProps } from "../../orbit-2026/onboarding/use-onboarding-flow";
import { NS_FONT_CLASSES } from "../fonts";
import { NS_LOGO_GLYPH } from "../kit/avatars.generated";
import { Av, useNsSelfSeed } from "../ns-avatar";
import { I, NS_DEFAULT_ACCENT, useNsText, type NsMsg, type NsTextFn } from "../ns-ui";
import { NsModal, go, off, useEscape, useMobile } from "../overlays/ns-overlay";
import { OB } from "./onboarding-copy";
import { obLiveActs, obLiveVM, obVnOf } from "./onboarding-live";
import { OB_NOOP, type ObActs, type ObChip, type ObFixture, type ObOpt, type ObPerson, type ObStep1, type ObStep2, type ObStep3, type ObTag, type ObTagGroup, type ObText, type ObVM } from "./onboarding-vm";

type T = NsTextFn;
/** 页面扩展样式的作用域（电脑稿载 ns-ext-auth + ns-ext-network；手机稿载 ns-mobile-ext-mwh）。ns-x-network 只挂电脑画框：
 *  手机稿不载 ns-ext-network，它的 `.card > .att:only-child { margin: -2px }` 不能漏到手机画框。 */
const OB_ROOT = "ns-x-auth ns-x-mwh";

export function NsOnboarding(props: OnboardingFlowProps & { fixture?: ObFixture }) {
  if (props.fixture) return <ObView vm={props.fixture.vm} acts={OB_NOOP} initialSheet={props.fixture.sheet} qrSvg={props.fixture.qrSvg} />;
  return <ObLive {...props} />;
}

function ObLive(props: OnboardingFlowProps) {
  const flow = useOnboardingFlow(props);
  const { language } = useOrbitLanguage();
  const lang = language as "ja" | "zh" | "en";
  const ev = useEmailVerification();
  const seed = useNsSelfSeed();
  const [more, setMore] = useState(false);
  // 「おかえりなさい」：打开时服务端已确认过几步（中途离开后再登录）；只在落地的那一步显示，往前走就收起。
  const [resume, setResume] = useState<{ n: number; view: string } | null>(null);
  useEffect(() => {
    if (flow.loaded && !resume) setResume({ n: flow.repair ? 0 : onboardingStepsDone(flow.confirmed), view: flow.view });
  }, [flow.loaded, flow.confirmed, flow.repair, flow.view, resume]);
  const [qrText, setQrText] = useState("");
  useEffect(() => { setQrText(`${window.location.origin}/app/profile/onboarding?next=${encodeURIComponent(props.next)}`); }, [props.next]);
  if (flow.loaded && flow.repair) return <OnboardingFlowView flow={flow} cardScanAvailable={props.cardScanAvailable} next={props.next} todayIso={props.todayIso} />;
  const vm = obLiveVM(flow, {
    lang, seed, vn: obVnOf(ev), resume: resume && resume.n > 0 && resume.view === flow.view ? resume.n : null,
    cardScanAvailable: props.cardScanAvailable, todayIso: props.todayIso, contactMore: more, qrText,
  });
  return <ObView vm={vm} acts={obLiveActs(flow, language, () => setMore(true))} />;
}

// ───────────────────────── 小部件（设计稿模板的同名翻译） ─────────────────────────

const Glyph = ({ cls }: { cls: string }) => <span className={`${cls} g`} dangerouslySetInnerHTML={{ __html: NS_LOGO_GLYPH }} />;
const Tag = ({ tag, t }: { tag: ObTag | null; t: T }) => (tag ? <span className={`ptag ${tag.k}`}>{t(tag.l)}</span> : null);

/** 设计稿 fld(label, inner, { tag, hint, err, cls })。 */
function Fld({ label, tag, hint, err, cls, t, children, style }: { label: ReactNode; tag?: ObTag | null; hint?: NsMsg | null; err?: NsMsg | null; cls?: string; t: T; children: ReactNode; style?: CSSProperties }) {
  return (
    <div className={`fld${cls ? ` ${cls}` : ""}`} style={style}>
      <label>{label}{tag ? <Tag tag={tag} t={t} /> : null}</label>
      {children}
      {hint ? <span className="hint">{t(hint)}</span> : null}
      {err ? <span className="emsg">{t(err)}</span> : null}
    </div>
  );
}

/** 设计稿 inp(v)：字画在 .inp 里，透明 input 盖在上面接收输入（NsInput 同一做法）；聚焦时 .focus，出错 .err。 */
function In({ f, on, onChange, t }: { f: ObText; on: boolean; onChange: (v: string) => void; t: T }) {
  const [focus, setFocus] = useState(false);
  const ph = !f.v;
  return (
    <div className={`inp ns-srch${ph ? " ph" : ""}${f.err !== null ? " err" : ""}${focus ? " focus" : ""}`} style={{ ["--ns-srch-x" as string]: "12px" }}>
      <span className="ns-inp-tx">{f.v || t(f.ph)}</span>
      <input className="ns-srch-in" id={on ? f.id : undefined} type={f.type ?? "text"} aria-label={t(f.label)} value={f.v} maxLength={f.max}
        aria-invalid={f.err !== null || undefined} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

/** 生年月日：.inp 里画「年 / 月 / 日」或日期，透明 date input 盖在上面。 */
function DateIn({ s1, on, onChange, t, label }: { s1: ObStep1; on: boolean; onChange: (v: string) => void; t: T; label: string }) {
  const b = s1.birth;
  return (
    <div className={`inp ns-srch${b.v ? "" : " ph"}${b.err ? " err" : ""}`} style={{ ["--ns-srch-x" as string]: "12px" }}>
      <span className="ns-inp-tx">{b.text || t(OB.datePh)}</span>
      <input className="ns-srch-in" id={on ? b.id : undefined} type="date" aria-label={label} max={b.max} value={b.v} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

/** 设计稿 sel(v)：.sel（文字 + ▾），透明原生 select 盖在上面。 */
function Sel({ id, on, value, text, ph, err, options, onChange, label, placeholder, t }: { id: string; on: boolean; value: string; text: NsMsg; ph: boolean; err?: boolean; options: { v: string; l: string }[]; onChange: (v: string) => void; label: string; placeholder: NsMsg; t: T }) {
  return (
    <div className={`sel ns-sel${ph ? " ph" : ""}${err ? " err" : ""}`}>
      <select id={on ? id : undefined} aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="" disabled>{t(placeholder)}</option>
        {options.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}
      </select>
      <span>{t(text)}</span><I n="down" />
    </div>
  );
}

/** 文字框（自己紹介）：同类名 textarea，高度随内容。 */
function TArea({ id, value, onChange, cls, placeholder, label, autoFocus = false }: { id?: string; value: string; onChange: (v: string) => void; cls: string; placeholder: string; label: string; autoFocus?: boolean }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [focus, setFocus] = useState(false);
  useEffect(() => { const el = ref.current; if (!el) return; el.style.height = "auto"; el.style.height = `${el.scrollHeight}px`; }, [value]);
  // 看得见的那一份（电脑 / 手机画框只显示一个）出现时就聚焦：设计稿「生成できなかった」的输入框是聚焦态。
  useEffect(() => { if (autoFocus) ref.current?.focus({ preventScroll: true }); }, [autoFocus]);
  return <textarea ref={ref} id={id} className={`tarea ns-ta2${cls ? ` ${cls}` : ""}${focus ? " focus" : ""}${value ? "" : " ph"}`} aria-label={label} placeholder={placeholder} value={value} rows={1}
    onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} onChange={(e) => onChange(e.target.value)} />;
}

/** 「＋ 追加」：点了原地变成输入框（回车加入；候选 = 还没选的选项）。 */
function AddTag({ label, options, onAdd, disabled, cls, t }: { label: NsMsg; options: string[]; onAdd: (raw: string) => void; disabled: boolean; cls: "btn3 xs" | "mw-chip more"; t: T }) {
  const [open, setOpen] = useState(false);
  const [v, setV] = useState("");
  const listId = useMemo(() => `ob-tag-${Math.random().toString(36).slice(2, 8)}`, []);
  if (!open) return <span className={cls} {...go(() => setOpen(true), disabled)} style={off(disabled)}><I n="plus" />{t(label)}</span>;
  const done = () => { if (v.trim()) onAdd(v); setV(""); setOpen(false); };
  return <>
    <input className="ns-tagin" autoFocus list={listId} maxLength={24} aria-label={t(label)} value={v} onChange={(e) => setV(e.target.value)} onBlur={() => { if (!v.trim()) setOpen(false); }}
      onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); done(); } if (e.key === "Escape") setOpen(false); }} />
    <datalist id={listId}>{options.map((o) => <option key={o} value={o} />)}</datalist>
  </>;
}

/** 搜索选择（会社の事業 / 業界）：电脑 = 字段下方的 .pop；手机 = 底部面板（同 PICK_SHEET 的 .mw-ml 列表）。设计稿没画，按同类画法补。 */
function Picker({ kind, title, mobile, acts, chosen, onPick, onClose, t }: { kind: "business" | "industry"; title: NsMsg; mobile: boolean; acts: ObActs; chosen: string[]; onPick: (id: string) => void; onClose: () => void; t: T }) {
  const [q, setQ] = useState("");
  const [group, setGroup] = useState<string | null>(null);
  useEscape(true, onClose);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (mobile) return undefined;
    const down = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) onClose(); };
    document.addEventListener("mousedown", down);
    return () => document.removeEventListener("mousedown", down);
  }, [mobile, onClose]);
  const browse = kind === "business" && !q.trim() ? acts.browseBusiness() : null;
  const rows: { id: string; l: string; sub: string }[] = browse
    ? (group ? (browse.find((g) => g.id === group)?.cats ?? []).map((c) => ({ id: c.id, l: c.l, sub: browse.find((g) => g.id === group)?.l ?? "" })) : [])
    : kind === "business" ? acts.searchBusiness(q) : acts.searchIndustry(q);
  const search = (
    <div className="inp ns-srch" style={{ ["--ns-srch-x" as string]: "34px" }}>
      <I n="search" /><span className="ns-inp-tx">{q || t(kind === "business" ? OB.searchPh : OB.industrySearch)}</span>
      <input className="ns-srch-in" autoFocus aria-label={t(title)} value={q} onChange={(e) => { setQ(e.target.value); setGroup(null); }} />
    </div>
  );
  const item = (r: { id: string; l: string; sub: string }) => {
    const picked = chosen.includes(r.id);
    return mobile
      ? <div key={r.id} className={`mw-mi${picked ? " on" : ""}`} {...go(() => onPick(r.id))}><I n={picked ? "check" : "plus"} /><span>{r.l}</span>{r.sub ? <em>{r.sub}</em> : null}</div>
      : <div key={r.id} className={`mi${picked ? " on" : ""}`} {...go(() => onPick(r.id))}><I n={picked ? "check" : "plus"} />{r.l}{r.sub ? <em>{r.sub}</em> : null}</div>;
  };
  const groups = browse && !group ? browse.map((g) => mobile
    ? <div key={g.id} className="mw-mi" {...go(() => setGroup(g.id))}><I n="grid" /><span>{g.l}</span><em>{g.cats.length}</em></div>
    : <div key={g.id} className="mi" {...go(() => setGroup(g.id))}><I n="grid" />{g.l}<em>{g.cats.length}</em></div>) : null;
  const backRow = browse && group ? (mobile
    ? <div className="mw-mi" {...go(() => setGroup(null))}><I n="left" /><span>{browse.find((g) => g.id === group)?.l}</span></div>
    : <div className="mi" {...go(() => setGroup(null))}><I n="left" />{browse.find((g) => g.id === group)?.l}</div>) : null;
  const none = !groups && !rows.length ? <div className={mobile ? "mw-p s" : "mlab"}>{t(OB.noResults)}</div> : null;
  if (mobile) {
    return <>
      <div className="mw-ovl" onClick={onClose} />
      <div className="mw-sheet" role="dialog" aria-label={t(title)}>
        <span className="gr" />
        <div className="sh"><b>{t(title)}</b><span className="sp" /><span className="ib3 xs" aria-label={t(OB.close)} {...go(onClose)}><I n="x" /></span></div>
        {search}
        <div className="mw-ml" style={{ maxHeight: "50vh", overflowY: "auto" }}>{groups}{backRow}{rows.map(item)}{none}</div>
      </div>
    </>;
  }
  return (
    <div ref={box} className="pop" role="dialog" aria-label={t(title)} style={{ top: "100%", left: 0, marginTop: 6, width: 360, maxHeight: 340, overflowY: "auto" }}>
      {search}
      {q.trim() ? <div className="mlab">{t(OB.results, { n: rows.length })}</div> : null}
      {groups}{backRow}{rows.map(item)}{none}
    </div>
  );
}

// ───────────────────────── 共用片段 ─────────────────────────

function VnD({ vm, acts, t }: { vm: ObVM; acts: ObActs; t: T }) {
  const v = vm.vn;
  if (!v) return null;
  if (v.kind === "sent") return <div className="au-vn ok" role="status"><I n="check" />{t(OB.vnSent, { email: v.email })}</div>;
  if (v.kind === "limit") return <div className="au-vn" role="status"><I n="mail" />{t(OB.vnLimit)}</div>;
  if (v.kind === "wait") return <div className="au-vn" role="status"><I n="mail" />{t(OB.vnWait, { n: v.seconds })}</div>;
  return <div className="au-vn" role="status"><I n="mail" />{t(v.kind === "fail" ? OB.vnFail : OB.vnNotice)}<span className="btn3 xs" {...go(acts.sendMail, v.kind === "sending")} style={off(v.kind === "sending")}>{t(v.kind === "again" ? OB.vnResend : OB.vnFirst)}</span></div>;
}

function VnM({ vm, acts, t }: { vm: ObVM; acts: ObActs; t: T }) {
  const v = vm.vn;
  if (!v) return null;
  if (v.kind === "sent") return <div className="bnr" role="status"><I n="check" /><span>{t(OB.vnSent, { email: v.email })}</span></div>;
  if (v.kind === "limit") return <div className="bnr" role="status"><I n="mail" /><span>{t(OB.vnLimit)}</span></div>;
  if (v.kind === "wait") return <div className="bnr" role="status"><I n="mail" /><span>{t(OB.vnWait, { n: v.seconds })}</span></div>;
  return <div className="bnr" role="status"><I n="mail" /><span>{t(v.kind === "fail" ? OB.vnFail : OB.vnNotice)}</span><span className="btn3 xs" {...go(acts.sendMail, v.kind === "sending")} style={off(v.kind === "sending")}>{t(v.kind === "again" ? OB.vnResend : OB.vnFirst)}</span></div>;
}

const Resume = ({ n, t }: { n: number; t: T }) => <div className="bnr ok"><I n="check" /><span>{t(OB.resume, { n })}</span></div>;
const Err = ({ msg, t }: { msg: NsMsg | null; t: T }) => (msg ? <div className="bnr bad" role="alert"><I n="x" /><span>{t(msg)}</span></div> : null);

function PersonHd({ p }: { p: ObPerson }) {
  return <div className="hd"><Av cls="avM self" t={p.initial || "·"} seed={p.seed} /><div><b>{p.name}</b><span>{p.sub}</span></div></div>;
}

/** 电脑 preview(o)：相手から見えるあなた（舞台里一张参加者卡）+ 哪些项不公开。 */
function PreviewD({ p, vis, t }: { p: ObPerson; vis: boolean; t: T }) {
  const named = Boolean(p.name || p.sub);
  return (
    <div className="card"><div className="ch"><b>{t(OB.preview)}</b><span className="sp" /><span className="au-m">{t(OB.previewWhere)}</span></div>
      <div className="au3-stage"><div className="au3-pvc">
        {named ? <><PersonHd p={p} />{p.tags.length ? <div className="tg">{p.tags.map((x) => <span key={x} className="ptag plain">{x}</span>)}</div> : null}</> : <div className="hid">{t(OB.previewName)}</div>}
        {p.offer.length ? <div className="tg">{p.offer.map((x) => <span key={x} className="ptag goal">{x}</span>)}</div> : <div className="hid">{t(OB.previewOffer)}</div>}
        {p.bio ? <p className="bio">{p.bio}</p> : <div className="hid">{t(OB.previewBio)}</div>}
      </div></div>
      {vis ? <div className="au3-vis">
        <div className="r">{t(OB.visBirth)}<span><I n="lock" />{t(OB.visNever)}</span></div>
        <div className="r">{t(OB.visContact)}<span><I n="lock" />{t(OB.visNetwork)}</span></div>
        <div className="r">{t(OB.visMatch)}<span><I n="lock" />{t(OB.visHidden)}</span></div>
      </div> : null}
    </div>
  );
}

/** 手机 card(t, body, o)：.mw-sec 标题行 + .card（cs = 卡内第一行说明）。 */
function CardM({ title, r, cs, cls, children, t }: { title: NsMsg; r?: ReactNode; cs?: NsMsg; cls?: string; children: ReactNode; t: T }) {
  return <>
    <div className="mw-sec"><b>{t(title)}</b><span className="sp" />{r}</div>
    <div className={`card${cs ? " mw-stack" : ""}${cls ? ` ${cls}` : ""}`}>{cs ? <><p className="mw-p s">{t(cs)}</p><div>{children}</div></> : children}</div>
  </>;
}

function PreviewM({ p, vis, t }: { p: ObPerson; vis: boolean; t: T }) {
  const named = Boolean(p.name || p.sub);
  return (
    <CardM title={OB.preview} r={<span>{t(OB.previewWhere)}</span>} cls="mw-stack" t={t}>
      <div className="mw-pvc">
        {named ? <><PersonHd p={p} />{p.tags.length ? <div className="tg">{p.tags.map((x) => <span key={x} className="ptag plain">{x}</span>)}</div> : null}</> : <div className="hid">{t(OB.previewName)}</div>}
        {p.offer.length ? <div className="tg">{p.offer.map((x) => <span key={x} className="ptag goal">{x}</span>)}</div> : <div className="hid">{t(OB.previewOffer)}</div>}
        {p.bio ? <p>{p.bio}</p> : <div className="hid">{t(OB.previewBio)}</div>}
      </div>
      {vis ? <div>{([[OB.visBirth, OB.visNever], [OB.visContact, OB.visNetwork], [OB.visMatch, OB.visHidden]] as const).map(([l, v]) => (
        <div key={l.ja} className="mw-kv st"><span className="l">{t(l)}</span><span /><div className="v"><I n="lock" />{t(v)}</div></div>
      ))}</div> : null}
    </CardM>
  );
}

/** 电脑 footer(o)：操作条。 */
function FootD({ vm, acts, t }: { vm: ObVM; acts: ObActs; t: T }) {
  const f = vm.foot;
  return (
    <div className="card au-obf">
      {f.back ? <span className="btn3" {...go(acts.back, f.busy)}><I n="left" />{t(OB.back)}</span> : null}
      {f.saved ? <span className="au-saved"><I n="check" />{t(OB.saved)}</span> : null}
      <span className="sp" />
      {f.miss ? <span className="au-miss" role="alert"><I n="flag" />{t(f.miss)}</span> : null}
      {f.wait ? <span className="au-fine">{t(f.wait)}</span> : null}
      <span className="btnP" data-onboarding-next="" aria-busy={f.busy || undefined} {...go(acts.next)}>{t(f.label)}{f.arrow ? <I n="right" /> : null}</span>
    </div>
  );
}

/** 手机 BAR(btns, nt)：底部固定操作条。 */
function BarM({ vm, acts, t }: { vm: ObVM; acts: ObActs; t: T }) {
  const f = vm.foot;
  const missN = f.missN !== null ? (() => { const [a, b] = t(OB.missN).split("{n}"); return <><I n="flag" />{a}<b>{f.missN}</b>{b}</>; })() : null;
  const nt = missN ?? (f.miss ? <><I n="flag" />{t(f.miss)}</> : f.wait ? t(f.wait) : f.saved ? <><I n="check" />{t(OB.saved)}</> : null);
  return (
    <div className="mw-actbar">
      {nt ? <div className="nt">{nt}</div> : null}
      <div className="bts">
        {f.back ? <span className="btnS" {...go(acts.back, f.busy)}><I n="left" />{t(OB.back)}</span> : null}
        <span className={`btnP${f.off ? " off" : ""}`} data-onboarding-next="" aria-busy={f.busy || undefined} {...go(acts.next)}>{t(f.label)}{f.arrow ? <I n="right" /> : null}</span>
      </div>
    </div>
  );
}

function Togs({ items, onRemove, main, t }: { items: ObChip[]; onRemove: (id: string) => void; main?: boolean; t: T }) {
  return <>{items.map((c, i) => (
    <span key={c.id} className="au-tog on" {...go(() => onRemove(c.id))} aria-label={`${t(OB.remove)}: ${c.l}`}>{c.l}{main && i === 0 && items.length > 1 ? <em>{t(OB.main)}</em> : null}<I n="x" /></span>
  ))}</>;
}
function Chips({ items, onRemove, main, t }: { items: ObChip[]; onRemove: (id: string) => void; main?: boolean; t: T }) {
  return <>{items.map((c, i) => (
    <span key={c.id} className="mw-chip on" {...go(() => onRemove(c.id))} aria-label={`${t(OB.remove)}: ${c.l}`}>{c.l}{main && i === 0 && items.length > 1 ? <em>{t(OB.main)}</em> : null}<I n="x" /></span>
  ))}</>;
}

// ───────────────────────── 第 1 步 ─────────────────────────

type PickState = "business" | "industry" | null;

function useScanDrop(acts: ObActs, busy: boolean) {
  const [over, setOver] = useState(false);
  return {
    over,
    drag: {
      onDragLeave: () => setOver(false),
      onDragOver: (e: DragEvent<HTMLDivElement>) => { e.preventDefault(); if (!busy) setOver(true); },
      onDrop: (e: DragEvent<HTMLDivElement>) => { e.preventDefault(); setOver(false); if (!busy) acts.scanFile(e.dataTransfer.files?.[0]); },
    },
  };
}

function Step1D({ vm, s1, acts, on, t, pickFile, openQr, pick, setPick }: { vm: ObVM; s1: ObStep1; acts: ObActs; on: boolean; t: T; pickFile: () => void; openQr: () => void; pick: PickState; setPick: (p: PickState) => void }) {
  const sc = s1.scan;
  const busy = vm.foot.busy || sc.state === "reading";
  const { drag } = useScanDrop(acts, busy);
  const c = s1.contact;
  return <>
    <div className="bnr"><I n="ticket" /><span>{t(OB.once)}</span></div><div className="au-gap" /><div className="au-obt"><h2>{t(OB.s1Title)}</h2></div>
    <div className="au-obg"><div className="col">
      <div className="card au3-fc"><div className="ch"><b>{t(OB.basics)}</b><span>{t(OB.basicsSub)}</span></div>
        {sc.show ? (sc.state === "done"
          ? <div className="au-drop done" {...drag}><span className="nw2-ph au3-th" /><div><b>{t(sc.ai ? OB.scanDoneAi : OB.scanDone, { card: sc.card, ai: sc.ai })}</b><span>{t(OB.scanCheck)}</span></div><span className="btn3" {...go(pickFile, busy)}>{t(OB.scanAnother)}</span></div>
          : <div className="au-drop" data-onboarding-scan="" {...drag}><span className="nw2-ph au3-th miss"><I n="image" /></span><div><b>{t(sc.state === "reading" ? OB.scanReading : OB.scanIdle)}</b><span>{t(OB.scanDrop)}</span></div><span className="btn3" {...go(openQr, busy)} style={off(busy)}><I n="mobile" />{t(OB.scanQr)}</span><span className="btn3 p" {...go(pickFile, busy)} style={off(busy)}>{t(OB.scanFile)}</span></div>) : null}
        <div className="au-form c3">
          <Fld label={t(s1.name.label)} tag={s1.name.tag} err={s1.name.err} t={t}><In f={s1.name} on={on} onChange={(v) => acts.text("name", v)} t={t} /></Fld>
          <Fld label={t(s1.company.label)} tag={s1.company.tag} t={t}><In f={s1.company} on={on} onChange={(v) => acts.text("company", v)} t={t} /></Fld>
          <Fld label={t(s1.title.label)} tag={s1.title.tag} t={t}><In f={s1.title} on={on} onChange={(v) => acts.text("title", v)} t={t} /></Fld>
          <Fld label={t(OB.birth)} hint={OB.never} err={s1.birth.err} t={t}><DateIn s1={s1} on={on} onChange={(v) => acts.text("birthDate", v)} t={t} label={t(OB.birth)} /></Fld>
          <Fld label={t(s1.seniority.tag ? OB.seniority : OB.seniorityOpt)} tag={s1.seniority.tag} t={t}>
            <Sel id={s1.seniority.id} on={on} value={s1.seniority.v} text={s1.seniority.text} ph={s1.seniority.ph} options={s1.seniority.options} onChange={acts.seniority} label={t(OB.seniority)} placeholder={OB.select} t={t} />
          </Fld>
          <Fld label={t(s1.place.label)} tag={s1.place.tag} t={t}><In f={s1.place} on={on} onChange={(v) => acts.text("homeMarket", v)} t={t} /></Fld>
        </div></div>
      <div className="card au3-fc"><div className="ch"><b>{t(OB.match)}</b><span>{t(OB.matchSub)}</span></div>
        <div className="au-form c2">
          <Fld label={t(OB.identity)} tag={s1.identity.tag} hint={s1.identity.hint} err={s1.identity.err} t={t}>
            <Sel id={s1.identity.id} on={on} value={s1.identity.v} text={s1.identity.text} ph={s1.identity.ph} err={Boolean(s1.identity.err)} options={s1.identity.options} onChange={acts.identity} label={t(OB.identity)} placeholder={OB.select} t={t} />
          </Fld>
          {s1.sellsTo.show ? <Fld label={t(OB.sellsTo)} tag={s1.sellsTo.tag} err={s1.sellsTo.err} t={t}>
            <div className="au-togs" role="radiogroup" aria-label={t(OB.sellsTo)}>{s1.sellsTo.options.map((o: ObOpt, i) => <span key={o.v} id={on && i === 0 ? s1.sellsTo.id : undefined} className={`au-tog${o.on ? " on" : ""}`} role="radio" aria-checked={o.on} tabIndex={0} onClick={() => acts.sellsTo(o.v)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); acts.sellsTo(o.v); } }}>{o.l}</span>)}</div>
          </Fld> : null}
          {s1.business.show ? <Fld cls="w2" style={{ position: "relative" }} label={<>{t(OB.business)} <em>{t(OB.businessSmall)}</em></>} tag={s1.business.tag} hint={s1.business.derived ? { t: OB.derived, p: { t: s1.business.derived } } : null} err={s1.business.err} t={t}>
            {s1.business.items.length
              ? <div className="au-togs"><Togs items={s1.business.items} main onRemove={(id) => acts.business(s1.business.items.map((c) => c.id).filter((x) => x !== id))} t={t} />{s1.business.full ? null : <span className="btn3 xs" id={on ? s1.business.id : undefined} {...go(() => setPick("business"))}><I n="search" />{t(OB.searchMore)}</span>}</div>
              : <div className="au-row"><span className="btn3 xs" id={on ? s1.business.id : undefined} {...go(() => setPick("business"))}><I n="search" />{t(OB.searchPick)}</span></div>}
            {pick === "business" && on ? <Picker kind="business" title={OB.business} mobile={false} acts={acts} chosen={s1.business.items.map((c) => c.id)} t={t} onClose={() => setPick(null)}
              onPick={(id) => { const ids = s1.business.items.map((c) => c.id); if (ids.includes(id)) return; acts.business([...ids, id]); if (ids.length + 1 >= 2) setPick(null); }} /> : null}
          </Fld> : null}
          {s1.industries.show ? <IndustriesD s1={s1} acts={acts} on={on} t={t} pick={pick} setPick={setPick} /> : null}
          {s1.stages.show ? <Fld cls="w2" label={t(OB.investStages)} tag={s1.stages.tag} err={s1.stages.err} t={t}>
            <div className="au-togs">{s1.stages.options.map((o, i) => <span key={o.v} id={on && i === 0 ? s1.stages.id : undefined} className={`au-tog${o.on ? " on" : ""}`} aria-pressed={o.on} {...go(() => acts.stage(o.v))}>{o.l}</span>)}</div>
          </Fld> : null}
        </div></div>
      <div className="card au3-fc"><div className="ch"><b>{t(OB.contact)}</b><span>{t(OB.contactSub)}</span></div>
        <div className="au-form c2">
          <Fld label={t(OB.line)} tag={c.line.tag} t={t}><In f={c.line} on={on} onChange={(v) => acts.text("lineId", v)} t={t} /></Fld>
          <Fld label={t(OB.wechat)} tag={c.wechat.tag} t={t}><In f={c.wechat} on={on} onChange={(v) => acts.text("wechatId", v)} t={t} /></Fld>
          {c.more ? <>
            <Fld label={t(OB.email)} tag={c.email.tag} err={c.email.err} t={t}><In f={c.email} on={on} onChange={(v) => acts.text("email", v)} t={t} /></Fld>
            <Fld label={t(OB.phone)} tag={c.phone.tag} err={c.phone.err} t={t}><In f={c.phone} on={on} onChange={(v) => acts.text("phone", v)} t={t} /></Fld>
          </> : null}
        </div>
        {c.none || !c.more ? <div className="au-row au-mt">{c.none ? <span className="au-miss" role="alert">{t(OB.contactNone)}</span> : null}<span className="sp" />{c.more ? null : <span className="btn3 xs" {...go(acts.contactMore)}><I n="plus" />{t(OB.contactMore)}</span>}</div> : null}
      </div>
      <Err msg={vm.error} t={t} />
      <FootD vm={vm} acts={acts} t={t} />
    </div><div className="col">
      <PreviewD p={vm.person} vis t={t} />
      <div className="card"><div className="ch"><b>{t(OB.need)}</b><span className="sp" /></div><ul className="au3-ck">{s1.need.map((n) => <li key={n.l.ja} className={n.ok ? "ok" : ""}><i>{n.ok ? <I n="check" /> : null}</i>{t(n.l)}</li>)}</ul></div>
    </div></div>
  </>;
}

function IndustriesD({ s1, acts, on, t, pick, setPick }: { s1: ObStep1; acts: ObActs; on: boolean; t: T; pick: PickState; setPick: (p: PickState) => void }) {
  const d = s1.industries;
  const ids = d.items.map((c) => c.id);
  const add = (id: string) => { if (ids.includes(id) || d.full) return; acts.industries([...ids, id]); if (ids.length + 1 >= 3) setPick(null); };
  const addBtn = d.full ? null : <span className="btn3 xs" id={on ? d.id : undefined} {...go(() => setPick("industry"))}><I n="plus" />{t(OB.addIndustry)}</span>;
  return (
    <Fld cls="w2" style={{ position: "relative" }} label={<>{t(d.kind === "invest" ? OB.investIndustries : OB.customers)} <em>{t(OB.upTo3)}</em></>} tag={d.tag} err={d.err} t={t}>
      {d.items.length || d.cands.length
        ? <div className="au-togs"><Togs items={d.items} onRemove={(id) => acts.industries(ids.filter((x) => x !== id))} t={t} />{d.full ? null : d.cands.map((c) => <span key={c.id} className="au-tog" {...go(() => add(c.id))}><I n="plus" />{c.l}</span>)}{addBtn}</div>
        : <div className="au-row">{addBtn}</div>}
      {pick === "industry" && on ? <Picker kind="industry" title={d.kind === "invest" ? OB.investIndustries : OB.customers} mobile={false} acts={acts} chosen={ids} t={t} onClose={() => setPick(null)}
        onPick={(id) => (ids.includes(id) ? acts.industries(ids.filter((x) => x !== id)) : add(id))} /> : null}
    </Fld>
  );
}

/** 选中一项（会社の事业 ≤2 / 業界 ≤3，满了就收起）；業界再点一次 = 去掉。 */
function pickInto(s1: ObStep1, acts: ObActs, pick: PickState, setPick: (p: PickState) => void, id: string) {
  if (pick === "business") {
    const ids = s1.business.items.map((x) => x.id);
    if (ids.includes(id)) return;
    acts.business([...ids, id]);
    if (ids.length + 1 >= 2) setPick(null);
    return;
  }
  const ids = s1.industries.items.map((x) => x.id);
  if (ids.includes(id)) { acts.industries(ids.filter((x) => x !== id)); return; }
  if (s1.industries.full) return;
  acts.industries([...ids, id]);
  if (ids.length + 1 >= 3) setPick(null);
}

function Step1M({ vm, s1, acts, on, t, openPick, setPick }: { vm: ObVM; s1: ObStep1; acts: ObActs; on: boolean; t: T; openPick: () => void; setPick: (p: PickState) => void }) {
  const sc = s1.scan;
  const busy = vm.foot.busy || sc.state === "reading";
  const c = s1.contact;
  const d = s1.industries;
  const indIds = d.items.map((x) => x.id);
  const addInd = (id: string) => { if (indIds.includes(id) || d.full) return; acts.industries([...indIds, id]); };
  const okN = s1.need.filter((n) => n.ok).length;
  return <>
    <div className="bnr"><I n="ticket" /><span>{t(OB.once)}</span></div>
    <div className="mw-hello"><b>{t(OB.s1Title)}</b></div>
    <CardM title={OB.need} r={<span>{`${okN} / ${s1.need.length}`}</span>} t={t}>
      <div className="mw-chk i">{s1.need.map((n) => <div key={n.l.ja} className={n.ok ? "d" : ""}><i>{n.ok ? <I n="check" /> : null}</i><span>{t(n.l)}</span></div>)}</div>
    </CardM>
    <CardM title={OB.basics} cs={OB.basicsSub} t={t}>
      {sc.show ? (sc.state === "done"
        ? <div className="mwh-scan"><span className="ill meishi done"><i /></span><div className="m"><b>{t(sc.ai ? OB.scanDoneAi : OB.scanDone, { card: sc.card, ai: sc.ai })}</b><span>{t(OB.scanCheck)}</span></div><div className="mw-btns"><span className="btn3 xs" {...go(openPick, busy)}>{t(OB.scanAnother)}</span></div></div>
        : <div className="mwh-scan"><span className="ill meishi"><i /></span><div className="m"><b>{t(sc.state === "reading" ? OB.scanReading : OB.scanIdleM)}</b><span>{t(OB.scanTypes)}</span></div><div className="mw-btns"><span className="btn3 xs p" {...go(openPick, busy)} style={off(busy)}><I n="scan" />{t(OB.scanRead)}</span></div></div>) : null}
      <div className="mw-form">
        <Fld label={t(s1.name.label)} tag={s1.name.tag} err={s1.name.err} t={t}><In f={s1.name} on={on} onChange={(v) => acts.text("name", v)} t={t} /></Fld>
        <Fld label={t(s1.company.label)} tag={s1.company.tag} t={t}><In f={s1.company} on={on} onChange={(v) => acts.text("company", v)} t={t} /></Fld>
        <div className="frow">
          <Fld label={t(s1.title.label)} tag={s1.title.tag} t={t}><In f={s1.title} on={on} onChange={(v) => acts.text("title", v)} t={t} /></Fld>
          <Fld label={t(s1.seniority.tag ? OB.seniority : OB.seniorityOpt)} tag={s1.seniority.tag} t={t}>
            <Sel id={s1.seniority.id} on={on} value={s1.seniority.v} text={s1.seniority.ph ? OB.selectM : s1.seniority.text} ph={s1.seniority.ph} options={s1.seniority.options} onChange={acts.seniority} label={t(OB.seniority)} placeholder={OB.select} t={t} />
          </Fld>
        </div>
        <div className="frow">
          <Fld label={t(s1.place.label)} tag={s1.place.tag} t={t}><In f={s1.place} on={on} onChange={(v) => acts.text("homeMarket", v)} t={t} /></Fld>
          <Fld label={t(OB.birth)} err={s1.birth.err} t={t}><DateIn s1={s1} on={on} onChange={(v) => acts.text("birthDate", v)} t={t} label={t(OB.birth)} /></Fld>
        </div>
      </div>
    </CardM>
    <CardM title={OB.match} t={t}>
      <div className="mw-form">
        <Fld label={t(OB.identity)} tag={s1.identity.tag} hint={s1.identity.hint} err={s1.identity.err} t={t}>
          <Sel id={s1.identity.id} on={on} value={s1.identity.v} text={s1.identity.text} ph={s1.identity.ph} err={Boolean(s1.identity.err)} options={s1.identity.options} onChange={acts.identity} label={t(OB.identity)} placeholder={OB.select} t={t} />
        </Fld>
        {s1.sellsTo.show ? <Fld label={t(OB.sellsTo)} tag={s1.sellsTo.tag} err={s1.sellsTo.err} t={t}>
          <div className="mw-choice" role="radiogroup" aria-label={t(OB.sellsTo)}>{s1.sellsTo.options.map((o, i) => <span key={o.v} id={on && i === 0 ? s1.sellsTo.id : undefined} className={`mw-chip${o.on ? " on" : ""}`} role="radio" aria-checked={o.on} tabIndex={0} onClick={() => acts.sellsTo(o.v)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); acts.sellsTo(o.v); } }}>{o.l}</span>)}</div>
        </Fld> : null}
        {s1.business.show ? <Fld label={<>{t(OB.business)} <em>{t(OB.businessSmallM)}</em></>} tag={s1.business.tag} hint={s1.business.derived ? { t: OB.derivedM, p: { t: s1.business.derived } } : null} err={s1.business.err} t={t}>
          <div className="mw-choice"><Chips items={s1.business.items} main onRemove={(id) => acts.business(s1.business.items.map((x) => x.id).filter((x) => x !== id))} t={t} />{s1.business.full ? null : <span className="mw-chip more" id={on ? s1.business.id : undefined} {...go(() => setPick("business"))}><I n="search" />{t(s1.business.items.length ? OB.searchMore : OB.searchPick)}</span>}</div>
        </Fld> : null}
        {d.show ? <Fld label={<>{t(d.kind === "invest" ? OB.investIndustries : OB.customers)} <em>{t(OB.upTo3)}</em></>} err={d.err} t={t}>
          <div className="mw-choice"><Chips items={d.items} onRemove={(id) => acts.industries(indIds.filter((x) => x !== id))} t={t} />{d.full ? null : d.cands.map((x) => <span key={x.id} className="mw-chip" {...go(() => addInd(x.id))}><I n="plus" />{x.l}</span>)}{d.full ? null : <span className="mw-chip more" id={on ? d.id : undefined} {...go(() => setPick("industry"))}><I n="plus" />{t(OB.addIndustry)}</span>}</div>
        </Fld> : null}
        {s1.stages.show ? <Fld label={t(OB.investStages)} tag={s1.stages.tag} err={s1.stages.err} t={t}>
          <div className="mw-choice">{s1.stages.options.map((o, i) => <span key={o.v} id={on && i === 0 ? s1.stages.id : undefined} className={`mw-chip${o.on ? " on" : ""}`} aria-pressed={o.on} {...go(() => acts.stage(o.v))}>{o.l}</span>)}</div>
        </Fld> : null}
      </div>
    </CardM>
    <CardM title={OB.contact} cs={OB.contactSubM} t={t}>
      <div className="mw-form">
        <Fld label={t(OB.line)} tag={c.line.tag} t={t}><In f={c.line} on={on} onChange={(v) => acts.text("lineId", v)} t={t} /></Fld>
        <Fld label={t(OB.wechat)} tag={c.wechat.tag} err={c.none ? OB.contactNone : null} t={t}><In f={c.wechat} on={on} onChange={(v) => acts.text("wechatId", v)} t={t} /></Fld>
        {c.more ? <>
          <Fld label={t(OB.email)} tag={c.email.tag} err={c.email.err} t={t}><In f={c.email} on={on} onChange={(v) => acts.text("email", v)} t={t} /></Fld>
          <Fld label={t(OB.phone)} tag={c.phone.tag} err={c.phone.err} t={t}><In f={c.phone} on={on} onChange={(v) => acts.text("phone", v)} t={t} /></Fld>
        </> : <div className="mw-btns"><span className="btn3 xs" {...go(acts.contactMore)}><I n="plus" />{t(OB.contactMore)}</span></div>}
      </div>
    </CardM>
    <PreviewM p={vm.person} vis t={t} />
    <Err msg={vm.error} t={t} />
  </>;
}

// ───────────────────────── 第 2 步 ─────────────────────────

function GroupTogs({ g, acts, t, mobile }: { g: ObTagGroup; acts: ObActs; t: T; mobile: boolean }) {
  const item = (v: string, on: boolean, ai = false) => (
    <span key={`${on ? "on" : "off"}-${v}`} className={mobile ? `mw-chip${on ? " on" : ""}` : `au-tog${on ? " on" : ""}`} aria-pressed={on} {...go(() => acts.tag(g.key, v), !on && g.full)} style={off(!on && g.full)}>{ai ? <I n="sparkle" /> : null}{v}</span>
  );
  const add = <AddTag label={OB.add} options={acts.tagOptions(g.key)} onAdd={(raw) => acts.addTag(g.key, raw)} disabled={g.full} cls={mobile ? "mw-chip more" : "btn3 xs"} t={t} />;
  return <div className={mobile ? "mw-choice" : "au-togs"}>{g.on.map((v) => item(v, true))}{g.off.map((v) => item(v, false))}{g.cands.map((v) => item(v, false, true))}{add}</div>;
}

function GoalCards({ s2, acts, on, t, mobile }: { s2: ObStep2; acts: ObActs; on: boolean; t: T; mobile: boolean }) {
  return <>{s2.goals.map((g, k) => (
    <div key={g.id} id={on && k === 0 ? "onb-goal-first" : undefined} className={`ocard ${g.n ? "on" : ""}`} aria-pressed={Boolean(g.n)} aria-disabled={g.disabled || undefined} {...go(() => { if (!g.disabled) acts.goal(g.id); })}>
      <I n={g.icon} /><div><b>{t(g.l)}</b><span>{t(g.sub)}</span></div>{g.n ? <i className={mobile ? "no" : "au-no"}>{g.n}</i> : null}
    </div>
  ))}</>;
}

function LineIn({ s2, acts, t }: { s2: ObStep2; acts: ObActs; t: T }) {
  return <In f={{ id: "onb-goal-line", v: s2.line, ph: OB.line1Ph, label: OB.line1M, tag: null, err: null, max: 80 }} on onChange={acts.goalLine} t={t} />;
}

function Step2D({ vm, s2, acts, on, t }: { vm: ObVM; s2: ObStep2; acts: ObActs; on: boolean; t: T }) {
  return <>
    {vm.resume ? <><Resume n={vm.resume} t={t} /><div className="au-gap" /></> : null}<div className="au-obt"><h2>{t(OB.s2Title)}</h2><p>{t(OB.s2Sub)}</p></div>
    <div className="au-obg"><div className="col">
      <div className="card">
        <div className="au3-sec"><div className="au3-sh"><b>{t(OB.goal)}</b><span>{t(OB.goalN, { n: s2.count })}</span></div>
          <div className="au-goals"><GoalCards s2={s2} acts={acts} on={on} t={t} mobile={false} /></div>
          {s2.goalErr ? <div className="fld"><span className="emsg" role="alert">{t(s2.goalErr)}</span></div> : null}</div>
        <div className="au3-sec"><div className="au3-sh"><b>{t(OB.line1)}</b><span>{t(OB.line1Hint)}</span></div>
          <LineIn s2={s2} acts={acts} t={t} /></div>
      </div>
      <div className="card"><div className="ch"><b>{t(OB.strengths)}</b><span className="sp" /></div>
        <p className="au-lead">{t(s2.lead)}</p>
        {s2.groups.map((g) => <GroupD key={g.key} g={g} acts={acts} t={t} />)}
      </div>
      <Err msg={vm.error} t={t} />
      <FootD vm={vm} acts={acts} t={t} />
    </div><div className="col"><PreviewD p={vm.person} vis={false} t={t} /></div></div>
  </>;
}
function GroupD({ g, acts, t }: { g: ObTagGroup; acts: ObActs; t: T }) {
  return <>
    <div className="au-gh au3-k">{t(g.title)}<em>{t(g.limit)}</em><span className="sp" />{g.ai ? <span className="ptag goal">{t(OB.aiGuess)}</span> : null}</div>
    <GroupTogs g={g} acts={acts} t={t} mobile={false} />
  </>;
}

function Step2M({ vm, s2, acts, on, t }: { vm: ObVM; s2: ObStep2; acts: ObActs; on: boolean; t: T }) {
  return <>
    {vm.resume ? <Resume n={vm.resume} t={t} /> : null}
    <div className="mw-hello"><b>{t(OB.s2Title)}</b><span>{t(OB.s2Sub)}</span></div>
    <CardM title={OB.goal} r={<span>{t(OB.goalN, { n: s2.count })}</span>} t={t}>
      <div className="mwh-goals"><GoalCards s2={s2} acts={acts} on={on} t={t} mobile /></div>
      {s2.goalErr ? <div className="fld"><span className="emsg" role="alert">{t(s2.goalErr)}</span></div> : null}
      <div className="mw-grp">{t(OB.line1M)}<em>{t(OB.optional)}</em></div><LineIn s2={s2} acts={acts} t={t} /><span className="hint">{t(OB.line1Hint)}</span>
    </CardM>
    <CardM title={OB.strengths} cs={s2.lead} t={t}>
      {s2.groups.map((g) => <Fragment key={g.key}>
        <div className="mw-grp">{t(g.title)}<em>{t(g.limit)}</em>{g.ai ? <><span className="sp" /><span className="ptag goal">{t(OB.aiGuess)}</span></> : null}</div>
        <GroupTogs g={g} acts={acts} t={t} mobile />
      </Fragment>)}
    </CardM>
    <PreviewM p={vm.person} vis={false} t={t} />
    <Err msg={vm.error} t={t} />
  </>;
}

// ───────────────────────── 第 3 步 ─────────────────────────

const s3Title = (s3: ObStep3) => (s3.mode === "gen" ? OB.s3Gen : s3.mode === "err" ? OB.s3Err : OB.s3Ready);

function Seg({ s3, acts, t, xs }: { s3: ObStep3; acts: ObActs; t: T; xs: boolean }) {
  const lock = s3.mode === "gen";
  return (
    <span className={`seg3${xs ? " xs" : ""}`} role="radiogroup" aria-label={t(OB.style)}>
      {(["native", "en"] as const).map((k) => <span key={k} role="radio" aria-checked={s3.tone === k} className={s3.tone === k ? "on" : ""} {...go(() => acts.tone(k), lock)}>{t(k === "native" ? OB.toneBiz : OB.toneEn)}</span>)}
    </span>
  );
}

function AttErr({ s3, acts, on, t, mobile }: { s3: ObStep3; acts: ObActs; on: boolean; t: T; mobile: boolean }) {
  return (
    <div className={mobile ? "mw-form" : "au-form"}>
      <div className="bnr warn"><I n="flag" /><span>{s3.errText ? t(s3.errText) : null}</span>{mobile ? null : <span className="sp" />}{s3.retry ? <span className="btn3 xs" {...go(acts.regenerate)}><I n="refresh" />{t(OB.retry)}</span> : null}</div>
      <div className="fld"><TArea id={on ? "onb-intro" : undefined} value={s3.bio} onChange={acts.bio} cls={s3.problem ? "err" : ""} placeholder={t(OB.bioPh)} label={t(OB.bioLabel)} autoFocus={on} />
        <span className="hint">{t(OB.count, { n: s3.count, limit: s3.limit })}</span>
        {s3.problem ? <span className="emsg">{t(s3.problem)}</span> : null}</div>
    </div>
  );
}

function Att({ s3, acts, on, t, mobile }: { s3: ObStep3; acts: ObActs; on: boolean; t: T; mobile: boolean }) {
  const gen = s3.mode === "gen";
  const used = { g: s3.used.g, o: s3.used.o, t: s3.used.t };
  const count = <span className={`n${s3.over ? " ns-bad" : ""}`}>{t(OB.count, { n: s3.count, limit: s3.limit })}</span>;
  const bones = <div className={mobile ? "mw-bones" : "au-bones"}><span className="bone" style={{ width: "92%" }} /><span className="bone" style={{ width: "96%" }} /><span className="bone" style={{ width: "88%" }} /><span className="bone" style={{ width: "54%" }} /></div>;
  const body = s3.editing
    ? <TArea id={on ? "onb-intro" : undefined} value={s3.bio} onChange={acts.bio} cls={s3.problem ? "err" : ""} placeholder={t(OB.bioPh)} label={t(OB.bioLabel)} autoFocus={on} />
    : mobile ? s3.bio : <div className="au-bio" id={on ? "onb-intro" : undefined} tabIndex={-1}>{s3.bio}</div>;
  // 手机稿正文直接是 .ab 的文字（kit `.mw .att > .ab:not(:has(> *))` 才给 10px 12px / 22px），定位用的 id 挂在 .ab 上。
  const abFocus = mobile && !s3.editing && !gen ? { id: on ? "onb-intro" : undefined, tabIndex: -1 } : {};
  return <>
    <div className="att">
      <div className="ah"><I n="sparkle" /><b>{t(OB.draft)}</b>{gen ? (mobile ? null : <span className="n" />) : count}<span className="sp" /><Seg s3={s3} acts={acts} t={t} xs={mobile} />{gen ? null : <span className="btn3 xs" aria-pressed={s3.editing} {...go(acts.edit)}><I n="pen" />{t(s3.editing ? OB.editDone : OB.editDirect)}</span>}</div>
      <div className="ab" {...abFocus}>{gen ? bones : body}</div>
      <div className="af">{gen
        ? <span className="nt"><i className="spin s" />{mobile ? " " : null}{t(OB.drafting)}</span>
        : <><span className="nt">{t(mobile ? OB.usedM : OB.used, used)}</span><span className="sp" /><span className="btn3 xs" {...go(acts.regenerate, s3.regenLeft <= 0)} style={off(s3.regenLeft <= 0)}><I n="refresh" />{t(OB.another, { n: s3.regenLeft })}</span></>}</div>
    </div>
    {s3.problem && !gen ? <div className="fld"><span className="emsg" role="alert">{t(s3.problem)}</span></div> : null}
  </>;
}

function UseD({ p, show, t }: { p: ObPerson; show: boolean; t: T }) {
  return (
    <div className="card"><div className="ch"><b>{t(OB.useWhere)}</b><span className="sp" /></div>
      <div className="au3-stage"><span className="cap"><I n="ticket" />{t(OB.useEvent)}</span><div className="au3-pvc"><PersonHd p={p} />{show && p.bio ? <p className="bio">{p.bio}</p> : <div className="hid">{t(OB.useBioPending)}</div>}</div>
        <span className="cap"><I n="mail" />{t(OB.useMail)}</span><div className="au3-pvc"><div className="ml">{show && p.opening ? <p>{t(OB.mailOpen, { t: p.opening })}</p> : <><span className="ln" style={{ width: "92%" }} /><span className="ln" style={{ width: "64%" }} /></>}</div></div></div>
      <p className="au-fine au-mt">{t(OB.draftsOnly)}</p></div>
  );
}

function UseM({ p, show, t }: { p: ObPerson; show: boolean; t: T }) {
  return (
    <CardM title={OB.useWhere} cls="mw-stack" t={t}>
      <span className="mw-src"><I n="ticket" />{t(OB.useEvent)}</span><div className="mw-pvc"><PersonHd p={p} />{show && p.bio ? <p>{p.bio}</p> : <div className="hid">{t(OB.useBioPending)}</div>}</div>
      <span className="mw-src"><I n="mail" />{t(OB.useMail)}</span><div className="mw-pvc">{show && p.opening ? <p>{t(OB.mailOpen, { t: p.opening })}</p> : <><span className="bone" style={{ width: "92%" }} /><span className="bone" style={{ width: "64%" }} /></>}</div>
    </CardM>
  );
}

function Step3D({ vm, s3, acts, on, t }: { vm: ObVM; s3: ObStep3; acts: ObActs; on: boolean; t: T }) {
  return <>
    {vm.resume ? <><Resume n={vm.resume} t={t} /><div className="au-gap" /></> : null}<div className="au-obt"><h2>{t(s3Title(s3))}</h2><p>{t(OB.s3Sub)}</p></div>
    <div className="au-obg"><div className="col">
      <div className="card"><div className="ch"><b>{t(OB.intro)}</b><span className="sp" /></div>
        {s3.mode === "err" ? <AttErr s3={s3} acts={acts} on={on} t={t} mobile={false} /> : <Att s3={s3} acts={acts} on={on} t={t} mobile={false} />}
        <div className="au-row au-mt"><span className="au-fine"><I n="lock" /> {t(OB.notAuto)}</span></div></div>
      <Err msg={vm.error} t={t} />
      <FootD vm={vm} acts={acts} t={t} />
    </div><div className="col"><UseD p={vm.person} show={s3.mode !== "gen"} t={t} /></div></div>
  </>;
}

function Step3M({ vm, s3, acts, on, t }: { vm: ObVM; s3: ObStep3; acts: ObActs; on: boolean; t: T }) {
  return <>
    {vm.resume ? <Resume n={vm.resume} t={t} /> : null}
    <div className="mw-hello"><b>{t(s3Title(s3))}</b><span>{t(OB.s3Sub)}</span></div>
    <CardM title={OB.intro} cls="mw-stack" t={t}>{s3.mode === "err" ? <AttErr s3={s3} acts={acts} on={on} t={t} mobile /> : <Att s3={s3} acts={acts} on={on} t={t} mobile />}</CardM>
    <UseM p={vm.person} show={s3.mode !== "gen"} t={t} />
    <Err msg={vm.error} t={t} />
  </>;
}

// ───────────────────────── 骨架 ─────────────────────────

function LoadingD({ vm, t }: { vm: ObVM; t: T }) {
  if (vm.loadError) return <div className="bnr bad" role="alert"><I n="x" /><span>{t(vm.loadError)}</span></div>;
  return (
    <div className="au-obg" aria-busy="true" aria-label={t(OB.loading)}><div className="col"><div className="card"><div className="au-bones"><span className="bone t" /><span className="bone" style={{ width: "62%" }} /><span className="bone" style={{ height: 56 }} /><span className="bone" style={{ height: 36 }} /><span className="bone" style={{ height: 36 }} /><span className="bone" style={{ height: 36 }} /></div></div></div>
      <div className="col"><div className="card"><div className="au-bones"><span className="bone t" /><div className="au3-stage"><span className="bone c" /><span className="bone" style={{ width: "70%" }} /><span className="bone" style={{ width: "50%" }} /></div></div></div></div></div>
  );
}
function LoadingM({ vm, t }: { vm: ObVM; t: T }) {
  if (vm.loadError) return <div className="bnr bad" role="alert"><I n="x" /><span>{t(vm.loadError)}</span></div>;
  return <>
    <div className="card" aria-busy="true" aria-label={t(OB.loading)}><div className="mw-bones"><span className="bone t" /><span className="bone" style={{ width: "62%" }} /><span className="bone b" style={{ height: 64 }} /><span className="bone b" /><span className="bone b" /><span className="bone b" /></div></div>
    <div className="card"><div className="mw-bones"><span className="bone t" /><div className="mw-sk"><span className="bone c" /><div><span className="bone" style={{ width: "70%" }} /><span className="bone" style={{ width: "50%" }} /></div></div></div></div>
  </>;
}

// ───────────────────────── 整页 ─────────────────────────

/** 设计稿 QR：电脑没有摄像头时用手机扫码登录同一账号拍名片。示例数据画设计稿同一张示意码；真实数据 = qrText 的二维码。 */
function QrSvg({ text }: { text: string }) {
  const path = useMemo(() => (text ? inviteQrPath(text) : null), [text]);
  if (!path) return null;
  return <svg viewBox={`0 0 ${path.size} ${path.size}`} shapeRendering="crispEdges"><path d={path.path} fill="#1E1A24" /></svg>;
}

function ObView({ vm, acts, initialSheet = null, qrSvg }: { vm: ObVM; acts: ObActs; initialSheet?: "qr" | null; qrSvg?: string }) {
  const t = useNsText();
  const mobile = useMobile();
  const [sheet, setSheet] = useState<"qr" | null>(initialSheet);
  const [pick, setPick] = useState<PickState>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const pickFile = () => fileRef.current?.click();
  const step = vm.step;
  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => { const file = e.target.files?.[0]; e.target.value = ""; acts.scanFile(file); };
  useEscape(sheet !== null, () => setSheet(null));

  const top = (
    <header className="au-top"><Glyph cls="au-lg" /><b>Orbit</b>
      {step ? <div className="stp">{OB.steps.map((l, i) => <Fragment key={l.ja}>{i ? <span className="ln" /> : null}<span className={`st ${i + 1 < step ? "done" : i + 1 === step ? "cur" : ""}`}><i>{i + 1 < step ? <I n="check" /> : i + 1}</i>{t(l)}</span></Fragment>)}</div> : null}
      <span className="sp" />{step ? <span className="au-tx">{t(OB.eta)}</span> : null}<span className="btn3" data-onboarding-logout="" {...go(acts.logout, vm.foot.busy)}>{t(OB.logout)}</span>
    </header>
  );
  const bodyD = step === 0 ? <LoadingD vm={vm} t={t} />
    : step === 1 && vm.s1 ? <Step1D vm={vm} s1={vm.s1} acts={acts} on={!mobile} t={t} pickFile={pickFile} openQr={() => setSheet("qr")} pick={pick} setPick={setPick} />
      : step === 2 && vm.s2 ? <Step2D vm={vm} s2={vm.s2} acts={acts} on={!mobile} t={t} />
        : vm.s3 ? <Step3D vm={vm} s3={vm.s3} acts={acts} on={!mobile} t={t} /> : null;
  const bodyM = step === 0 ? <LoadingM vm={vm} t={t} />
    : step === 1 && vm.s1 ? <Step1M vm={vm} s1={vm.s1} acts={acts} on={mobile} t={t} openPick={() => setSheet("qr")} setPick={setPick} />
      : step === 2 && vm.s2 ? <Step2M vm={vm} s2={vm.s2} acts={acts} on={mobile} t={t} />
        : vm.s3 ? <Step3M vm={vm} s3={vm.s3} acts={acts} on={mobile} t={t} /> : null;

  const qrD = sheet === "qr" && !mobile ? (
    <NsModal size="s" title={t(OB.qrTitle)} sub={t(OB.qrSub)} onClose={() => setSheet(null)} foot={<><span className="sp" /><span className="btn3" {...go(() => setSheet(null))}>{t(OB.close)}</span></>}>
      {qrSvg ? <div className="au-qr" role="img" aria-label={t(OB.qrLabel)} dangerouslySetInnerHTML={{ __html: qrSvg }} /> : <div className="au-qr" role="img" aria-label={t(OB.qrLabel)}><QrSvg text={vm.qrText} /></div>}
    </NsModal>
  ) : null;
  const pickM = sheet === "qr" && mobile ? <>
    <div className="mw-ovl" onClick={() => setSheet(null)} />
    <div className="mw-sheet" role="dialog" aria-label={t(OB.pickTitle)}><span className="gr" /><div className="sh"><b>{t(OB.pickTitle)}</b><span className="sp" /><span className="ib3 xs" aria-label={t(OB.close)} {...go(() => setSheet(null))}><I n="x" /></span></div>
      <div className="mw-ml">
        <div className="mw-mi" {...go(() => { setSheet(null); cameraRef.current?.click(); })}><I n="scan" /><span>{t(OB.pickCamera)}</span><em>{t(OB.pickCameraSub)}</em></div>
        <div className="mw-mi" {...go(() => { setSheet(null); pickFile(); })}><I n="image" /><span>{t(OB.pickPhoto)}</span><em>{t(OB.scanTypes)}</em></div>
      </div></div>
  </> : null;

  return (
    <div className={`ns-root ${NS_FONT_CLASSES} ${OB_ROOT}`} data-orbit-route="app-profile-onboarding-route" data-onboarding-view={step ? ["", "basics", "goals", "intro"][step] : undefined}>
      <div className="m3 norail refined dkB dkB2 f1 au-f au-full ns-d ns-x-network" data-accent={NS_DEFAULT_ACCENT}>
        <VnD vm={vm} acts={acts} t={t} />
        {top}
        <section className="main3"><div className="au-ob">{bodyD}</div></section>
        {qrD}
      </div>
      <div className="m3 norail refined f1 mw dkB dkB2 ns-m" data-accent={NS_DEFAULT_ACCENT}>
        <div className="mw-v">
          <VnM vm={vm} acts={acts} t={t} />
          <div className="mw-brand"><Glyph cls="lg" />Orbit<span className="sp" /><span className="btn3 xs" {...go(acts.logout, vm.foot.busy)}>{t(OB.logout)}</span></div>
          {step ? <div className="mw-stp" style={{ ["--n" as string]: 3 }}><div className="t"><b>{t(OB.steps[step - 1]!)}</b><span className="sp" /><em>{t(OB.stepOf, { n: step })}</em></div><div className="trk">{[1, 2, 3].map((k) => <i key={k} className={k < step ? "done" : k === step ? "cur" : ""} />)}</div></div> : null}
          {bodyM}
        </div>
        {step ? <BarM vm={vm} acts={acts} t={t} /> : null}
        {pickM}
        {pick && mobile && vm.s1 ? <Picker kind={pick} title={pick === "business" ? OB.business : vm.s1.industries.kind === "invest" ? OB.investIndustries : OB.customers} mobile acts={acts} t={t} onClose={() => setPick(null)}
          chosen={(pick === "business" ? vm.s1.business.items : vm.s1.industries.items).map((x) => x.id)} onPick={(id) => pickInto(vm.s1!, acts, pick, setPick, id)} /> : null}
      </div>
      <input ref={fileRef} className="ns-sr" type="file" accept="image/*,.heic,.heif" tabIndex={-1} aria-hidden onChange={onFile} />
      <input ref={cameraRef} className="ns-sr" type="file" accept="image/*" capture="environment" tabIndex={-1} aria-hidden onChange={onFile} />
    </div>
  );
}
