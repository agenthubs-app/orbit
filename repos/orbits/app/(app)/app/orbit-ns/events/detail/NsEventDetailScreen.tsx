"use client";

// イベント詳細 · 新风格（NSW4-D）。DOM 与类名逐段照抄设计稿：
//   电脑 docs/designs/redesign-2026-10/new-style/ja-web-desktop_2026-11-29/events-detail-new-style.html 的 HERO4 / EV3_* / GATE4 / HOSTCARD（画板 1–5、11、24–26）
//   手机 docs/designs/redesign-2026-10/new-style/ja-web-mobile_2026-11-30/events-detail-mobile.html 同名画板（0–4、13、28–30）
// 数据只来自视图数据（detail-vm.ts）；示例数据与真实数据同一形状。改结构前先改设计稿；样式全部来自 orbit-ns/kit。
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { descriptionToMarkdown } from "../../../orbit-2026/events/EventDescription";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import { NsShell } from "../../NsShell";
import { Av } from "../../ns-avatar";
import { I, useNsText, type NsMsg, type NsTextFn } from "../../ns-ui";
import { nsCoverStyle } from "../../ns-cover";
import { usePlace, useDismiss } from "../../network/NsNetworkFilters";
import { NsToast, go, off, useEscape, useMobile } from "../../overlays/ns-overlay";
import { Avs, Back, Ch, Dots, EV_ROOT, Hd4, Kpi, Kv, KvM, Mosaic, NavM, ObE, Pr, Rel, Seats, See, Tag, rcol } from "./ev-parts";
import { DX } from "./detail-copy";
import type { NsEvBadge, NsEvDetailVM, NsEvKpi, NsEvPerson, NsEvRel } from "./detail-vm";

type T = NsTextFn;
const BADGE: Record<NsEvBadge, { text: NsMsg; cls: string }> = {
  open: { text: DX.bOpen, cls: "" }, going: { text: DX.bGoing, cls: "going" }, pending: { text: DX.bPending, cls: "going" }, waitlisted: { text: DX.bWaitlisted, cls: "" },
  ended: { text: DX.bEnded, cls: "" }, live: { text: DX.bLive, cls: "going" }, closed: { text: DX.bClosed, cls: "" }, soon: { text: DX.bSoon, cls: "warn" },
  cancelled: { text: DX.bCancelled, cls: "" }, rejected: { text: DX.bRejected, cls: "" }, host: { text: DX.bHost, cls: "going" },
};
const HOST_KPI = { attend: DX.kAttend, checkin: DX.kCheckin, exchanges: DX.kExch } as const;

export interface NsEvDetailActions {
  share: () => void;
  register: string;
  follow: (() => void) | null;
  followBusy: boolean;
  cancel: () => void;
  cancelBusy: boolean;
}

/** 「会いたい人 · 投資家 4名」里把第一个 bold 加粗（设计稿 <b>4</b>）。 */
function bolded(text: string, bold: string | null | undefined): ReactNode {
  if (!bold) return text;
  const at = text.indexOf(bold);
  return at < 0 ? text : <>{text.slice(0, at)}<b>{bold}</b>{text.slice(at + bold.length)}</>;
}

/** 紹介（Markdown → 设计稿 ev2-md / mw-md：见出し = b.h，段落 p，箇条書き ul）。超过框高 = fold + 「続きを読む」原地展开。 */
function Md({ text, t, mobile, fold: allowFold = true }: { text: string; t: T; mobile: boolean; fold?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"measure" | "fold" | "open" | "short">("measure");
  useLayoutEffect(() => {
    if (state !== "measure") return;
    const el = ref.current;
    if (!el) return;
    setState(allowFold && el.scrollHeight > el.clientHeight + 1 ? "fold" : "short");
  }, [state, text, allowFold]);
  // 主办方贴的长文：单个换行照样换行、「•」转成列表（与旧页 EventDescription 同一套规则，descriptionToMarkdown）。
  const md = descriptionToMarkdown(text);
  const last = md.length;
  const fold = state === "measure" || state === "fold";
  const body = (
    <ReactMarkdown remarkPlugins={[remarkGfm]} skipHtml
      components={{
        h1: ({ children }) => <b className="h">{children}</b>, h2: ({ children }) => <b className="h">{children}</b>, h3: ({ children }) => <b className="h">{children}</b>, h4: ({ children }) => <b className="h">{children}</b>,
        // 手机稿：展开着的最后一段不包 <p>（设计稿 mw-md 末段是裸字，没有段落下边距）。
        p: ({ children, node }) => (mobile && !fold && (node?.position?.end.offset ?? 0) >= last ? <>{children}</> : <p>{children}</p>),
        img: () => null,
        a: ({ children, href }) => <a href={href} target="_blank" rel="noreferrer noopener">{children}</a>,
      }}
    >{md}</ReactMarkdown>
  );
  const btn = <span className="btn3 xs" {...go(() => setState("open"))}>{t(DX.readMore)}<I n="down" /></span>;
  if (mobile) return <><div ref={ref} className={`mw-md${fold ? " fold" : ""}`}>{body}</div>{state === "fold" ? <div className="mw-line"><span className="sp" />{btn}<span className="sp" /></div> : null}</>;
  return <><div ref={ref} className={`ev2-md${fold ? " fold" : ""}`}>{body}</div>{state === "fold" ? <div className="ev2-more">{btn}</div> : null}</>;
}

// ——— 头卡数字条 ———
function kpiCell(k: NsEvKpi, t: T, key: number) {
  switch (k.k) {
    case "until": return <Kpi key={key} l={t(DX.kUntil)} n={String(k.days)} u={t(DX.uDay)} />;
    case "starts": return <Kpi key={key} l={t(DX.kStarts)} n={k.hm} u={t(DX.kToday)} />;
    case "deadline": return <Kpi key={key} l={t(DX.kDeadline)} n={k.date} u={k.tail} />;
    case "groups": return <Kpi key={key} l={t(DX.kGroups)} n={k.date} u={k.hm} />;
    case "known": return <Kpi key={key} l={t(DX.kKnown)} n={String(k.n)} u={t(DX.uPeople)} extra={k.avs.length ? <Avs people={k.avs} /> : undefined} />;
    case "wanted": return <Kpi key={key} l={t(DX.kWanted)} n={String(k.n)} u={t(DX.uPeople)} extra={k.avs.length ? <Avs people={k.avs} /> : undefined} />;
    case "met": return <Kpi key={key} l={t(DX.kMet)} n={String(k.n)} u={t(DX.uPeople)} extra={k.avs.length ? <Avs people={k.avs} /> : undefined} />;
    case "applied":
    case "going": return <Kpi key={key} l={t(k.k === "applied" ? DX.kApplied : DX.kGoing)} n={String(k.n)} u={t(DX.uOfPeople, { n: k.cap })} extra={<i className="ev3-bar"><u style={{ width: `${pct(k.n, k.cap)}%` }} /></i>} />;
    case "meetings": return <Kpi key={key} l={t(DX.kMeetings)} n={String(k.n)} u={t(DX.uCase)} />;
    case "next": return <Kpi key={key} l={t(DX.kNext)} n={String(k.done)} u={t(DX.uOfDone, { n: k.total })} extra={<Dots n={k.total} d={k.done} />} />;
    case "hostCount": return <Kpi key={key} l={t(HOST_KPI[k.l])} n={k.n === null ? "—" : String(k.n)} u={k.n === null ? undefined : t(k.l === "exchanges" ? DX.uCase : DX.uPeople)} />;
  }
}
const pct = (n: number, cap: number) => (cap > 0 ? Math.round(Math.min(1, n / cap) * 100) : 0);
function kpiCellM(k: NsEvKpi, t: T, key: number) {
  const cell = (l: string, n: string, u?: string, extra?: ReactNode) => <div key={key}><span>{l}</span><b>{n}{u ? <small>{u}</small> : null}</b>{extra}</div>;
  const avs = (p: NsEvPerson[]) => (p.length ? <span className="mw-avs">{p.map((x, i) => <Av key={i} cls="avM" t={x.a} seed={x.seed} />)}</span> : null);
  switch (k.k) {
    case "until": return cell(t(DX.kUntil), String(k.days), t(DX.uDay));
    case "starts": return cell(t(DX.kStarts), k.hm, t(DX.kToday));
    case "deadline": return cell(t(DX.kDeadline), k.date, k.tail);
    case "groups": return cell(t(DX.kGroups), k.date, k.hm);
    case "known": return cell(t(DX.kKnown), String(k.n), t(DX.uPeople), avs(k.avs));
    case "wanted": return cell(t(DX.kWanted), String(k.n), t(DX.uPeople), avs(k.avs));
    case "met": return cell(t(DX.kMet), String(k.n), t(DX.uPeople), avs(k.avs));
    case "applied": return cell(t(DX.kApplied), String(k.n), t(DX.uOfPeople, { n: k.cap }), <span className="mw-pb w" style={{ "--p": `${pct(k.n, k.cap)}%` } as CSSProperties}><i /></span>);
    case "going": return cell(t(DX.kGoing), String(k.n), t(DX.uOfPeople, { n: k.cap }), <span className="mw-pb w mw-meter lv2" style={{ "--p": `${pct(k.n, k.cap)}%` } as CSSProperties}><i /></span>);
    case "meetings": return cell(t(DX.kMeetings), String(k.n), t(DX.uCase));
    case "next": return cell(t(DX.kNext), String(k.done), t(DX.uOfDone, { n: k.total }), <span className="mw-pips">{Array.from({ length: k.total }, (_, i) => <i key={i} className={i < k.done ? "on" : ""} />)}</span>);
    case "hostCount": return cell(t(HOST_KPI[k.l]), k.n === null ? "—" : String(k.n), k.n === null ? undefined : t(k.l === "exchanges" ? DX.uCase : DX.uPeople));
  }
}

const feeLine = (vm: NsEvDetailVM, t: T) => (vm.fee.yen === null ? t(DX.feeTbd) : vm.fee.yen === 0 ? t(DX.free) : `¥${vm.fee.yen.toLocaleString("en-US")}`);
const capLine = (vm: NsEvDetailVM, t: T) => (vm.capacity ? t(vm.capacity.kind === "cap" ? DX.capacity : DX.attendedN, { n: vm.capacity.n }) : null);
const hostLine = (vm: NsEvDetailVM, t: T) => [vm.host.name ?? t(DX.hostUnnamed), vm.host.editions ? t(DX.hostRan, { n: vm.host.editions }) : null].filter(Boolean).join(" · ");
const hostSub = (vm: NsEvDetailVM, t: T) => [vm.host.editions ? t(DX.hostRan, { n: vm.host.editions }) : null, vm.host.mine ? t(DX.hostYou, { n: vm.host.mine }) : null].filter(Boolean).join(" · ");
const sayOf = (vm: NsEvDetailVM, t: T, mobile: boolean): string => {
  const m = vm.mine!;
  if (mobile && (m.say === "prep" || m.say === "confirmed")) return t(DX.sayConfirmedM);
  return m.say === "prep" ? t(DX.sayPrep, { n: m.prepLeft }) : m.say === "published" ? t(DX.sayPublished) : m.say === "pending" ? t(DX.sayPending) : m.say === "waitlisted" ? t(DX.sayWaitlisted) : t(mobile ? DX.sayConfirmedM : DX.sayConfirmed);
};
const noteOf = (vm: NsEvDetailVM, t: T): string | null => {
  const n = vm.mine?.note;
  if (!n) return null;
  if (typeof n === "object") return n.data;
  return n === "publish" ? (vm.mine?.publishAt ? t(DX.pubNote, { at: vm.mine.publishAt }) : t(DX.hostDecides)) : t(DX.hostDecides);
};

export function NsEventDetailScreen({ vm, status, actions, overlay: initialOverlay = null, toast, onRetry }: { vm: NsEvDetailVM | null; status: "ok" | "loading" | "missing" | "error"; actions: NsEvDetailActions; overlay?: "menu" | "cancel" | null; toast?: NsMsg | null; onRetry?: () => void }) {
  const t = useNsText();
  const mobile = useMobile();
  const [overlay, setOverlay] = useState<"menu" | "cancel" | null>(initialOverlay);
  const more = useRef<HTMLSpanElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const menuOpen = overlay === "menu" && !mobile;
  usePlace(menuOpen, more, pop);
  useDismiss(menuOpen, () => setOverlay(null), [more, pop]);
  useEscape(overlay !== null, () => { if (!actions.cancelBusy) setOverlay(null); });

  (require("../../../../../rum/content-ready") as typeof import("../../../../../rum/content-ready")).useContentReady(`/app/events/${encodeURIComponent(vm?.eventId ?? "")}`, status === "ok" ? vm : null);
  if (status !== "ok" || !vm) {
    const desktop = status === "loading" ? <>{<Back href="/app/events" label={t(DX.back)} />}<LoadingD /></> : <><Back href="/app/events" label={t(DX.back)} /><div className="card ev2-empty"><div className="none2"><I n="calendar" /><b>{t(status === "missing" ? DX.missTitle : DX.failTitle)}</b><span>{t(status === "missing" ? DX.missBody : DX.failBody)}</span>{status === "missing" ? <Link className="btn3 p" href="/app/events">{t(DX.upcoming)}</Link> : <span className="btn3 p" {...go(onRetry ?? (() => undefined))}>{t(DX.retry)}</span>}</div></div></>;
    const mob = status === "loading" ? <><NavM href="/app/events" label={t(DX.back)} /><LoadingM /></> : <><NavM href="/app/events" label={t(DX.back)} /><div className="card"><div className="mw-empty"><span className="mw-ic"><I n="calendar" /></span><b>{t(status === "missing" ? DX.missTitle : DX.failTitle)}</b><span>{t(status === "missing" ? DX.missBody : DX.failBody)}</span>{status === "missing" ? <Link className="btnP" href="/app/events">{t(DX.upcoming)}</Link> : <span className="btnP" {...go(onRetry ?? (() => undefined))}>{t(DX.retry)}</span>}</div></div></>;
    return <NsShell active="calendar" rootClass={EV_ROOT} mainStyle={rcol(360)} main={desktop} mobile={mob} mobileBare mobileOverlay={status === "loading" ? <div className="mw-actbar"><div className="mw-bones"><span className="bone b" /></div></div> : null} />;
  }

  const id = encodeURIComponent(vm.eventId);
  const badge = BADGE[vm.badge];
  const past = vm.state === "ended";
  const menuItems = [
    { icon: "calendar", label: DX.mCalendar, href: "/app/tasks?tab=calendar" },
    { icon: "user", label: DX.mProfile, href: "/app/profile" },
    { icon: "pen", label: DX.mEntry, href: `/app/events/${id}/register` },
  ];
  const openCancel = () => setOverlay("cancel");
  const doCancel = () => { actions.cancel(); };

  // ——— 共用小块 ———
  const followBtn = vm.host.following === null ? null : <span className="btn3 xs" aria-pressed={vm.host.following} {...go(actions.follow ?? (() => undefined), actions.followBusy || !actions.follow)}>{t(vm.host.following ? DX.following : DX.follow)}</span>;
  const hostPage = vm.host.page ? <See label={t(DX.hostPage)} href={vm.host.page} /> : undefined;
  const showHost = Boolean(vm.host.name);

  // ================= 电脑 =================
  const kpiD = vm.kpis.length ? <div className={`ev3-kpi${vm.kpis.length === 3 ? " n3" : ""}`}>{vm.kpis.map((k, i) => kpiCell(k, t, i))}</div> : null;
  const hero = (
    <div className="card ev3-hero">
      <div className={`ev2-cv ev3-cv${past ? " past" : ""}`} style={nsCoverStyle(vm.cover, vm.eventId)}><span className="dtc"><small>{vm.month}{t({ ja: "月", zh: "月", en: "/" })}</small><b>{vm.day}</b></span><span className={`ev2-badge${badge.cls ? ` ${badge.cls}` : ""}`}>{t(badge.text)}</span></div>
      <div className="ev3-hm">
        <div className="tr"><h2>{vm.title}</h2><span className="ib3 xs" aria-label={t(DX.share)} {...go(actions.share)}><I n="share" /></span>{vm.menu ? <span ref={more} className={`ib3 xs${menuOpen ? " anc" : ""}`} aria-label={t(DX.more)} aria-haspopup="menu" aria-expanded={menuOpen} {...go(() => setOverlay(menuOpen ? null : "menu"))}><I n="more" /></span> : null}</div>
        <div className="ev2-host"><Av cls="avM xs" t={vm.host.a} seed={vm.host.seed} />{hostLine(vm, t)}</div>
        <div className="ev3-fx"><div><I n="calendar" />{vm.when}</div><div><I n="pin" />{vm.venue ?? t(DX.venueTbd)}</div><div><I n="ticket" />{feeLine(vm, t)}</div>{capLine(vm, t) ? <div><I n="users" />{capLine(vm, t)}</div> : null}</div>
        {kpiD}
      </div>
    </div>
  );
  const introD = vm.intro ? <div className="card"><Ch title={t(DX.intro)} /><Md text={vm.intro} t={t} mobile={false} fold={!past} /></div> : null;
  const agendaD = (
    <div className="card"><Ch title={t(DX.agenda)} right={vm.agenda.length && vm.agendaRange ? <span>{vm.agendaRange}</span> : undefined} />
      {vm.agenda.length ? <div className="ev2-ag">{vm.agenda.map((a, i) => <div key={i} className={a.cls}><time>{a.at}</time><div><b>{a.title}</b>{a.detail ? <span>{a.detail}</span> : null}</div>{a.cls === "now" ? <em>{t(DX.now)}</em> : <i />}</div>)}</div> : <p className="ev2-note">{t(DX.agendaNone)}</p>}
    </div>
  );
  const hostD = showHost ? (
    <div className="card"><Ch title={t(DX.host)} right={hostPage} />
      <Pr a={vm.host.a} n={vm.host.name ?? ""} sub={hostSub(vm, t)} tail={followBtn} seed={vm.host.seed} />
      {vm.host.next && past ? <Kv l={t(DX.nextEdition)} v={<b>{vm.host.next.date}</b>} s={<>{vm.host.next.title}{vm.host.next.open ? <small>{t(DX.bOpen)}</small> : null}</>} /> : null}
      {vm.host.past.length ? <><div className="sect">{t(DX.pastEvents)}</div>{vm.host.past.map((p, i) => <Kv key={i} l={p.date} v={p.title} s={p.n !== null ? <small>{t(DX.peopleN, { n: p.n })}</small> : undefined} />)}</> : null}
    </div>
  ) : null;
  const relD = vm.rel.length ? <div className="card"><Ch title={t(DX.rel)} />{vm.rel.map((r: NsEvRel, i) => <Rel key={i} icon={r.icon} main={bolded(r.main, r.bold)} basis={r.basis ?? undefined} w={r.warn ? "w" : ""} />)}</div> : null;
  const joinD = vm.join ? (
    <div className="card"><Ch title={t(DX.join)} />
      {vm.join.seats ? <><Seats n={vm.join.seats.n} cap={vm.join.seats.cap} /><div className="ev4-lg"><span>{t(DX.applied)} <b className="num">{vm.join.seats.n}</b></span><span className="e">{t(DX.left)} <b className="num">{Math.max(0, vm.join.seats.cap - vm.join.seats.n)}</b></span></div></> : null}
      <Kv l={t(DX.joinKv)} v={t(vm.join.review ? DX.joinReview : DX.joinInstant)} />
      <div className="ev2-acts">{vm.join.action === "full" ? <span className="btnP" style={off(true)}>{t(DX.full)}</span> : <Link className="btnP" href={actions.register}>{t(vm.join.action === "waitlist" ? DX.waitlist : DX.join)}</Link>}</div>
    </div>
  ) : null;
  const tag = (p: NsEvPerson) => (p.tag ? <Tag k={p.tag.k} l={t(p.tag.l)} /> : null);
  const peopleD = (() => {
    const p = vm.people;
    if (!p) return null;
    if (p.kind === "gate") return <div className="card"><Hd4 k={t(DX.people)} c={t(past ? DX.pastGate : DX.peopleGate)} /><div className="ev2-gap s" /><div className="ev2-cnt"><Mosaic n={12} /><span className="sp" /><small><I n="lock" /> </small></div></div>;
    if (p.kind === "sample") return <div className="card"><Hd4 k={t(DX.people)} c={t(DX.noRegs)} /><div className="ev4-smph"><Tag k="plain" l={t(DX.sample)} />{t(DX.sampleLine)}</div><div className="ev4-smp">{[["A", DX.sampleA, DX.sampleSub, "goal", DX.tFounder], ["B", DX.sampleB, DX.sampleSub, "goal", DX.tInvestor], ["C", DX.sampleC, DX.sampleSubC, "offer", DX.tKnown]].map(([a, n, s, k, l]) => <Pr key={a as string} a={a as string} n={t(n as NsMsg)} sub={t(s as NsMsg)} tail={<Tag k={k as string} l={t(l as NsMsg)} />} />)}</div></div>;
    return null;
  })();
  const pplD = vm.ppl ? (
    <div className="card ev3-ppl"><Hd4 k={t(DX.people)} c={vm.ppl.say ?? t(DX.goingN, { n: vm.ppl.total })} right={vm.ppl.total > 0 ? <See label={t(DX.seeAll, { n: vm.ppl.total })} href={`/app/events/${id}/people`} /> : undefined} />
      {vm.ppl.mix ? <><div className="ev3-mix">{vm.ppl.mix.map((m, i) => <i key={i} className={`a${i + 1}`} style={{ flex: m.n }} />)}</div><div className="ev3-lg">{vm.ppl.mix.map((m, i) => <div key={i}><i className={`a${i + 1}`} />{m.label}<b className="num">{m.n}</b></div>)}<span className="src">{t(DX.mixSrc)}</span></div></> : null}
      {vm.ppl.picks.length ? <><div className="sect">{t(DX.wantedOrder)}</div><div className="ev3-pcs">{vm.ppl.picks.map((p) => <div key={p.id} className="ev3-pc"><div className="h"><Av cls="avM" t={p.a} seed={p.seed} />{tag(p)}</div><b>{p.name}</b><span>{p.sub}</span>{p.note ? <p>{p.note}</p> : null}</div>)}</div></> : null}
    </div>
  ) : null;
  const knownD = vm.known.length ? <div className="card"><Ch title={t(DX.kKnown)} />{vm.known.map((p) => <Pr key={p.id} a={p.a} n={p.name} sub={p.sub} seed={p.seed} />)}</div> : null;
  const mineD = vm.mine ? (() => {
    const m = vm.mine;
    const note = noteOf(vm, t);
    return (
      <div className="card ev3-me"><Hd4 k={t(DX.mine)} c={sayOf(vm, t, false)} />
        {m.timeline ? <><div className="sect">{t(DX.flow)}</div><div className="ev3-tl">
          {m.timeline.pub ? <div className="ev5-pub"><i /><time>{m.timeline.pub.at}</time><b>{t(m.timeline.pub.done ? DX.pubDone : DX.pub)}</b><em>{t(DX.seatsPicks)}</em></div> : null}
          {m.timeline.items.map((x, i) => <div key={i} style={{ flex: x.flex }} className={x.round ? "r" : ""}><i /><time>{x.at}</time><b>{x.label}</b>{x.round ? <em className="seat"><I n="users" />{x.seat ?? t(DX.seatLater)}</em> : x.em ? <em>{x.em}</em> : null}</div>)}
          {m.timeline.end ? <time className="end">{m.timeline.end}</time> : null}</div></> : null}
        {note ? <p className="ev2-note">{note}</p> : null}
        <div className="ev2-acts ev3-ft">
          {m.prep ? <div className="ev3-prep"><span>{t(DX.prep)}</span><b className="num">{m.prep.done}<small>/ {m.prep.total}</small></b><span className="ev3-pips">{Array.from({ length: m.prep.total }, (_, i) => <i key={i} className={i < m.prep!.done ? "d" : ""} />)}</span>{m.prep.next ? <span className="nx">{t(DX.prepNext, { x: t(m.prep.next) })}</span> : null}</div> : null}
          <span className="sp" />
          {m.report ? <span className="btnS">{t(DX.report)}</span> : null}
          {m.venueMode ? <Link className="btnP" href={`/app/events/${id}/live?view=live`}>{t(DX.venueMode)}</Link> : m.goPrep ? <Link className="btnP" href={`/app/events/${id}/prep`}>{t(DX.goPrep)}</Link> : null}
        </div>
      </div>
    );
  })() : null;
  const endedD = vm.ended ? (
    <div className="card"><Ch title={t(DX.joined)} />
      <div className="ev2-sts">{vm.ended.attended ? <Tag k="offer" l={t(DX.attended)} /> : <Tag k="plain" l={t(DX.notCheckedIn)} />}<span>{dateNo(vm, t)}</span></div>
      {vm.ended.record || vm.ended.recap ? <div className="ev2-acts">{vm.ended.record ? <Link className={vm.ended.recap ? "btnS" : "btnP"} href={`/app/events/${id}/live?view=record`}>{t(DX.venueRecord)}</Link> : null}{vm.ended.recap ? <Link className="btnP" href={`/app/events/${id}/after`}>{t(DX.recap)}</Link> : null}</div> : null}
    </div>
  ) : null;
  const metD = vm.ended?.met.length ? <div className="card"><Ch title={t(DX.metCard)} right={<See label={t(DX.seeAttendees)} href={`/app/events/${id}/people`} />} />{vm.ended.met.map((p) => <Pr key={p.id} a={p.a} n={p.name} sub={p.sub} seed={p.seed} tail={<span className="ev2v-ok"><I n="check" />{t(DX.inNetwork)}</span>} />)}</div> : null;

  // ——— 12-06 主催者が開いたとき（#51 / #59 / #60）———
  const hr = hostRows(vm, t, id);
  const ops = `/app/events/${id}/operations`;
  const hostMeD = hr ? <div className="card"><Ch title={t(DX.hostMe)} />{hr.me.map((r) => <div key={r.key} className="ad"><span className="ai"><I n={r.icon} /></span><div className="m"><b>{r.b}</b><span>{r.sub}</span></div><Link className="btn3 xs" href={r.href}>{r.btn}</Link></div>)}<div className="ev2-acts"><Link className="btnP" href={ops}>{t(DX.hostOps)}</Link></div></div> : null;
  const hostMineD = hr?.mine.length ? <div className="card"><Ch title={t(DX.mine)} />{hr.mine.map((r) => <div key={r.key} className="ad"><span className="ai"><I n={r.icon} /></span><div className="m"><b>{r.b}</b><span>{r.sub}</span></div><Link className="btn3 xs" href={r.href}>{r.btn}</Link></div>)}</div> : null;

  let colA: ReactNode, colB: ReactNode;
  if (vm.hosting) {
    if (vm.state === "ended") { colA = <>{introD}{agendaD}</>; colB = <>{hostMeD}{hostMineD}</>; }
    else if (vm.state === "open") { colA = <>{introD}{agendaD}{peopleD}</>; colB = <>{hostMeD}</>; }
    else { colA = <>{mineD}{pplD}{peopleD}</>; colB = <>{hostMeD}{knownD}{introD}</>; }
  } else if (vm.state === "open") { colA = <>{introD}{agendaD}{peopleD}</>; colB = <>{joinD}{relD}{hostD}</>; }
  else if (vm.state === "ended") { colA = <>{introD}{agendaD}{metD}{peopleD}</>; colB = <>{endedD}{hostD}</>; }
  else { colA = <>{mineD}{pplD}{peopleD}</>; colB = <>{knownD}{introD}{hostD}</>; }

  const menuPop = menuOpen ? (
    <div ref={pop} className="pop ev3-p-more" role="menu">
      {menuItems.map((m) => <Link key={m.icon} role="menuitem" className="mi" href={m.href}><I n={m.icon} />{t(m.label)}</Link>)}
      <div className="sep" />
      <div className="mi dng" role="menuitem" {...go(() => { setOverlay(null); openCancel(); })}><I n="x" />{t(DX.mCancel)}</div>
    </div>
  ) : null;
  const cancelD = overlay === "cancel" && !mobile ? (
    <div className="ovl ns-fixed" onClick={(e) => { if (e.target === e.currentTarget && !actions.cancelBusy) setOverlay(null); }}>
      <div className="mdl s" role="dialog" aria-modal="true" aria-label={t(DX.cTitle)}>
        <div className="mh"><div className="t"><b>{t(DX.cTitle)}</b><span>{t(DX.cSub)}</span></div><span className="ib3 xs" aria-label={t(DX.cKeepGoing)} {...go(() => setOverlay(null), actions.cancelBusy)}><I n="x" /></span></div>
        <div className="mb"><ObE cv={vm.cover} eventId={vm.eventId} t={vm.title} s={vm.cancel.sub} />{vm.cancel.fee ? <Rel icon="wallet" main={t(DX.cFee, { fee: vm.cancel.fee.toLocaleString("en-US") })} /> : null}<Rel icon="check" main={t(DX.cKeep, { n: vm.cancel.wanted })} /></div>
        <div className="mf"><span className="sp" /><span className="btn3" {...go(() => setOverlay(null), actions.cancelBusy)}>{t(DX.cKeepGoing)}</span><span className="btn3 p dng" style={off(actions.cancelBusy)} {...go(doCancel, actions.cancelBusy)}>{t(DX.cDo)}</span></div>
      </div>
    </div>
  ) : null;

  const desktop = (
    <>
      <Back href="/app/events" label={t(DX.back)} />
      {hero}
      <div className="grid"><div className="col">{colA}</div><div className="col">{colB}</div></div>
      {menuPop}
      {cancelD}
      {toast && !mobile ? <NsToast msg={toast} mobile={false} /> : null}
    </>
  );

  // ================= 手机 =================
  const coverM = (
    <div className="card mw-cover">
      <div className={`cv${past ? " past" : " "}`} style={nsCoverStyle(vm.cover, vm.eventId)}><span className="dtc"><small>{vm.month}{t({ ja: "月", zh: "月", en: "/" })}</small><b>{vm.day}</b></span><span className="st">{t(badge.text)}</span></div>
      <div className="bd"><h2>{vm.title}</h2>
        <div className="mw-line"><span className="mw-avs"><Av cls="avM" t={vm.host.a} seed={vm.host.seed} /></span><span>{hostLine(vm, t)}</span></div>
        <p className="mw-p s">{[vm.when, vm.venue ?? t(DX.venueTbd)].join(" · ")}</p>
        <p className="mw-p s">{[feeLine(vm, t), capLine(vm, t)].filter(Boolean).join(" · ")}</p>
        {vm.kpisM.length ? <div className="mw-nums" style={{ "--n": vm.kpisM.length } as CSSProperties}>{vm.kpisM.map((k, i) => kpiCellM(k, t, i))}</div> : null}
      </div>
    </div>
  );
  const joinM = vm.join ? (() => {
    const s = vm.join.seats;
    const per = s ? Math.max(1, Math.ceil(s.cap / 30)) : 1;
    return (
      <div className="card mw-list"><Ch title={t(DX.join)} />
        {s ? <><div className="mw-seats">{Array.from({ length: Math.ceil(s.cap / per) }, (_, i) => <u key={i} className={i < Math.round(s.n / per) ? "a" : ""} />)}</div>{per > 1 ? <div className="mw-p s">{t(DX.perCell, { n: per })}</div> : null}<div className="mw-lg"><span style={{ "--c": "var(--acc)" } as CSSProperties}>{t(DX.applied)}<b>{s.n}</b></span><span className="e">{t(DX.left)}<b>{Math.max(0, s.cap - s.n)}</b></span></div></> : null}
        <KvM l={t(DX.joinKv)} v={t(vm.join.review ? DX.joinReview : DX.joinInstant)} />
      </div>
    );
  })() : null;
  const relM = vm.rel.length ? <div className="card mw-list"><Ch title={t(DX.rel)} /><div className="mw-ul">{vm.rel.map((r, i) => <div key={i}><I n={r.icon} /><div><p>{bolded(r.main, r.bold)}</p>{r.basis ? <small>{r.basis}</small> : null}</div></div>)}</div></div> : null;
  const introM = vm.intro ? <div className="card mw-list"><Ch title={t(DX.intro)} /><Md text={vm.intro} t={t} mobile fold={!past} /></div> : null;
  const agendaM = (
    <div className="card mw-list"><Ch title={t(DX.agenda)} right={vm.agenda.length && vm.agendaRange ? <span>{vm.agendaRange}</span> : undefined} />
      {vm.agenda.length ? <div className="mw-ag">{vm.agenda.map((a, i) => <div key={i} className={a.cls}><time>{a.at}</time><i className={/round/iu.test(a.title) && vm.state !== "ended" ? "mt" : ""} /><div><b>{a.title}</b>{a.detail ? <span>{a.detail}</span> : null}</div><span /></div>)}</div> : <div className="mw-note"><span>{t(DX.agendaNone)}</span></div>}
    </div>
  );
  const hostM = showHost ? (
    <div className="card mw-list"><Ch title={t(DX.host)} right={hostPage} />
      <div className="mw-row"><Av cls="avM m" t={vm.host.a} seed={vm.host.seed} /><div className="m"><b>{vm.host.name}</b><div className="s"><span>{hostSub(vm, t)}</span></div></div><span className="r">{followBtn}</span></div>
      {vm.host.next && past ? <div className="mw-kv"><span className="l">{t(DX.nextEdition)}</span><div className="v b">{`${vm.host.next.date}${vm.host.next.title}`}</div>{vm.host.next.open ? <span className="r">{t(DX.bOpen)}</span> : null}</div> : null}
      {vm.host.past.length ? <><div className="mw-grp">{t(DX.pastEvents)}</div>{vm.host.past.map((p, i) => <KvM key={i} l={p.date} v={p.title} r={p.n !== null ? t(DX.peopleN, { n: p.n }) : ""} />)}</> : null}
    </div>
  ) : null;
  const rowM = (p: NsEvPerson, r: ReactNode) => <div key={p.id} className="mw-row"><Av cls="avM m" t={p.a} seed={p.seed} /><div className="m"><b>{p.name} <span>{p.sub}</span></b><div className="s">{tag(p)}{p.note ? <span>{p.note}</span> : null}</div></div><span className="r">{r}</span></div>;
  const peopleM = (() => {
    const p = vm.peopleM ?? vm.people;
    if (!p) return null;
    if (p.kind === "sample") return <div className="card mw-stack"><div className="mw-band"><span className="mw-k">{t(DX.people)}</span><p>{t(DX.noRegs)}</p></div><div><div className="mw-smph"><Tag k="plain" l={t(DX.sample)} /><span>{t(DX.sampleLine)}</span></div><div className="mw-smp">{[["A", DX.sampleA, DX.sampleSub, "goal", DX.tFounder], ["B", DX.sampleB, DX.sampleSub, "goal", DX.tInvestor], ["C", DX.sampleC, DX.sampleSubC, "offer", DX.tKnown]].map(([a, n, s, k, l]) => <div key={a as string} className="mw-row"><Av cls="avM m" t={a as string} /><div className="m"><b>{t(n as NsMsg)}</b><div className="s"><span>{t(s as NsMsg)}</span></div></div><span className="r"><Tag k={k as string} l={t(l as NsMsg)} /></span></div>)}</div></div></div>;
    if (p.kind === "gate") return <div className="card mw-list"><Ch title={t(DX.people)} right={<span>{t(DX.peopleN, { n: p.total })}</span>} /><div className="mw-note"><I n="lock" /><span>{t(past ? DX.pastGate : DX.peopleGate)}</span></div></div>;
    return <PeopleListM rows={p.rows} total={p.total} t={t} lockNote={vm.lockNote} href={`/app/events/${id}/people`} row={rowM} />;
  })();
  const mineM = vm.mine ? (() => {
    const m = vm.mine;
    const tl = m.timeline;
    const shown = tl ? (tl.items.some((x) => x.round || x.em) ? tl.items.filter((x) => x.round || x.em) : tl.items) : [];
    const note = noteOf(vm, t);
    return (
      <div className="card mw-stack">
        <div className="mw-band"><span className="mw-k">{t(DX.mine)}</span><p>{sayOf(vm, t, true)}</p>
          {tl && tl.items.length ? <div className="fig"><div className="mw-stk">{tl.items.map((x, i) => <i key={i} style={{ "--c": x.round ? "color-mix(in oklab,var(--acc) 55%,var(--card))" : "var(--well)", flex: x.flex } as CSSProperties} />)}</div><div className="mw-axis"><span>{tl.items[0]!.at}</span><span>{tl.end ?? ""}</span></div></div> : null}
        </div>
        {tl ? <div className="mw-stack s"><div className="mw-ag">
          {tl.pub ? <div className=""><time>{tl.pub.at}</time><i className="mt" /><div><b>{t(tl.pub.done ? DX.pubDone : DX.pub)}</b><span>{t(DX.seatsPicks)}</span></div><span /></div> : null}
          {shown.map((x, i) => x.round ? <div key={i} className=""><time>{x.at}</time><i className="mt" /><div><b>{x.label}</b></div><em><I n="users" />{x.seat ?? t(DX.seatLater)}</em></div> : <div key={i} className=""><time>{x.at}</time><i className="" /><div><b>{x.label}</b>{x.em ? <span>{x.em}</span> : null}</div><span /></div>)}
        </div>{note ? <div className="mw-note"><span>{note}</span></div> : null}</div> : null}
      </div>
    );
  })() : null;
  const pplM = vm.ppl && (vm.ppl.mix || vm.ppl.picks.length) ? (
    <div className="card mw-list"><Ch title={t(vm.ppl.mix ? DX.mixTitle : DX.kWanted)} />
      {vm.ppl.mix ? <div className="mw-band"><p>{vm.ppl.say}</p><div className="fig"><div className="mw-stack s"><div><div className="mw-stk">{vm.ppl.mix.map((m, i) => <i key={i} style={{ "--c": MIX_C[i % 4], flex: m.n } as CSSProperties} />)}</div><div className="mw-leg">{vm.ppl.mix.map((m, i) => <div key={i}><span style={{ "--c": MIX_C[i % 4] } as CSSProperties}>{m.label}</span><b>{m.n}</b></div>)}</div></div><div className="mw-note"><span>{t(DX.mixSrc)}</span></div></div></div></div> : null}
      {vm.ppl.picks.length ? <>{vm.ppl.mix ? <div className="mw-grp">{t(DX.wantedOrder)}</div> : null}<div className="mw-hs in">{(vm.ppl.picksM ?? vm.ppl.picks).map((p) => <div key={p.id} className="mw-oc"><Av cls="avM" t={p.a} seed={p.seed} /><b>{p.name}</b><span>{p.sub}</span>{tag(p)}{p.note ? <p className="mw-p s">{p.note}</p> : null}</div>)}</div></> : null}
    </div>
  ) : null;
  const knownM = vm.known.length ? <div className="card mw-list"><Ch title={t(DX.kKnown)} />{vm.known.map((p) => <div key={p.id} className="mw-row"><Av cls="avM m" t={p.a} seed={p.seed} /><div className="m"><b>{p.name}</b><div className="s"><span>{p.sub}</span></div></div><span className="r" /></div>)}</div> : null;
  const endedM = vm.ended ? <div className="card mw-list"><Ch title={t(DX.joined)} /><div className="mw-line">{vm.ended.attended ? <Tag k="offer" l={t(DX.attended)} /> : <Tag k="plain" l={t(DX.notCheckedIn)} />}<span>{dateNo(vm, t)}</span></div></div> : null;
  const metM = vm.ended?.met.length ? <div className="card mw-list"><Ch title={t(DX.metCard)} right={<See label={t(DX.seeAttendees)} href={`/app/events/${id}/people`} />} />{vm.ended.met.map((p) => <div key={p.id} className="mw-row"><Av cls="avM m" t={p.a} seed={p.seed} /><div className="m"><b>{p.name}</b><div className="s"><span>{p.sub}</span></div></div><span className="r"><span className="mw-st acc">{t(DX.inNetwork)}</span></span></div>)}</div> : null;

  const liM = (r: HostRow) => <div key={r.key} className="mw-li nr"><span className="mw-ic acc"><I n={r.icon} /></span><div className="m"><b>{r.b}</b><span>{r.sub}</span></div><Link className="btn3 xs" href={r.href}>{r.btn}</Link></div>;
  const hostMeM = hr ? <div className="card mw-list"><Ch title={t(DX.hostMe)} />{hr.me.map(liM)}</div> : null;
  const hostMineM = hr?.mine.length ? <div className="card mw-list"><Ch title={t(DX.mine)} />{hr.mine.map(liM)}</div> : null;

  let bodyM: ReactNode;
  if (vm.hosting) bodyM = vm.state === "ended" ? <>{coverM}{hostMeM}{hostMineM}{introM}{agendaM}</> : vm.state === "open" ? <>{coverM}{hostMeM}{introM}{agendaM}</> : <>{coverM}{hostMeM}{mineM}{pplM}{knownM}{introM}{agendaM}</>;
  else if (vm.state === "open") bodyM = <>{coverM}{joinM}{relM}{introM}{agendaM}{vm.people?.kind === "sample" ? peopleM : null}{hostM}{vm.people?.kind !== "sample" ? peopleM : null}</>;
  else if (vm.state === "ended") bodyM = <>{coverM}{endedM}{metM}{introM}{agendaM}{hostM}</>;
  else if (vm.state === "today") bodyM = <>{coverM}{mineM}{pplM}{knownM}{introM}{hostM}</>;
  else bodyM = <>{coverM}{mineM}{pplM}{knownM}{introM}{hostM}{peopleM}</>;

  const actM: ReactNode[] = [];
  if (vm.hosting) actM.push(<Link key="ops" className="btnP" href={ops}>{t(DX.hostOps)}</Link>);
  else if (vm.state === "open" && vm.join) actM.push(vm.join.action === "full" ? <span key="f" className="btnP" style={off(true)}>{t(DX.full)}</span> : <Link key="r" className="btnP" href={actions.register}>{t(vm.join.action === "waitlist" ? DX.waitlist : DX.join)}</Link>);
  if (!vm.hosting && vm.mine?.report) actM.push(<span key="rep" className="btnS">{t(DX.report)}</span>);
  if (vm.hosting) { /* 主催：底部只放「運営ページを開く」（#59 / #60） */ }
  else if (vm.mine?.venueMode) actM.push(<Link key="v" className="btnP" href={`/app/events/${id}/live?view=live`}>{t(DX.venueMode)}</Link>);
  else if (vm.mine?.goPrep) actM.push(<Link key="p" className="btnP" href={`/app/events/${id}/prep`}>{t(DX.goPrep)}</Link>);
  if (vm.ended?.record) actM.push(<Link key="rc" className={vm.ended.recap ? "btnS" : "btnP"} href={`/app/events/${id}/live?view=record`}>{t(DX.venueRecord)}</Link>);
  if (vm.ended?.recap) actM.push(<Link key="rp" className="btnP" href={`/app/events/${id}/after`}>{t(DX.recap)}</Link>);
  const sheetOpen = mobile && overlay !== null;
  const mobileTop = <NavM href="/app/events" label={t(DX.back)} right={<><span className="ib3 " aria-label={t(DX.share)} {...go(actions.share)}><I n="share" /></span>{vm.menu ? <span className={`ib3 ${overlay === "menu" && mobile ? "on" : ""}`} aria-label={t(DX.more)} {...go(() => setOverlay("menu"))}><I n="more" /></span> : null}</>} />;
  const sheetM = !mobile || overlay === null ? null : (
    <>
      <div className="mw-ovl" onClick={() => { if (!actions.cancelBusy) setOverlay(null); }} />
      {overlay === "menu" ? (
        <div className="mw-sheet" role="menu" aria-label={t(DX.more)}><span className="gr" />
          <div className="mw-ml">{menuItems.map((m) => <Link key={m.icon} role="menuitem" className="mw-mi" href={m.href}><I n={m.icon} /><span>{t(m.label)}</span></Link>)}</div>
          <div className="mw-ml"><div className="mw-mi" role="menuitem" {...go(openCancel)}><I n="x" /><span>{t(DX.mCancel)}</span></div></div>
        </div>
      ) : (
        <div className="mw-sheet" role="dialog" aria-modal="true" aria-label={t(DX.cTitle)}><span className="gr" />
          <div className="sh"><div className="t"><b>{t(DX.cTitle)}</b><span>{t(DX.cSub)}</span></div><span className="sp" /><span className="ib3 xs" aria-label={t(DX.cKeepGoing)} {...go(() => setOverlay(null), actions.cancelBusy)}><I n="x" /></span></div>
          <div className="mw-obj"><span className="mw-th" style={nsCoverStyle(vm.cover, vm.eventId, { withIcon: false })} /><div className="m"><b>{vm.title}</b><span>{vm.cancel.sub}</span></div></div>
          <div className="mw-ul">{vm.cancel.fee ? <div><I n="wallet" /><span>{t(DX.cFee, { fee: vm.cancel.fee.toLocaleString("en-US") })}</span></div> : null}<div><I n="check" /><span>{t(DX.cKeep, { n: vm.cancel.wanted })}</span></div></div>
          <div className="mw-btns w"><span className="btnS" {...go(() => setOverlay(null), actions.cancelBusy)}>{t(DX.cKeepGoing)}</span><span className="btnP" style={off(actions.cancelBusy)} {...go(doCancel, actions.cancelBusy)}>{t(DX.cDo)}</span></div>
        </div>
      )}
    </>
  );
  const mobileView = <>{mobileTop}{bodyM}</>;
  const overlayM = <>{actM.length && !sheetOpen ? <div className="mw-actbar"><div className="bts">{actM}</div></div> : null}{sheetM}{toast && mobile ? <NsToast msg={toast} mobile /> : null}</>;
  return <NsShell active="calendar" rootClass={EV_ROOT} mainStyle={rcol(360)} main={desktop} mobile={mobileView} mobileBare mobileOverlay={overlayM} />;
}

/** 「6/21（土）· 受付番号 17」（全角括号后不加空格，同设计稿）。 */
const dateNo = (vm: NsEvDetailVM, t: T) => { const e = vm.ended!; return e.checkInNo ? `${e.date}${e.date.endsWith("）") ? "" : " "}· ${t(DX.checkInNo, { n: e.checkInNo })}` : e.date; };
const MIX_C = ["var(--acc)", "color-mix(in oklab,var(--acc) 62%,var(--card))", "var(--acc-2)", "var(--ink-4)"];

/** 手机 参加者 名单（全宽搜索 + 5 行高滚动区）：本机按名字 / 会社 / 一言过滤已读到的名单。 */
function PeopleListM({ rows, total, t, lockNote, href, row }: { rows: NsEvPerson[]; total: number; t: T; lockNote: boolean; href: string; row: (p: NsEvPerson, r: ReactNode) => ReactNode }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [focus, setFocus] = useState(false);
  const shown = q.trim() ? rows.filter((p) => `${p.name} ${p.sub} ${p.note ?? ""}`.toLowerCase().includes(q.trim().toLowerCase())) : rows;
  const typing = focus || Boolean(q);
  // 设计稿 .inp.mw-isrch 是「图标 + 一行灰字」；输入框盖在上面，聚焦或有字时才显示（其余时候显示设计稿的那行字）。
  return (
    <div className="card mw-list"><Ch title={t(DX.people)} right={<span>{t(DX.peopleN, { n: total })}</span>} />
      <div className="inp mw-isrch" style={{ position: "relative" }}><I n="search" /><span style={typing ? { visibility: "hidden" } : undefined}>{t(DX.search)}</span>
        <input value={q} aria-label={t(DX.search)} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} onChange={(e) => setQ(e.target.value)} style={{ position: "absolute", inset: 0, padding: "0 12px 0 40px", border: 0, outline: 0, background: "transparent", font: "inherit", color: "inherit", opacity: typing ? 1 : 0 }} />
      </div>
      <div className="mw-scroll5" onClick={() => router.push(href)} role="link" tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter") router.push(href); }} style={{ cursor: "pointer" }}>{shown.map((p) => row(p, <I n="right" />))}</div>
      {lockNote ? <div className="mw-note"><I n="lock" /><span>{t(DX.lockNote)}</span></div> : null}
    </div>
  );
}

function LoadingD() {
  return (
    <>
      <div className="card ev3-hero"><span className="bone ev4-bcv" /><div className="ev3-hm"><div className="ev4-bones"><span className="bone h22 w60" /><span className="bone w30" /><span className="bone w60" /><span className="bone w40" /></div><div className="ev4-bk"><span className="bone" /><span className="bone" /><span className="bone" /><span className="bone" /></div></div></div>
      <div className="grid"><div className="col">
        <div className="card"><div className="ev2-bones"><span className="bone t" /><span className="bone" /><span className="bone w80" /><span className="bone w60" /></div></div>
        <div className="card"><div className="ev2-bones"><span className="bone t" /><span className="bone w80" /><span className="bone w80" /><span className="bone w60" /><span className="bone w40" /></div></div>
      </div><div className="col">
        <div className="card"><div className="ev2-bones"><span className="bone t" /><span className="bone" /><span className="bone w60" /></div></div>
        <div className="card"><div className="ev2-bones"><span className="bone t" /><span className="bone w80" /><span className="bone w80" /></div></div>
      </div></div>
    </>
  );
}
function LoadingM() {
  return (
    <>
      <div className="card mw-cover"><div className="cv" /><div className="bd"><div className="mw-bones"><span className="bone t" /><span className="bone w40" /><span className="bone w80" /><span className="bone w60" /></div><div className="mw-bones mw-nums" style={{ "--n": 2 } as CSSProperties}><span className="bone b" /><span className="bone b" /><span className="bone b" /><span className="bone b" /></div></div></div>
      <div className="card"><div className="mw-bones"><span className="bone t" /><span className="bone" /><span className="bone w80" /><span className="bone w60" /></div></div>
      <div className="card"><div className="mw-bones"><span className="bone t" /><span className="bone w80" /><span className="bone w80" /><span className="bone w40" /></div></div>
    </>
  );
}

interface HostRow { key: string; icon: string; b: string; sub: string; btn: string; href: string }
/** 「あなたが主催」/「あなたの参加」两卡的行（电脑 HROW4 / 手机 li 同一份数据）。 */
function hostRows(vm: NsEvDetailVM, t: T, id: string): { me: HostRow[]; mine: HostRow[] } | null {
  const h = vm.hosting;
  if (!h) return null;
  const ended = vm.state === "ended";
  const tab = (x: string) => `/app/events/${id}/operations?tab=${x}`;
  const me: HostRow[] = [];
  if (ended) {
    const sub = [h.report?.rate != null ? t(DX.hostRate, { n: h.report.rate }) : null, h.report?.exchanges != null ? t(DX.hostExch, { n: h.report.exchanges }) : null].filter(Boolean).join(" · ") || "—";
    me.push({ key: "report", icon: "chart", b: t(DX.hostReport), sub, btn: t(DX.hostOpen), href: tab("report") });
  } else if (h.todo?.kind === "checkin") {
    me.push({ key: "checkin", icon: "check", b: t(DX.hostCheckin), sub: [t(DX.hostPplGoing, { n: h.applied }), h.checkedIn != null ? t(DX.hostPplChecked, { n: h.checkedIn }) : null].filter(Boolean).join(" · "), btn: t(DX.hostOpen), href: `/app/events/${id}/operations/check-in` });
  } else if (h.todo) {
    const profile = h.todo.kind === "profile_incomplete";
    me.push({ key: "todo", icon: "flag", b: t(profile ? DX.hostTodoProfile : DX.hostTodoReview, { n: h.todo.n }), sub: t(profile ? DX.hostTodoProfileSub : DX.hostTodoReviewSub), btn: t(DX.hostCheck), href: profile ? `/app/events/${id}/operations?notice=profile_incomplete` : tab("people") });
  }
  const ppl = ended
    ? [t(DX.hostPplEnded, { n: h.applied }), h.checkedIn ? t(DX.hostPplChecked, { n: h.checkedIn }) : null]
    : [t(DX.hostPplGoing, { n: h.applied }), h.cap ? t(DX.hostPplCap, { n: h.cap }) : null];
  me.push({ key: "people", icon: "users", b: t(DX.hostPeople), sub: ppl.filter(Boolean).join(" · "), btn: t(DX.hostOpen), href: tab("people") });
  const mine: HostRow[] = [];
  if (ended && h.mine) {
    const r = h.mine.recap;
    const sub = r.k === "recs" ? t(DX.mineRecapRecs, { n: r.n }) : r.k === "same" ? t(DX.mineRecapSame, { n: r.n }) : r.k === "pick" ? t(DX.mineRecapPick) : t(DX.mineRecapPlain);
    mine.push({ key: "recap", icon: "users", b: t(DX.mineRecap), sub, btn: t(DX.hostOpen), href: `/app/events/${id}/after` });
    if (h.mine.record) mine.push({ key: "record", icon: "pin", b: t(DX.venueRecord), sub: h.mine.record, btn: t(DX.hostOpen), href: `/app/events/${id}/live?view=record` });
  }
  return { me, mine };
}
