"use client";

// イベント二级 · 評価（NSW4-D）。DOM 与类名逐段照抄设计稿：
//   电脑 events-detail-new-style.html「評価（一级页签 · 調べた結果）」「評価 · 読み取り中」「評価 · URL 読み取り失敗」「評価 · ポスター補完」
//   手机 events-detail-mobile.html「評価（二级 · 調べた結果）」「読み取り中」「URL 読み取り失敗」「ポスター補完」（整页）
// 数据 / 读写 = assess-live.ts（同旧 評価 页）；示例数据 = shared/mock/ns-design/events-going.ts。样式全部来自 orbit-ns/kit。
import { useEffect, useMemo, useRef, useState, type CSSProperties, type DragEvent } from "react";

import { NsShell } from "../../NsShell";
import { I, useNsText, type NsMsg, type NsTextFn } from "../../ns-ui";
import { J, NsInput, NsModal, NsTextArea, NsToast, go, useEscape, useMobile, type NsLayers } from "../../overlays/ns-overlay";
import { EV_ROOT, Step } from "../detail/ev-parts";
import { nsWhen } from "../events-live";
import { useOrbitLanguage } from "../../../orbit-language-context";
import { GX } from "./going-copy";
import { EvHead, InlineText, NsEventsLoadingHead, TextBox, TopM, useSlashFocus } from "./NsGoingScreen";
import { useNsAssessLive, type NsAssessActions } from "./assess-live";
import type { NsAssessFill, NsAssessPanel, NsAssessRow, NsAssessVM } from "./going-vm";

const MONTH = { ja: "{n}月", zh: "{n}月", en: "{n}" };
const NOOP: NsAssessActions = {
  setUrl: () => undefined, submitUrl: () => undefined, files: () => undefined, select: () => undefined, dismiss: () => undefined, addToPlan: () => undefined,
  tryOther: () => undefined, openManual: () => undefined, closeFill: () => undefined, saveFill: () => undefined,
  paste: { open: false, show: () => undefined, hide: () => undefined, submit: () => undefined }, assessCandidate: () => undefined, toast: null,
};

// The input form is static UI; unknown history/selection never means an AI job
// is running. Keep mutations disabled until its real read model is ready.
const PENDING_ASSESS: NsAssessVM = {
  head: { going: 0, attended: 0, next: null, tabCount: 0 },
  band: null, rows: [], selected: null, panel: null, url: "", busy: false,
  aiRead: false, fill: null,
};

const MCOLOR: Record<string, string> = { a1: "var(--acc)", a3: "var(--acc-2)", a4: "var(--ink-3)" };

/** 演示数据（门禁）传 fixture；否则读写现有接口（assess-live.ts）。 */
export function NsAssessScreen({ fixture }: { fixture?: NsAssessVM }) {
  if (fixture) return <NsAssessView vm={fixture} actions={NOOP} />;
  return <NsAssessLive />;
}

export function NsAssessLoading() {
  return <NsAssessView vm={PENDING_ASSESS} actions={NOOP} loading />;
}

function NsAssessLive() {
  const { vm, actions } = useNsAssessLive();
  return <NsAssessView vm={vm ?? PENDING_ASSESS} actions={vm ? actions : NOOP} loading={!vm} />;
}

/** 句子里的数字加粗（设计稿「会いたい人 · VC <b>2</b>名」）：第一个独立的数字。 */
function boldFirst(text: string) {
  const m = /\d[\d,]*/u.exec(text);
  return m ? <>{text.slice(0, m.index)}<b>{m[0]}</b>{text.slice(m.index + m[0].length)}</> : text;
}

function NsAssessView({ vm, actions: a, loading = false }: { vm: NsAssessVM; actions: NsAssessActions; loading?: boolean }) {
  const Header = loading ? NsEventsLoadingHead : EvHead;
  const t = useNsText();
  const mobile = useMobile();
  const fileRef = useRef<HTMLInputElement>(null);
  const tools = useRef<HTMLDivElement>(null);
  useSlashFocus(tools);
  const [search, setSearch] = useState("");
  const [drag, setDrag] = useState(false);
  const q = search.trim().toLowerCase();
  const rows = useMemo(() => vm.rows.filter((r) => !q || r.title.toLowerCase().includes(q)), [vm.rows, q]);
  const month = (n: number | null) => (n === null ? "" : t({ t: MONTH, p: { n } }));
  const pick = () => { if (!vm.aiRead) { a.openManual(); return; } fileRef.current?.click(); };
  const submit = () => { if (!vm.aiRead) { a.openManual(); return; } a.submitUrl(); };
  const dropProps = {
    onDragOver: (e: DragEvent) => { e.preventDefault(); setDrag(true); },
    onDragLeave: () => setDrag(false),
    onDrop: (e: DragEvent) => { e.preventDefault(); setDrag(false); if (e.dataTransfer.files.length) { if (vm.aiRead) a.files(e.dataTransfer.files); else a.openManual(); } },
  };
  const bandHtml = vm.band ? t(vm.band.clash ? GX.bandClash : GX.bandNone, { n: vm.band.total, c: vm.band.clash }) : "";
  const ways = [
    { icon: "note", b: GX.wayPaste, s: GX.wayPasteSub, fn: a.paste.show, show: vm.aiRead },
    { icon: "image", b: GX.wayShot, s: GX.wayShotSub, fn: pick, show: vm.aiRead },
    { icon: "pen", b: GX.wayManual, s: GX.wayManualSub, fn: a.openManual, show: true },
  ].filter((w) => w.show);

  // ——— 电脑 ———
  const band = vm.band ? (
    <div className="card ev4-band"><div className="say"><span className="k">{t(GX.bandK)}</span><p dangerouslySetInnerHTML={{ __html: bandHtml }} /><span className="w">{t(GX.bandWhy)}</span></div>
      <div className="fig"><div className="ev3-mix">{vm.band.groups.map((g) => <i key={g.cls} className={g.cls} style={{ flex: g.n }} />)}</div><div className="ev3-lg">{vm.band.groups.map((g) => <div key={g.cls}><i className={g.cls} />{t(g.label)}<b className="num">{g.n}</b></div>)}</div></div></div>
  ) : null;
  const input = (
    <div className="card" data-ns-loading-static="assessment-input" aria-busy={loading || undefined}><div className="ch"><b>{t(GX.whoMeet)}</b><span className="sp" /></div>
      <div className="ev2-urlrow"><div className={`inp ns-srch${vm.url ? "" : " ph"}`}><I n="link" />{loading ? <span>https://</span> : <InlineText type="url" value={vm.url} onChange={a.setUrl} placeholder="https://" onEnter={submit} />}</div><span className="btn3 p" style={{ position: "relative" }} {...go(submit, loading)}>{t(vm.busy ? GX.reading : GX.check)}</span></div>
      <div className="ev2-gap s" />
      <div className={`drop${drag ? " on" : ""}`} {...dropProps}><I n="image" /><b>{t(GX.drop)}</b><span>{t(GX.or)}</span><span className="btn3" {...go(pick, loading)}>{t(GX.pickImage)}</span></div>
      <div className="ev2-gap s" />
      <div className="ev2-tiles">{([["users", GX.tileMeet, GX.tileMeetSub], ["hand", GX.tileKnown, GX.tileKnownSub], ["wallet", GX.tileCost, GX.tileCostSub]] as const).map(([i, b, s]) => <div key={i}><I n={i} /><div><b>{t(b)}</b><span>{t(s)}</span></div></div>)}</div>
      <input ref={fileRef} className="ns-sr" type="file" disabled={loading} accept="image/*" multiple aria-label={t(GX.pickImage)} onChange={(e) => { if (e.target.files?.length) a.files(e.target.files); e.target.value = ""; }} />
    </div>
  );
  const drow = (r: NsAssessRow) => (
    <div key={r.id} className={`crow ${vm.selected === r.id ? "ev2-on on" : ""}`} {...go(() => a.select(r.id))}>
      <div className="nm"><i className="ev2-dts "><small>{month(r.month)}</small><b>{r.day ?? "—"}</b></i><div style={{ minWidth: 0 }}><b>{r.title}</b><span>{r.sub}</span></div></div>
      <div className="pt">{r.tag ? <span className={`ptag ${r.tag.k}`}>{t(r.tag.l)}</span> : null}{r.mm ? <span className="mm">{t(r.mm)}</span> : null}</div>
      <div className="tc mcell"><span className="ld"><span className="lic"><I n={r.source.icon} /></span></span><span className="tx"><span className="l1 ">{t(r.source.label)}</span><em className="">{t(r.source.when)}</em></span></div>
      <span className="act" />
    </div>
  );
  const list = rows.length || vm.rows.length ? (
    <div className="card listcard ev2-l n3"><div className="ch"><b>{t(GX.checked)}</b><span className="sp" /><span>{t(GX.newest)}</span></div>
      <div className="thead"><span>{t(GX.colEvent)}</span><span>{t(GX.colRel)}</span><span>{t(GX.colSrc)}</span><span /></div>
      <div className="lbody">{rows.map(drow)}</div></div>
  ) : null;
  const panelD = <PanelD panel={vm.panel} t={t} a={a} ways={ways} month={month} busy={vm.busy} />;
  const desktop = (
    <>
      <Header head={vm.head} on="assess" tools={vm.rows.length ? <div className="tb" ref={tools}><TextBox cls="lsrch" icon="search" value={search} onChange={setSearch} placeholder={t(GX.searchAssess)}><kbd>/</kbd></TextBox></div> : null} />
      <div className="grid"><div className="col">{band}{input}{list}</div><div className="col">{panelD}</div></div>
    </>
  );

  // ——— 手机 ———
  const inputM = (
    <div className="card mw-list" data-ns-loading-static="assessment-input" aria-busy={loading || undefined}><div className="ch"><b>{t(GX.goQ)}</b><span className="sp" /></div>
      <div className="mw-form">
        <div className="mw-inb"><span className={`inp ns-srch${vm.url ? " " : " ph"}`}><I n="link" />{loading ? <span>https://</span> : <InlineText type="url" value={vm.url} onChange={a.setUrl} placeholder="https://" onEnter={submit} />}</span><span className="btnP" {...go(submit, loading)}>{t(vm.busy ? GX.reading : GX.check)}</span></div>
        <span className="sel" {...go(pick, loading)}><I n="image" /><span>{t(GX.pickPoster)}</span><I n="right" /></span>
        <div className="mw-tiles">{([["target", GX.tileTheme, GX.tileThemeSub], ["calendar", GX.tilePlan, GX.tilePlanSub], ["wallet", GX.tileBudget, GX.tileBudgetSub]] as const).map(([i, b, s]) => <div key={i}><I n={i} /><b>{t(b)}</b><span>{t(s)}</span></div>)}</div>
      </div>
    </div>
  );
  const bandM = vm.band ? (
    <div className="card"><div className="mw-band"><span className="mw-k">{t(GX.bandK)}</span><p dangerouslySetInnerHTML={{ __html: bandHtml }} /><span className="w">{t(GX.bandWhy)}</span>
      <div className="fig"><div className="mw-stk">{vm.band.groups.map((g) => <i key={g.cls} style={{ "--c": MCOLOR[g.cls], flex: g.n } as CSSProperties} />)}</div>
        <div className="mw-leg" style={{ "--n": vm.band.groups.length } as CSSProperties}>{vm.band.groups.map((g) => <div key={g.cls}><span style={{ "--c": MCOLOR[g.cls] } as CSSProperties}>{t(g.label)}</span><b>{g.n}</b></div>)}</div></div></div></div>
  ) : null;
  const mrow = (r: NsAssessRow) => (
    <div key={r.id} className="mw-row al" {...go(() => { a.select(r.id); window.scrollTo(0, 0); })}>
      <span className="mw-cal"><small>{month(r.month)}</small><b>{r.day ?? "—"}</b></span>
      <div className="m"><b>{r.title}</b><div className="s">{r.tag ? <span className={`ptag ${r.tag.k}`}>{t(r.tag.l)}</span> : null}{r.subM ? <span>{r.subM}</span> : null}</div><div className="s"><span>{t(r.source.label)} · {t(r.source.when)}</span></div></div>
      <span className="r" />
    </div>
  );
  const listM = vm.rows.length ? <div className="card mw-list"><div className="ch"><b>{t(GX.checked)}</b><span className="sp" /><span>{t(GX.newest)}</span></div>{rows.map(mrow)}</div> : null;
  const mobileBody = (
    <>
      <TopM title={t(GX.assessUrl)} />
      {vm.rows.length ? <div className="mw-tool"><TextBox cls="lsrch" icon="search" value={search} onChange={setSearch} placeholder={t(GX.searchAssess)} /></div> : null}
      {inputM}
      <PanelM panel={vm.panel} t={t} a={a} ways={ways} month={month} busy={vm.busy} />
      {bandM}
      {listM}
    </>
  );

  // ——— 浮层：补 3 项 / 贴本文 / Toast ———
  const layers: NsLayers = {};
  if (vm.fill) {
    if (mobile) layers.mobilePage = fillPageM(vm.fill, t, a);
    else layers.desktop = <FillModal fill={vm.fill} t={t} a={a} />;
  } else if (a.paste.open) {
    if (mobile) layers.mobilePage = pastePageM(t, a);
    else layers.desktop = <PasteModal t={t} a={a} />;
  }
  if (a.toast) {
    const toast = <NsToast msg={a.toast} mobile={mobile} />;
    if (mobile) layers.mobileOverlay = toast; else layers.desktop = <>{layers.desktop}{toast}</>;
  }
  return <NsShell active="calendar" rootClass={EV_ROOT} mainStyle={{ "--rcol": "360px" } as CSSProperties} main={desktop} mobile={mobileBody} mobileTop={false} layers={layers} />;
}

type Way = { icon: string; b: NsMsg; s: NsMsg; fn: () => void };
type PanelProps = { panel: NsAssessPanel; t: NsTextFn; a: NsAssessActions; ways: Way[]; month: (n: number | null) => string; busy: boolean };

function PanelD({ panel, t, a, ways, month, busy }: PanelProps) {
  if (!panel) return null;
  if (panel.kind === "reading") {
    const steps = [GX.step1, GX.step2, GX.step3];
    return (
      <>
        <div className="card"><div className="ch"><b>{t(GX.readingDots)}</b><span className="sp" /><span>{panel.host}</span></div>
          <div className="ev2-steps">{steps.map((s, i) => <Step key={i} cls={i < panel.step ? "done" : i === panel.step ? "run" : "todo"} l={t(s)} em={i === 0 && i < panel.step && panel.firstSeconds ? t(GX.secs, { n: panel.firstSeconds }) : undefined} />)}</div>
          <p className="ev2-note">{t(GX.stepNote)}</p></div>
        <div className="card"><div className="ev2-bones"><span className="bone t" /><span className="bone w80" /><span className="bone w60" /><span className="bone w80" /></div></div>
      </>
    );
  }
  if (panel.kind === "posterReading") return <div className="card"><div className="ch"><b>{t(GX.result)}</b><span className="sp" /></div><p className="ev2-note">{t(GX.posterReading)}</p></div>;
  if (panel.kind === "failed") {
    const login = panel.reason === "login_required";
    const items: Way[] = login ? ways : [...panel.candidates.map((c) => ({ icon: "calendar", b: c.title as NsMsg, s: c.line as NsMsg, fn: () => a.assessCandidate(c.url) })), ...ways.filter((w) => w.icon === "pen")];
    return (
      <div className="card"><div className="ch"><b>{t(GX.failTitle)}</b><span className="sp" /><span>{panel.host}</span></div>
        <div className="ev2-rel"><i className="w">{login ? <I n="lock" /> : <J n="alert" />}</i><div><p>{t(login ? GX.loginTitle : GX.notEvent)}</p><span>{t(login ? GX.loginSub : GX.notEventSub)}</span></div></div>
        <div className="sect">{t(login ? GX.otherWays : GX.onPage)}</div>
        <div className="ev2-slots">{items.map((w, i) => <div key={i} className="ocard" {...go(w.fn)}><I n={w.icon} /><div><b>{t(w.b)}</b><span>{t(w.s)}</span></div></div>)}</div>
        <p className="ev2-note" />
        <div className="ev2-acts"><span className="btn3" {...go(a.tryOther)}>{t(GX.tryOther)}</span></div></div>
    );
  }
  return (
    <div className="card"><div className="ch"><b>{t(GX.result)}</b><span className="sp" />{panel.url ? <a href={panel.url} target="_blank" rel="noreferrer">{t(GX.origin)}<I n="right" /></a> : null}</div>
      <div className="ev2-src"><I n={panel.url ? "link" : "image"} />{t(panel.src)}</div>
      <div className="ev2-pr"><i className="ev2-dts "><small>{month(panel.month)}</small><b>{panel.day ?? "—"}</b></i><div className="m"><b>{panel.title}</b>{panel.org ? <span>{panel.org}</span> : null}</div></div>
      {panel.kv.map((k, i) => <div key={i} className="ev2-kv"><span>{t(k.l)}</span>{k.v}{k.s ? <small>{k.s}</small> : null}</div>)}
      {panel.rel.length ? <><div className="sect">{t(GX.rel)}</div>{panel.rel.map((r, i) => <div key={i} className="ev2-rel"><i className={r.warn ? "w" : ""}><I n={r.icon} /></i><div><p>{boldFirst(r.main)}</p>{r.basis ? <span>{r.basis}</span> : null}</div></div>)}</> : null}
      {panel.note ? <p className="ev2-note">{t(panel.note)}</p> : null}
      <div className="ev2-acts">{panel.decision ? <span className="ev2v-ok"><I n="check" />{t(panel.decision === "added" ? GX.addedDone : GX.skipped)}</span>
        : <><span className="btn3" style={busy ? { opacity: 0.5 } : undefined} {...go(() => a.dismiss(panel.id), busy)}>{t(GX.skip)}</span><span className="btn3 p" style={busy ? { opacity: 0.5 } : undefined} {...go(() => a.addToPlan(panel.id), busy)}>{t(GX.addPlan)}</span></>}</div>
    </div>
  );
}

function PanelM({ panel, t, a, ways, month, busy }: PanelProps) {
  if (!panel) return null;
  if (panel.kind === "reading") {
    const steps = [GX.step1, GX.step2M, GX.step3M];
    return (
      <div className="card mw-list"><div className="ch"><b>{t(GX.readingDots)}</b><span className="sp" /><span>{panel.host}</span></div>
        <div className="mw-stack"><div className="mw-stack s"><div className="mw-chk">{steps.map((s, i) => (
          <div key={i} className={i < panel.step ? "d" : i === panel.step ? "run" : undefined}><i>{i < panel.step ? <I n="check" /> : null}</i><span>{t(s)}</span>{i === 0 && i < panel.step && panel.firstSeconds ? <em>{t(GX.secs, { n: panel.firstSeconds })}</em> : null}</div>
        ))}</div><div className="mw-note"><span>{t(GX.stepNoteM)}</span></div></div>
          <div className="mw-bones"><span className="bone t" /><span className="bone w80" /><span className="bone w60" /></div></div></div>
    );
  }
  if (panel.kind === "posterReading") return <div className="card mw-list"><div className="ch"><b>{t(GX.result)}</b><span className="sp" /></div><div className="mw-note"><span>{t(GX.posterReading)}</span></div></div>;
  if (panel.kind === "failed") {
    const login = panel.reason === "login_required";
    const items: Way[] = login ? ways : [...panel.candidates.map((c) => ({ icon: "calendar", b: c.title as NsMsg, s: c.line as NsMsg, fn: () => a.assessCandidate(c.url) })), ...ways.filter((w) => w.icon === "pen")];
    return (
      <div className="card mw-list"><div className="ch"><b>{t(GX.failTitle)}</b><span className="sp" /><span>{panel.host}</span></div>
        <div className="mw-ul"><div>{login ? <I n="lock" /> : <J n="alert" />}<div><p>{t(login ? GX.loginTitle : GX.notEvent)}</p><small>{t(login ? GX.loginSub : GX.notEventSub)}</small></div></div></div>
        <div className="mw-grp">{t(login ? GX.otherWays : GX.onPage)}</div>
        <div className="mw-stack s"><div>{items.map((w, i) => <div key={i} className="mw-li" {...go(w.fn)}><span className="mw-ic acc"><I n={w.icon} /></span><div className="m"><b>{t(w.b)}</b><span>{t(w.s)}</span></div><em /><I n="right" /></div>)}</div></div>
        <div className="mw-btns"><span className="btnS" {...go(a.tryOther)}>{t(GX.tryOther)}</span></div></div>
    );
  }
  const rel = panel.relM ?? panel.rel;
  return (
    <div className="card mw-list"><div className="ch"><b>{t(GX.result)}</b><span className="sp" />{panel.url ? <a href={panel.url} target="_blank" rel="noreferrer">{t(GX.origin)}<I n="right" /></a> : null}</div>
      <span className="mw-src"><I n={panel.url ? "link" : "image"} />{t(panel.src)}</span>
      <div className="mw-row"><span className="mw-cal"><small>{month(panel.month)}</small><b>{panel.day ?? "—"}</b></span><div className="m"><b>{panel.title}</b>{panel.org ? <div className="s"><span>{panel.org}</span></div> : null}</div><span className="r" /></div>
      {panel.kv.filter((k) => !k.desktopOnly).map((k, i) => <div key={i} className="mw-kv"><span className="l">{t(k.l)}</span><div className="v">{k.v}</div>{k.r ? <span className="r">{t(k.r)}</span> : null}</div>)}
      {rel.length ? <div className="mw-stack s"><div className="mw-ul">{rel.map((r, i) => <div key={i}><I n={r.icon} /><div><p>{boldFirst(r.main)}</p>{r.basis ? <small>{r.basis}</small> : null}</div></div>)}</div></div> : null}
      <div className="mw-btns">{panel.decision ? <span className="ev2v-ok"><I n="check" />{t(panel.decision === "added" ? GX.addedDone : GX.skipped)}</span>
        : <><span className="btnS" style={busy ? { opacity: 0.5 } : undefined} {...go(() => a.dismiss(panel.id), busy)}>{t(GX.skip)}</span><span className="btnP" style={busy ? { opacity: 0.5 } : undefined} {...go(() => a.addToPlan(panel.id), busy)}>{t(GX.addPlan)}</span></>}</div>
    </div>
  );
}

// ——— 补 3 项（ポスター補完 / 手入力）———
function useFillForm(fill: NsAssessFill) {
  const [f, setF] = useState(fill);
  useEffect(() => setF(fill), [fill]);
  return [f, (patch: Partial<NsAssessFill>) => setF((v) => ({ ...v, ...patch }))] as const;
}
function LabelTag({ state, t }: { state?: "guessed" | "missing"; t: NsTextFn }) {
  return state === "guessed" ? <span className="ptag ask">{t(GX.guess)}</span> : state === "missing" ? <span className="ptag todo">{t(GX.unread)}</span> : null;
}
/** 日時：框里画「12/13（土）19:00」，透明的 datetime-local 盖在上面（点开系统日期时间选择）。 */
function WhenInput({ value, text, onChange, label }: { value: string; text: string; onChange: (v: string, text: string) => void; label: string }) {
  const { language } = useOrbitLanguage();
  return (
    <div className="inp ns-srch" style={{ ["--ns-srch-x" as string]: "12px" }}>
      <span className="ns-inp-tx">{text}</span>
      <input className="ns-srch-in" type="datetime-local" aria-label={label} value={value} style={{ opacity: 0 }}
        onClick={(e) => { try { e.currentTarget.showPicker?.(); } catch { /* 不支持就照常输入 */ } }}
        onChange={(e) => { const v = e.target.value; onChange(v, v ? nsWhen(`${v}:00+09:00`, null, language) : ""); }} />
    </div>
  );
}
/** 场所框（同 NsInput；示例画板「場所 读み取れず」框画成聚焦态 = 设计稿 .inp.ph.focus）。 */
function VenueInput({ value, onChange, label, placeholder, focused }: { value: string; onChange: (v: string) => void; label: string; placeholder: string; focused: boolean }) {
  const [focus, setFocus] = useState(false);
  return (
    <div className={`inp ns-srch${focus || focused ? " focus" : ""}${value ? "" : " ph"}`} style={{ ["--ns-srch-x" as string]: "12px" }}>
      <span className="ns-inp-tx">{value || placeholder}</span>
      <input className="ns-srch-in" aria-label={label} value={value} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}
function FillFields({ f, set, t, mobileForm }: { f: NsAssessFill; set: (p: Partial<NsAssessFill>) => void; t: NsTextFn; mobileForm: boolean }) {
  const when = (
    <div className="fld"><label>{t(GX.kWhen)} <span className="req">*</span><LabelTag state={f.basis.startsAt} t={t} /></label>
      <WhenInput value={f.when} text={f.whenText} label={t(GX.kWhen)} onChange={(v, text) => set({ when: v, whenText: text })} />{f.whenHint ? <span className="hint">{f.whenHint}</span> : null}</div>
  );
  const where = (
    <div className="fld"><label>{t(GX.kWhere)} <span className="req">*</span><LabelTag state={f.basis.venue} t={t} /></label>
      <VenueInput value={f.venue} onChange={(v) => set({ venue: v })} label={t(GX.kWhere)} placeholder={t(GX.venueHint)} focused={Boolean(f.focusVenue)} /></div>
  );
  const fees = (["free", "paid", "unknown"] as const).map((k) => {
    const on = f.fee === k;
    const label = t(k === "free" ? GX.free : k === "paid" ? GX.paid : GX.unknown);
    return mobileForm
      ? <span key={k} className={`mw-chip ${on ? "on" : ""}`} {...go(() => set({ fee: k }))}>{on ? <I n="check" /> : null}{label}</span>
      : <span key={k} className={`ev2-oc ${on ? "on" : ""}`} {...go(() => set({ fee: k }))}>{on ? <I n="check" /> : null}{label}</span>;
  });
  return (
    <>
      <div className="fld"><label>{t(GX.fName)}</label><NsInput value={f.title} onChange={(v) => set({ title: v })} label={t(GX.fName)} /></div>
      <div className="fld"><label>{t(GX.fHost)} {f.basis.organizer ? <LabelTag state="guessed" t={t} /> : null}</label><NsInput value={f.organizer} onChange={(v) => set({ organizer: v })} label={t(GX.fHost)} /></div>
      {mobileForm ? <>{when}{where}</> : <div className="frow">{when}{where}</div>}
      <div className="fld"><label>{t(GX.kFee)} <span className="req">*</span></label><div className={mobileForm ? "mw-choice" : "ev2-ocs"}>{fees}</div></div>
      {f.fee === "paid" ? <div className="fld"><label>{t(GX.amount)}</label><NsInput value={f.amount} onChange={(v) => set({ amount: v.replace(/[^\d]/gu, "") })} label={t(GX.amount)} /></div> : null}
    </>
  );
}
/** 弹窗外框（同 NsModal 的 .ovl > .mdl；不带 ns-x-network——人脈稿的 `.frow { align-items: start }` 会让 日時 / 場所 两格错位）。 */
function EvModal({ size = "", title, sub, children, foot, onClose }: { size?: "" | "l"; title: string; sub?: string; children: React.ReactNode; foot: React.ReactNode; onClose: () => void }) {
  const t = useNsText();
  useEscape(true, onClose);
  return (
    <div className="ovl ns-fixed" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`mdl${size ? ` ${size}` : ""}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="mh"><div className="t"><b>{title}</b>{sub ? <span>{sub}</span> : null}</div><span className="ib3 xs" aria-label={t(GX.close)} {...go(onClose)}><I n="x" /></span></div>
        <div className="mb">{children}</div>
        <div className="mf">{foot}</div>
      </div>
    </div>
  );
}
function FillModal({ fill, t, a }: { fill: NsAssessFill; t: NsTextFn; a: NsAssessActions }) {
  const [f, set] = useFillForm(fill);
  const fields = <div className="ev2-fields"><FillFields f={f} set={set} t={t} mobileForm={false} /></div>;
  return (
    <EvModal size="l" title={t(f.poster ? GX.fillTitle : GX.fillTitleManual)} sub={t(GX.fillSub)} onClose={a.closeFill}
      foot={<><span className="nt"><I n="lock" /></span><span className="sp" /><span className="btn3" {...go(a.closeFill)}>{t(GX.cancel)}</span><span className="btn3 p" {...go(() => a.saveFill(f))}>{t(GX.checkThis)}</span></>}>
      {f.poster ? <div className="ev2-pst"><div className="ev2-poster" style={{ backgroundImage: `url('${f.poster}')` }}>{f.blurry ? <span className="ev2-badge">{t(GX.blur)}</span> : null}</div>{fields}</div> : fields}
    </EvModal>
  );
}
function FillPageBody({ fill, t, a }: { fill: NsAssessFill; t: NsTextFn; a: NsAssessActions }) {
  const [f, set] = useFillForm(fill);
  useEffect(() => { fillDraft.current = f; }, [f]);
  return (
    <>
      <div className="mw-nav"><span className="bk" {...go(a.closeFill)}><I n="left" />{t(GX.assess)}</span><span className="sp" /></div>
      <div className="mw-top"><h2>{t(f.poster ? GX.fillTitle : GX.fillTitleManual)}</h2><span className="sp" /></div>
      <div className="mw-sub">{t(GX.fillSub)}</div>
      {f.poster ? <div className="mwe2-poster" style={{ backgroundImage: `url('${f.poster}')` }}>{f.blurry ? <span className="st">{t(GX.blur)}</span> : null}</div> : null}
      <div className="card"><div className="mw-form"><FillFields f={f} set={set} t={t} mobileForm /></div></div>
    </>
  );
}
/** 手机整页的底部按钮读表单当前值（表单状态在页里，按钮在操作条里）。 */
const fillDraft: { current: NsAssessFill | null } = { current: null };
function fillPageM(fill: NsAssessFill, t: NsTextFn, a: NsAssessActions) {
  return {
    body: <FillPageBody fill={fill} t={t} a={a} />,
    bar: <div className="mw-actbar"><div className="bts"><span className="btnS" {...go(a.closeFill)}>{t(GX.cancel)}</span><span className="btnP" {...go(() => a.saveFill(fillDraft.current ?? fill))}>{t(GX.checkThis)}</span></div></div>,
  };
}

// ——— 本文を貼り付ける（设计稿没有单独画板：同 弹窗 / 整页 的外框）———
const pasteDraft = { current: "" };
function PasteBody({ t }: { t: NsTextFn }) {
  const [text, setText] = useState("");
  useEffect(() => { pasteDraft.current = text; }, [text]);
  return <NsTextArea value={text} onChange={setText} label={t(GX.wayPaste)} placeholder={t(GX.pasteHint)} style={{ minHeight: 200 }} />;
}
function PasteModal({ t, a }: { t: NsTextFn; a: NsAssessActions }) {
  return (
    <NsModal title={t(GX.wayPaste)} sub={t(GX.wayPasteSub)} onClose={a.paste.hide}
      foot={<><span className="sp" /><span className="btn3" {...go(a.paste.hide)}>{t(GX.cancel)}</span><span className="btn3 p" {...go(() => a.paste.submit(pasteDraft.current))}>{t(GX.check)}</span></>}>
      <div className="fld"><PasteBody t={t} /></div>
    </NsModal>
  );
}
function pastePageM(t: NsTextFn, a: NsAssessActions) {
  return {
    body: <><div className="mw-nav"><span className="bk" {...go(a.paste.hide)}><I n="left" />{t(GX.assess)}</span><span className="sp" /></div><div className="mw-top"><h2>{t(GX.wayPaste)}</h2><span className="sp" /></div><div className="mw-sub">{t(GX.wayPasteSub)}</div><div className="card"><div className="mw-form"><div className="fld"><PasteBody t={t} /></div></div></div></>,
    bar: <div className="mw-actbar"><div className="bts"><span className="btnS" {...go(a.paste.hide)}>{t(GX.cancel)}</span><span className="btnP" {...go(() => a.paste.submit(pasteDraft.current))}>{t(GX.check)}</span></div></div>,
  };
}

