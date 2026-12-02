"use client";

// イベント二级 · 参加イベント（NSW4-D）。DOM 与类名逐段照抄设计稿：
//   电脑 events-detail-new-style.html「参加イベント（一级页签 · 少量）」「参加イベント · 空（新用户）」「参加コードを入力 · 弹窗」
//   手机 events-detail-mobile.html「参加イベント（二级 · 少量）」「参加イベント · 空」「参加コードを入力」（底部面板）
// 页头 / 页签与 探す 同一个（EvHead，評価 页也用）。数据 = going-live.ts；示例数据 = shared/mock/ns-design/events-going.ts。
// 样式全部来自 orbit-ns/kit（ns-ext-events / ns-mobile-ext-mwe2），不在这里写样式。
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { NsShell } from "../../NsShell";
import { Av } from "../../ns-avatar";
import { NsBone } from "../../ns-loading";
import { I, useNsText, type NsMsg, type NsText, type NsTextFn } from "../../ns-ui";
import { NsModal, go, useEscape, useMobile, type NsLayers } from "../../overlays/ns-overlay";
import { EV_ROOT } from "../detail/ev-parts";
import { GX } from "./going-copy";
import { codeHref, codeValid, useNsGoingLive } from "./going-live";
import type { NsEventsHead, NsGoingRow, NsGoingVM } from "./going-vm";

const PENDING_GOING: NsGoingVM = {
  head: { going: 0, attended: 0, next: null, tabCount: 0 },
  upcoming: Array.from({ length: 3 }, (_, i): NsGoingRow => ({ id: `ns-loading:${i}`, href: "/app/events", month: 0, day: 0, past: false, title: "", sub: "", tag: null, mm: null, people: null, act: null })),
  past: [], prep: null,
};

/** Keep the existing event header and tabs visible while their counts load. */
export function NsEventsLoadingHead({ on, tools }: { head?: NsEventsHead; on: "going" | "assess"; tools?: ReactNode }) {
  const t = useNsText();
  const router = useRouter();
  return <>
    <div className="phd"><div className="r1"><h2>{t(GX.events)}</h2><span className="sp" /></div><div className="r2"><div className="hm"><b className="num" data-ns-loading-key="events-participating" data-ns-loading-type="number"><span style={{ position: "relative" }}><span aria-hidden="true" style={{ visibility: "hidden" }}>00</span><span style={{ position: "absolute", inset: 0, display: "flex" }}><NsBone w="100%" h="100%" r={3} /></span></span></b><span className="u">{t(GX.headUnit)}</span></div></div></div>
    <div className="ptabs"><span className="seg3" role="tablist">{([["discover", GX.discover], ["going", GX.going], ["assess", GX.assess]] as const).map(([key, label]) => <span key={key} className={on === key ? "on" : ""} role="tab" aria-selected={on === key} {...(on === key ? {} : go(() => router.push(key === "discover" ? "/app/events" : `/app/events?tab=${key}`)))}>{t(label)}</span>)}</span><span className="sp" />{tools}</div>
  </>;
}

const MONTH: NsText = { ja: "{n}月", zh: "{n}月", en: "{n}" };

/**
 * 设计稿的搜索框 / URL 框是一段文字（宽度随文字）。产品要能输入：文字照样画出来（空 = 提示语），
 * 一个透明的 input 盖在整个框上接收输入（同 探す 的 TextBox；frame 适配在 product.css .ns-srch）。
 */
export function TextBox({ cls, value, onChange, placeholder, icon, onEnter, children }: { cls: string; value: string; onChange: (v: string) => void; placeholder: string; icon?: string; onEnter?: () => void; children?: ReactNode }) {
  const text = useRef<HTMLSpanElement>(null);
  const box = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => { if (text.current && box.current) box.current.style.setProperty("--ns-srch-x", `${text.current.offsetLeft}px`); });
  return (
    <span className={`${cls} ns-srch`} ref={box}>
      {icon ? <I n={icon} /> : null}
      <span ref={text} style={value ? { color: "var(--ink)" } : undefined}>{value || placeholder}</span>
      {children}
      <input className="ns-srch-in" aria-label={placeholder} value={value} onChange={(e) => onChange(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) onEnter?.(); }} />
    </span>
  );
}

/** 框本身是 .in2 / .inp 时框里的字 + 盖在整个框上的透明 input（同 探す 的 TextBoxInline）；父元素要带 ns-srch。 */
export function InlineText({ value, onChange, placeholder, onEnter, type = "text" }: { value: string; onChange: (v: string) => void; placeholder: string; onEnter?: () => void; type?: string }) {
  const text = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => { const box = text.current?.parentElement; if (text.current && box) box.style.setProperty("--ns-srch-x", `${text.current.offsetLeft}px`); });
  return (
    <>
      <span ref={text} style={value ? { color: "var(--ink)", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } : undefined}>{value || placeholder}</span>
      <input className="ns-srch-in" type={type} aria-label={placeholder} value={value} onChange={(e) => onChange(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) onEnter?.(); }} />
    </>
  );
}

/** 电脑页头（phd：イベント + 参加予定 N 件 · 参加 N 回 · 次）+ 页签（探す / 参加イベント / 評価）+ 右侧工具。 */
export function EvHead({ head, on, tools }: { head: NsEventsHead; on: "going" | "assess"; tools?: ReactNode }) {
  const t = useNsText();
  const router = useRouter();
  const tab = (key: "discover" | "going" | "assess", label: NsText, n?: number) => (
    <span className={on === key ? "on" : ""} role="tab" aria-selected={on === key} {...(on === key ? {} : go(() => router.push(key === "discover" ? "/app/events" : `/app/events?tab=${key}`)))}>{t(label)}{n ? <>{" "}<i>{n}</i></> : null}</span>
  );
  return (
    <>
      <div className="phd">
        <div className="r1"><h2>{t(GX.events)}</h2><span className="sp" /></div>
        <div className="r2"><div className="hm"><b className="num">{head.going}</b><span className="u">{t(GX.headUnit)}</span>{head.attended ? <span className="pill flat">{t(GX.attendedN, { n: head.attended })}</span> : null}</div>
          {head.next ? <div className="ctx"><span className="lb">{t(GX.next)}</span><span><b className="num" style={{ color: "var(--ink)" }}>{head.next.date}</b> {head.next.rest}</span></div> : null}</div>
      </div>
      <div className="ptabs"><span className="seg3" role="tablist">{tab("discover", GX.discover)}{tab("going", GX.going, head.tabCount)}{tab("assess", GX.assess)}</span><span className="sp" />{tools}</div>
    </>
  );
}

/** 手机二级页顶部：‹ イベント + 页名。 */
export function TopM({ title }: { title: string }) {
  const t = useNsText();
  return <><div className="mw-nav"><Link className="bk" href="/app/events"><I n="left" />{t(GX.events)}</Link><span className="sp" /></div><div className="mw-top"><h2>{title}</h2><span className="sp" /></div></>;
}

/** 「/」= 搜索。 */
export function useSlashFocus(ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (e.key !== "/" || e.metaKey || e.ctrlKey || el?.closest("input, textarea, select, [contenteditable]")) return;
      e.preventDefault();
      ref.current?.querySelector("input")?.focus();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [ref]);
}

/** 演示数据（门禁）传 fixture；否则读现有接口（going-live.ts）。 */
export function NsGoingScreen({ fixture }: { fixture?: NsGoingVM }) {
  if (fixture) return <NsGoingView vm={fixture} />;
  return <NsGoingLive />;
}

export function NsGoingLoading() {
  return <NsGoingView vm={PENDING_GOING} loading />;
}

function NsGoingLive() {
  const vm = useNsGoingLive();
  return <NsGoingView vm={vm ?? PENDING_GOING} loading={!vm} />;
}

const matches = (r: NsGoingRow, q: string) => !q || r.title.toLowerCase().includes(q) || r.sub.toLowerCase().includes(q);

function NsGoingView({ vm, loading = false }: { vm: NsGoingVM; loading?: boolean }) {
  const Header = loading ? NsEventsLoadingHead : EvHead;
  const t = useNsText();
  const router = useRouter();
  const mobile = useMobile();
  const [search, setSearch] = useState("");
  const [code, setCode] = useState<{ value: string; error: boolean } | null>(vm.codeInit ?? null);
  const [url, setUrl] = useState("");
  const tools = useRef<HTMLDivElement>(null);
  useSlashFocus(tools);
  const q = search.trim().toLowerCase();
  const upcoming = useMemo(() => vm.upcoming.filter((r) => matches(r, q)), [vm.upcoming, q]);
  const past = useMemo(() => vm.past.filter((r) => matches(r, q)), [vm.past, q]);
  const empty = !loading && vm.upcoming.length === 0 && vm.past.length === 0;
  const nav = (href: string) => () => router.push(href);
  const openCode = () => setCode({ value: "", error: false });
  const assessHref = () => `/app/events?tab=assess${url.trim() ? `&url=${encodeURIComponent(url.trim())}` : ""}`;

  const month = (n: number) => t({ t: MONTH, p: { n } });
  const people = (r: NsGoingRow) => (r.people ? <span className="ev4-mt"><span className="avs2">{r.people.initials.map((a, i) => <Av key={i} cls="avM" t={a} />)}</span>{t(r.people.label)}</span> : <span className="ev4-mt" />);
  const act = (r: NsGoingRow, cls = "btn3 xs") => (loading ? <span className={cls} aria-disabled="true"><NsBone w="4em" h="1em" /></span> : r.act ? <Link className={cls} href={r.act.href} onClick={(e) => e.stopPropagation()}>{t(r.act.label)}</Link> : null);
  const drow = (r: NsGoingRow) => (
    <div key={r.id} className="crow" {...(loading ? { "aria-disabled": true } : go(nav(r.href)))}>
      <div className="nm"><i className={`ev2-dts ${r.past ? "past" : ""}`}><small>{loading ? <NsBone w="3ch" h="1.25em" /> : month(r.month)}</small><b>{loading ? <NsBone w="2ch" h="1.25em" /> : r.day}</b></i><div style={{ minWidth: 0 }}><b>{loading ? <NsBone w="12em" h="1.25em" /> : r.title}</b><span>{loading ? <NsBone w="18em" h="1.25em" /> : r.sub}</span></div></div>
      <div className="pt">{loading ? <span className="ptag plain"><NsBone w="4em" h="1em" /></span> : r.tag ? <span className={`ptag ${r.tag.k}`}>{t(r.tag.l)}</span> : null}{r.mm ? <span className="mm">{t(r.mm)}</span> : null}</div>
      {people(r)}
      <span className="act">{act(r)}</span>
    </div>
  );
  const mrow = (r: NsGoingRow) => (
    <div key={r.id} className="mw-row" {...(loading ? { "aria-disabled": true } : go(nav(r.href)))}>
      <span className={`mw-cal${r.past ? " off" : ""}`}><small>{loading ? <NsBone w="3ch" h="1.25em" /> : month(r.month)}</small><b>{loading ? <NsBone w="2ch" h="1.25em" /> : r.day}</b></span>
      <div className="m"><b>{loading ? <NsBone w="12em" h="1.25em" /> : r.title}</b><div className="s">{r.tag ? <span className={`ptag ${r.tag.k}`}>{t(r.tag.l)}</span> : null}{r.people ? <span>{t(r.people.label)}</span> : r.mm ? <span>{t(r.mm)}</span> : null}</div></div>
      <span className="r">{act(r)}</span>
    </div>
  );
  // 示例行（空状态，设计稿两行淡色）。
  const SAMPLE: { m: number; d: number; past: boolean; tag: [string, NsMsg]; mm: NsMsg; who: NsMsg; dots: number }[] = [
    { m: 1, d: 15, past: false, tag: ["offer", GX.confirmed], mm: GX.seatsLater, who: GX.known, dots: 2 },
    { m: 11, d: 2, past: true, tag: ["plain", GX.attended], mm: GX.nextStep, who: GX.met, dots: 3 },
  ];

  const codeCard = (
    <div className="card"><div className="ch"><b>{t(GX.code)}</b><span className="sp" /></div>
      <div className="ev2-rel"><i><I n="ticket" /></i><div><p>{t(GX.codeQ)}</p><span>{t(GX.codeSub)}</span></div><span className="btn3 xs" {...go(openCode, loading)}>{t(GX.codeEnter)}</span></div></div>
  );
  const assessCard = (
    <div className="card assess">
      <div className="ch"><b>{t(GX.assessUrl)}</b><span className="sp" /></div>
      <div className="in2 ns-srch"><I n="link" />{loading ? <span>{t(GX.assessPaste)}</span> : <InlineText type="url" value={url} onChange={setUrl} placeholder={t(GX.assessPaste)} onEnter={() => router.push(assessHref())} />}<span className="sp" /><span className="btn3 p" style={{ position: "relative" }} {...go(() => router.push(assessHref()), loading)}>{t(GX.assess)}</span></div>
      <p>{t(GX.assessLead)}</p>
    </div>
  );
  const prep = vm.prep ? (
    <div className="card hov prep">
      <div className="ch"><b>{t({ ja: "参加予定", zh: "将参加", en: "Going" })}</b><span className="sp" /><a {...go(() => window.scrollTo(0, 0))}>{t({ t: { ja: "すべて {n}", zh: "全部 {n}", en: "All {n}" }, p: { n: vm.prep.total } })}<I n="right" /></a></div>
      <div className="evm" {...go(nav(vm.prep.href))}><div className="dt"><small>{month(vm.prep.month)}</small><b>{vm.prep.day}</b></div><div><b className="t">{vm.prep.title}</b><span>{vm.prep.sub}</span></div></div>
      {vm.prep.checks ? <div className="chk">{vm.prep.checks.map((c) => (
        <div key={t(c.label)} className={c.state || undefined}><i className="mk">{c.state === "d" ? <I n="check" /> : null}</i><span>{t(c.label)}</span>{c.edit ? <Link className="btn3 xs" href={c.edit}><I n="pen" />{t({ ja: "編集", zh: "编辑", en: "Edit" })}</Link> : null}</div>
      ))}</div> : null}
    </div>
  ) : null;

  const emptyD = vm.emptyPlain ? (
    <div className="card ev2-empty"><div className="none2"><I n="calendar" /><b>{t(GX.emptyTitle)}</b><span className="btn3 p" {...go(nav("/app/events"))}>{t(GX.discover)}</span></div></div>
  ) : (
    <div className="card ev2-empty">
      <div className="none2"><I n="calendar" /><b>{t(GX.emptyTitle)}</b><span>{t(GX.emptySub)}</span><span className="btn3 p" {...go(nav("/app/events"))}>{t(GX.discover)}</span></div>
      <div className="ev4-smph"><span className="ptag plain">{t(GX.sample)}</span>{t(GX.sampleLine)}</div>
      <div className="listcard ev2-l ev4-smp"><div className="lbody">{SAMPLE.map((s, i) => (
        <div key={i} className="crow"><div className="nm"><i className={`ev2-dts ${s.past ? "past" : ""}`}><small>{month(s.m)}</small><b>{s.d}</b></i><div style={{ minWidth: 0 }}><b>{t(GX.sampleName)}</b><span>{t(GX.sampleWhen)}</span></div></div>
          <div className="pt"><span className={`ptag ${s.tag[0]}`}>{t(s.tag[1])}</span><span className="mm">{t(s.mm)}</span></div>
          <span className="ev4-mt"><span className="ev2-mosaic">{Array.from({ length: s.dots }, (_, k) => <i key={k} />)}</span>{t(s.who)}</span><span className="act" /></div>
      ))}</div></div>
    </div>
  );
  const listD = (
    <div className="card listcard ev2-l">
      <div className="thead"><span>{t(GX.colEvent)}</span><span>{t(GX.colStatus)}</span><span>{t(GX.colPeople)}</span><span /></div>
      <div className="lbody">
        {upcoming.length ? <><div className="grp3">{loading ? <NsBone w="8em" h="1em" /> : t(GX.upcomingN, { n: upcoming.length })}</div>{upcoming.map(drow)}</> : null}
        {past.length ? <><div className="grp3">{t(GX.pastN, { n: past.length })}</div>{past.map(drow)}</> : null}
      </div>
    </div>
  );
  const desktop = (
    <>
      <Header head={vm.head} on="going" tools={empty ? null : <div className="tb" ref={tools}>{loading ? <span className="lsrch ns-srch"><I n="search" /><span>{t(GX.searchGoing)}</span><kbd>/</kbd></span> : <TextBox cls="lsrch" icon="search" value={search} onChange={setSearch} placeholder={t(GX.searchGoing)}><kbd>/</kbd></TextBox>}</div>} />
      <div className="grid">
        <div className="col">{empty ? emptyD : listD}</div>
        <div className="col">{prep ? <>{prep}{codeCard}</> : vm.emptyPlain ? codeCard : <>{codeCard}{assessCard}</>}</div>
      </div>
    </>
  );

  const codeCardM = (
    <div className="card mw-list"><div className="ch"><b>{t(GX.code)}</b><span className="sp" /></div>
      <div className="mw-li nr"><span className="mw-ic acc"><I n="ticket" /></span><div className="m"><b>{t(GX.codeQ)}</b><span>{t(GX.codeSub)}</span></div><span className="btn3 xs" {...go(openCode, loading)}>{t(GX.codeEnter)}</span></div></div>
  );
  const mobileBody = (
    <>
      <TopM title={t(GX.going)} />
      {empty ? (
        <div className="card mw-list">
          <div className="mw-empty"><span className="mw-ic"><I n="calendar" /></span><b>{t(GX.emptyTitle)}</b><span>{t(GX.emptySub)}</span><span className="btnP" {...go(nav("/app/events"))}>{t(GX.discover)}</span></div>
          <div className="mw-smph"><span className="ptag plain">{t(GX.sample)}</span><span>{t(GX.sampleLine)}</span></div>
          <div className="mw-smp">{SAMPLE.map((s, i) => (
            <div key={i} className="mw-row"><span className={`mw-cal${s.past ? " off" : ""}`}><small>{month(s.m)}</small><b>{s.d}</b></span><div className="m"><b>{t(GX.sampleName)}</b><div className="s"><span className={`ptag ${s.tag[0]}`}>{t(s.tag[1])}</span><span>{t(s.who)}</span></div></div><span className="r" /></div>
          ))}</div>
        </div>
      ) : (
        <>
          <div className="mw-tool">{loading ? <span className="lsrch ns-srch"><I n="search" /><span>{t(GX.searchGoing)}</span></span> : <TextBox cls="lsrch" icon="search" value={search} onChange={setSearch} placeholder={t(GX.searchGoing)} />}</div>
          <div className="card mw-list">{upcoming.map(mrow)}{past.map(mrow)}</div>
        </>
      )}
      {codeCardM}
    </>
  );

  const go8 = (value: string) => { if (!codeValid(value)) { setCode({ value, error: true }); return; } router.push(codeHref(value)); };
  const layers: NsLayers = code ? (mobile
    ? { mobileOverlay: <CodeSheet t={t} state={code} setState={setCode} onOpen={go8} /> }
    : { desktop: <NsModal size="s" title={t(GX.codeTitle)} sub={t(GX.codeDialogSub)} onClose={() => setCode(null)} foot={<><span className="sp" /><span className="btn3" {...go(() => setCode(null))}>{t(GX.cancel)}</span><span className="btn3 p" {...go(() => go8(code.value))}>{t(GX.open)}</span></>}><CodeField t={t} state={code} setState={setCode} onOpen={go8} /></NsModal> }) : {};

  return <NsShell active="calendar" rootClass={EV_ROOT} mainStyle={{ "--rcol": "340px" } as CSSProperties} main={desktop} mobile={mobileBody} mobileTop={false} layers={layers} />;
}

type CodeState = { value: string; error: boolean };
function CodeField({ t, state, setState, onOpen }: { t: NsTextFn; state: CodeState; setState: (s: CodeState) => void; onOpen: (v: string) => void }) {
  return (
    <div className="fld"><label>{t(GX.code)}</label>
      <div className={`inp ns-srch${state.error ? " err" : ""}`} style={{ ["--ns-srch-x" as string]: "12px" }}>
        <span className="ns-inp-tx">{state.value}</span>
        <input className="ns-srch-in" aria-label={t(GX.code)} value={state.value} maxLength={12} autoFocus autoCapitalize="characters" onChange={(e) => setState({ value: e.target.value.toUpperCase(), error: false })} onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) onOpen(state.value); }} />
      </div>
      {state.error ? <span className="emsg">{t(GX.codeInvalid)}</span> : null}
    </div>
  );
}

/** 手机：参加コードを入力（底部面板，设计稿 .mw-sheet > .mw-form + .mw-btns.w）。 */
function CodeSheet({ t, state, setState, onOpen }: { t: NsTextFn; state: CodeState; setState: (s: CodeState | null) => void; onOpen: (v: string) => void }) {
  const close = () => setState(null);
  useEscape(true, close);
  return (
    <>
      <div className="mw-ovl" onClick={close} />
      <div className="mw-sheet" role="dialog" aria-modal="true" aria-label={t(GX.codeTitle)}>
        <span className="gr" />
        <div className="sh"><div className="t"><b>{t(GX.codeTitle)}</b><span>{t(GX.codeDialogSub)}</span></div><span className="sp" /><span className="ib3 xs" aria-label={t(GX.close)} {...go(close)}><I n="x" /></span></div>
        <div className="mw-form"><CodeField t={t} state={state} setState={(s) => setState(s)} onOpen={onOpen} /></div>
        <div className="mw-btns w"><span className="btnS" {...go(close)}>{t(GX.cancel)}</span><span className="btnP" {...go(() => onOpen(state.value))}>{t(GX.open)}</span></div>
      </div>
    </>
  );
}
