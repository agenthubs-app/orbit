"use client";

// 主催 一级页 · 新风格（NSW4-H · H1）。DOM 与类名逐段照抄设计稿：
//   电脑 host-new-style.html #0 はじめて（空）/ #1 少量 / #2 大量（表内滚动 + 翻页）/ #3 読み込み中 / #4 読み込みエラー；
//   手机 auth-host-mobile.html 稿内 39–43（主催归イベント页签：顶部 ‹ イベント，胶囊「イベント」高亮；一直滑到底读下一批）。
// 数据：center-live.ts（GET /api/host/center，同旧 HostCenter）或示例数据（shared/mock/ns-design/host-center.ts）。
// 缺（真实数据不画）：列表封面（接口没有封面字段 → 灰底图标）、「新しく来た人 N名 · 自動で席に入りました」（没有这种待办）。
import "../../kit/ns-ext-host.css";
import "../../kit/ns-mobile-ext-mwh.css";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type CSSProperties, type MouseEvent as RMouseEvent, type ReactNode } from "react";

import type { HostCenterFilter } from "../../../../../../shared/contract/host-events";
import { CREATE_HREF, JOIN_HREF } from "../../../orbit-2026/host/host-model";
import { NsShell } from "../../NsShell";
import { I, useNsText, type NsTextFn } from "../../ns-ui";
import { go, NsSheet, useMobile } from "../../overlays/ns-overlay";
import { NsInputOverlay } from "../../tasks/task-frame";
import { CX } from "./center-copy";
import { useHcLive } from "./center-live";
import type { HcRow, HcTodo, HcVM } from "./center-vm";

type T = NsTextFn;
/** NsShell 的 rootClass：电脑 ns-ext-host（ns-x-host）+ 手机 ns-mobile-ext-mwh（ns-x-mwh）。 */
export const HOST_ROOT = "ns-x-host ns-x-mwh";
const RCOL = { "--rcol": "340px" } as CSSProperties;
const FILTERS: readonly HostCenterFilter[] = ["all", "upcoming", "live", "ended", "inactive"];
const FILTER_L = { all: CX.fAll, upcoming: CX.fUpcoming, live: CX.fLive, ended: CX.fEnded, inactive: CX.fInactive } as const;
export const PROFILES_HREF = "/app/events/center/profiles";
const TEMPLATE_HREF = `${CREATE_HREF}?from=template`;
const NOTICE_HREF = `${CREATE_HREF}?from=notice`;

/** 页内跳转（设计稿的按钮是 span / div，保持同一标签）。 */
function useOpen(): (href: string) => void {
  const router = useRouter();
  return (href: string) => router.push(href);
}
/** 行内按钮：不触发整行的点击。 */
const goStop = (fn: () => void) => ({ ...go(fn), onClick: (e: RMouseEvent) => { e.stopPropagation(); fn(); } });

export function parseHcFilter(value: string | null | undefined): HostCenterFilter {
  return FILTERS.includes(value as HostCenterFilter) ? (value as HostCenterFilter) : "all";
}

/** 示例数据（门禁）传 fixture；否则读接口。 */
export function NsHostCenterScreen({ fixture }: { fixture?: HcVM }) {
  const params = useSearchParams();
  const router = useRouter();
  const [filter, setFilter] = useState<HostCenterFilter>(() => parseHcFilter(params?.get("filter")));
  const [q, setQ] = useState(() => params?.get("q") ?? "");
  const [page, setPage] = useState(1);
  const [newestFirst, setNewestFirst] = useState(false);
  const live = useHcLive(filter, q, page, newestFirst, !fixture);
  const changeFilter = (next: HostCenterFilter) => {
    setFilter(next); setPage(1);
    if (fixture) return;
    const search = new URLSearchParams(params?.toString() ?? "");
    if (next === "all") search.delete("filter"); else search.set("filter", next);
    router.replace(`?${search.toString()}`, { scroll: false });
  };
  const loading: HcVM = { state: "loading", upcoming: null, appliedMonth: null, ctx: null, nextM: null, counts: null, rows: [], pager: null, more: false, todo: [], outreach: null, org: null, ended: null, sampleCovers: [] };
  const vm: HcVM = fixture ?? (live.failed ? { ...loading, state: "error", org: null } : live.vm ?? loading);
  return <CenterView vm={vm} filter={filter} q={q} newestFirst={newestFirst} acts={{
    filter: changeFilter, query: (v) => { setQ(v); setPage(1); }, sort: () => setNewestFirst((v) => !v), page: setPage,
    retry: live.retry, more: live.loadMore, open: (href) => router.push(href),
  }} />;
}

interface Acts { filter: (f: HostCenterFilter) => void; query: (q: string) => void; sort: () => void; page: (p: number) => void; retry: () => void; more: () => void; open: (href: string) => void }

function Tabs({ vm, filter, t, acts }: { vm: HcVM; filter: HostCenterFilter; t: T; acts: Acts }) {
  return (
    <span className="seg3" role="tablist">
      {FILTERS.map((key) => (
        <span key={key} className={filter === key ? "on" : ""} role="tab" aria-selected={filter === key} tabIndex={0} onClick={() => acts.filter(key)} onKeyDown={(e) => { if (e.key === "Enter") acts.filter(key); }}>
          {t(FILTER_L[key])} <i>{vm.counts ? vm.counts[key] : "–"}</i>
        </span>
      ))}
    </span>
  );
}

function Thumb({ cover, off, cls = "hs2-thumb" }: { cover: string | null; off: boolean; cls?: string }) {
  if (!cover) return <span className={`${cls} none`}><I n="image" /></span>;
  return <span className={`${cls}${off ? " off" : ""}`} style={{ backgroundImage: `url('${cover}')` }} />;
}

function RowD({ r, t, open }: { r: HcRow; t: T; open: (href: string) => void }) {
  return (
    <div className="crow" role="link" tabIndex={0} onClick={() => open(r.href)} onKeyDown={(e) => { if (e.key === "Enter") open(r.href); }}>
      <div className="nm"><Thumb cover={r.cover} off={r.off} /><div style={{ minWidth: 0 }}><b>{r.title}</b><span>{t(r.when)}</span></div></div>
      <div><span className={`ptag ${r.tag.k}`}>{t(r.tag.l)}</span></div>
      <div className="hs2-c2"><b className="num">{r.applied}</b><span>{t(r.appliedSub)}</span></div>
      <div className={`hs2-t2${r.nextMut ? " mut" : ""}`}>{t(r.next)}</div>
      <span className="act">{r.checkIn ? <span className="btn3 xs p" {...goStop(() => open(r.checkInHref))}>{t(CX.openCheckIn)}</span> : null}</span>
    </div>
  );
}

function TodoD({ x, t }: { x: HcTodo; t: T }) {
  const open = useOpen();
  return <div className="hs2-todo"><span className={`ic${x.tone ? ` ${x.tone}` : ""}`}><I n={x.icon} /></span><div className="m"><b>{t(x.title)}</b><span>{t(x.sub)}</span></div><span className="btn3 xs" {...go(() => open(x.href))}>{t(x.btn)}</span></div>;
}

function NewCardD({ vm, t }: { vm: HcVM; t: T }) {
  const open = useOpen();
  return (
    <div className="card"><div className="ch"><b>{t(CX.newTitle)}</b></div><div className="adds">
      <div className="ad" {...go(() => open(CREATE_HREF))}><span className="ai"><I n="plus" /></span><div className="m"><b>{t(CX.create)}</b><span>{t(CX.createSub)}</span></div></div>
      <div className="ad" {...go(() => open(PROFILES_HREF))}><span className="ai"><I n="building" /></span><div className="m"><b>{t(CX.orgPage)}</b><span>{vm.org ? t(CX.orgSub, { name: vm.org.name, n: vm.org.events }) : t(CX.orgNone)}</span></div></div>
    </div></div>
  );
}

function Pager({ p, t, acts }: { p: NonNullable<HcVM["pager"]>; t: T; acts: Acts }) {
  const pages = Array.from({ length: p.pageCount }, (_, i) => i + 1);
  return (
    <div className="pager">
      <span className="pcnt"><b className="num">{`${p.from}–${p.to}`}</b>{t(CX.pagerOf, { n: p.total })}</span>
      <span className="ppg">{t(CX.pagerShow)}<span className="sel">{t(CX.pagerSize, { n: p.size })}<I n="down" /></span></span>
      <span className="sp" />
      <span className="pg">
        <span className="nav" {...go(() => acts.page(p.page - 1), p.page <= 1)}><I n="left" /></span>
        {pages.map((n) => <span key={n} className={n === p.page ? "on" : ""} {...go(() => acts.page(n))}>{n}</span>)}
        <span className="nav" {...go(() => acts.page(p.page + 1), p.page >= p.pageCount)}><I n="right" /></span>
      </span>
    </div>
  );
}

const BONE_ROW = (k: number) => (
  <div key={k} className="crow"><div className="nm"><span className="bone hs2-bth" /><span className="hs2-g"><span className="bone w60" /><span className="bone w30" /></span></div><div><span className="bone w60" /></div><div className="hs2-g"><span className="bone w60" /><span className="bone w30" /></div><div><span className="bone w60" /></div><span className="act" /></div>
);

function Hd({ vm, t }: { vm: HcVM; t: T }) {
  const loading = vm.state === "loading";
  return (
    <div className="phd">
      <div className="r1"><h2>{t(CX.title)}</h2></div>
      <div className="r2">
        <div className="hm">
          <b className="num">{loading ? <span className="bone hs2-bnum" /> : vm.upcoming ?? "—"}</b><span className="u">{t(CX.upcomingUnit)}</span>
          {vm.state === "list" && vm.appliedMonth ? <span className="pill up"><em className="ar">↑</em>{t(CX.appliedPill, { n: vm.appliedMonth })}</span> : null}
        </div>
        {loading ? <div className="ctx"><span className="bone hs2-bctx" /></div>
          : vm.state === "empty" ? <div className="ctx"><span>{t(CX.ctxEmpty)}</span></div>
          : vm.state === "list" && vm.ctx ? <div className="ctx"><span className="lb">{t(vm.ctx.lb)}</span><span><b className="num" style={{ color: "var(--ink)" }}>{t(vm.ctx.strong)}</b> {t(vm.ctx.rest)}</span></div> : null}
      </div>
    </div>
  );
}

function CenterView({ vm, filter, q, newestFirst, acts }: { vm: HcVM; filter: HostCenterFilter; q: string; newestFirst: boolean; acts: Acts }) {
  const t = useNsText();
  const open = useOpen();
  const mobile = useMobile();
  const [sheet, setSheet] = useState(false);
  const tool = (
    <div className="tb">
      <NsInputOverlay cls="lsrch" lead={<I n="search" />} value={q} onChange={acts.query} placeholder={t(CX.search)} onEscape={() => acts.query("")}><kbd>/</kbd></NsInputOverlay>
      <span className="srcs"><span {...go(acts.sort)}>{t(newestFirst ? CX.sortNewest : CX.sortDate)}<I n="down" /></span></span>
    </div>
  );

  let left: ReactNode; let right: ReactNode;
  if (vm.state === "empty") {
    left = <><EmptyHero t={t} /><SampleD vm={vm} t={t} /></>;
    right = <>
      <div className="card"><div className="ch"><b>{t(CX.otherStarts)}</b></div><div className="adds">
        <div className="ad" {...go(() => open(TEMPLATE_HREF))}><span className="ai"><I n="layers" /></span><div className="m"><b>{t(CX.fromTemplate)}</b><span>{t(CX.fromTemplateSub)}</span></div></div>
        <div className="ad" {...go(() => open(NOTICE_HREF))}><span className="ai"><I n="link" /></span><div className="m"><b>{t(CX.fromNotice)}</b><span>{t(CX.fromNoticeSub)}</span></div></div>
        <div className="ad" {...go(() => open(JOIN_HREF))}><span className="ai"><I n="users" /></span><div className="m"><b>{t(CX.joinCohost)}</b><span>{t(CX.joinCohostSub)}</span></div></div>
      </div></div>
      <div className="card"><div className="ch"><b>{t(CX.pastImport)}</b></div><p className="hs2-t2 mut" style={{ WebkitLineClamp: 4 }}>{t(CX.pastImportBody)}</p></div>
    </>;
  } else if (vm.state === "loading") {
    left = <div className="card listcard hs2-evl"><Thead t={t} /><div className="lbody">{[0, 1, 2, 3, 4, 5].map(BONE_ROW)}</div></div>;
    right = <div className="card"><div className="ch"><b>{t(CX.todoTitle)}</b></div>{[0, 1, 2].map((k) => <div key={k} className="hs2-skl in"><span className="bone c" /><span className="g"><span className="bone w60" /><span className="bone w30" /></span></div>)}</div>;
  } else if (vm.state === "error") {
    left = <div className="card hs2-empty"><div className="none2"><I n="refresh" /><b>{t(CX.loadFailed)}</b><span>{t(CX.loadFailedSub)}</span><span className="btn3" {...go(acts.retry)}>{t(CX.reload)}</span></div></div>;
    right = <NewCardD vm={vm} t={t} />;
  } else {
    left = <>
      <div className="card listcard hs2-evl hs2-on"><Thead t={t} />
        <div className={`lbody${vm.rows.length > 8 ? " scroll" : ""}`}>
          {vm.rows.map((r) => <RowD key={r.id} r={r} t={t} open={acts.open} />)}
          {!vm.rows.length ? <div className="hs2-t2 mut" style={{ padding: "14px 0" }}>{t(CX.noResults)}</div> : null}
        </div>
        {vm.pager ? <Pager p={vm.pager} t={t} acts={acts} /> : null}
      </div>
      {vm.outreach ? <div className="card"><div className="ch"><b>{t(CX.outreach)}</b><span className="sp" /><span>{vm.outreach.eventTitle}</span></div>
        <div className="hs2-todo"><span className="ic"><I n="users" /></span><div className="m"><b>{t(CX.importTitle)}</b><span>{t(CX.importSub)}</span></div><span className="btn3 xs" {...go(() => acts.open(vm.outreach!.href))}>{t(CX.importBtn)}</span></div></div> : null}
    </>;
    right = <>
      {vm.todo.length ? <div className="card"><div className="ch"><b>{t(CX.todoTitle)}</b><span className="sp" /><span>{t(CX.countItems, { n: vm.todo.length })}</span></div>{vm.todo.map((x) => <TodoD key={x.key} x={x} t={t} />)}</div> : null}
      <NewCardD vm={vm} t={t} />
      {vm.ended ? <div className="card"><div className="ch"><b>{t(CX.endedTitle)}</b><span className="sp" /><span>{t(vm.ended.note)}</span></div>
        <div className="hs2-mini"><div><span>{t(CX.rateCheckIn)}</span><b>{vm.ended.checkIn ?? "—"}{vm.ended.checkIn != null ? <small>%</small> : null}</b></div><div><span>{t(CX.rateFollow)}</span><b>{vm.ended.follow ?? "—"}{vm.ended.follow != null ? <small>%</small> : null}</b></div></div></div> : null}
    </>;
  }

  const desktop = (
    <>
      <Hd vm={vm} t={t} />
      <div className="ptabs"><Tabs vm={vm} filter={filter} t={t} acts={acts} /><span className="sp" />{vm.state === "empty" ? null : tool}</div>
      <div className="grid"><div className="col">{left}</div><div className="col">{right}</div></div>
    </>
  );

  const layers = mobile && sheet ? {
    mobileOverlay: (
      <NsSheet title={t(CX.filter)} onClose={() => setSheet(false)}>
        <div>{FILTERS.map((key) => (
          <div key={key} className={`mw-pick${filter === key ? " on" : ""}`} {...go(() => { acts.filter(key); setSheet(false); })}>
            <span className={`opt rd${filter === key ? " on" : ""}`}><i /></span><div className="m"><b>{t(FILTER_L[key])}</b></div><span>{vm.counts ? vm.counts[key] : ""}</span>
          </div>
        ))}</div>
      </NsSheet>
    ),
  } : undefined;

  return <NsShell active="host" rootClass={HOST_ROOT} mainStyle={RCOL} main={desktop} mobile={<CenterMobile vm={vm} q={q} t={t} acts={acts} openFilter={() => setSheet(true)} filtered={filter !== "all"} />} mobileTop={false} layers={layers} />;
}

function Thead({ t }: { t: T }) {
  return <div className="thead"><span>{t(CX.colEvent)}</span><span>{t(CX.colState)}</span><span>{t(CX.colApplied)}</span><span>{t(CX.colNext)}</span><span /></div>;
}

function EmptyHero({ t }: { t: T }) {
  const open = useOpen();
  return (
    <div className="card hs2-hero"><span className="kick">{t(CX.forHosts)}</span><b className="t">{t(CX.emptyTitle)}</b><p>{t(CX.emptySub)}</p>
      <div className="hs2-steps">{([[CX.step1, CX.step1Sub], [CX.step2, CX.step2Sub], [CX.step3, CX.step3Sub]] as const).map(([a, b], i) => <div key={i}><i>{i + 1}</i><div><b>{t(a)}</b><span>{t(b)}</span></div></div>)}</div>
      <div className="hs2-foot"><span className="sp" /><span className="btnS" {...go(() => open(TEMPLATE_HREF))}>{t(CX.seeTemplates)}</span><span className="btnP" {...go(() => open(CREATE_HREF))}><I n="plus" />{t(CX.create)}</span></div>
    </div>
  );
}

/** はじめて 的样例三行（产品自带的说明，不是数据；アイコン行の封面 = vm.sampleCovers）。 */
const SAMPLE = [
  { title: "CFO Night Tokyo vol.18", when: { ja: "10月7日（水）19:00 · 渋谷ストリーム", zh: "10/7（周三）19:00 · 涩谷 Stream", en: "10/7 (Wed) 19:00 · Shibuya Stream" }, whenM: null, tag: ["goal", CX.sPublished], applied: "42 / 60", sub: { t: CX.seatsLeft, p: { n: 18 } }, next: CX.nMatchingPlain, mut: false, off: false },
  { title: CX.sampleManufacturing, when: { ja: "10月21日（水）8:00 · ミナトリンク 品川オフィス", zh: "10/21（周三）8:00 · ミナトリンク 品川办公室", en: "10/21 (Wed) 8:00 · ミナトリンク Shinagawa office" }, whenM: { ja: "10月21日（水）8:00 · 品川", zh: "10/21（周三）8:00 · 品川", en: "10/21 (Wed) 8:00 · Shinagawa" }, tag: ["plain", CX.sDraft], applied: "—", sub: { t: CX.cap, p: { n: 30 } }, next: CX.nPublishForm, mut: true, off: false },
  { title: "CFO Night Tokyo vol.17", when: { ja: "9月9日（水）19:00 · 渋谷ストリーム", zh: "9/9（周三）19:00 · 涩谷 Stream", en: "9/9 (Wed) 19:00 · Shibuya Stream" }, whenM: null, tag: ["plain", CX.sEnded], applied: "58 / 60", sub: { t: CX.checkedIn, p: { n: 51 } }, next: { t: CX.nFollowup, p: { r: "48%" } }, mut: true, off: true },
] as const;

function SampleD({ vm, t }: { vm: HcVM; t: T }) {
  return (
    <div className="card listcard hs2-smp" aria-hidden="true"><div className="ch"><b>{t(CX.sampleTitle)}</b><span className="ptag plain">{t(CX.sample)}</span></div>
      <div className="thead"><span>{t(CX.colEvent)}</span><span>{t(CX.colState)}</span><span>{t(CX.colApplied)}</span><span>{t(CX.colNext)}</span></div>
      <div className="lbody">{SAMPLE.map((s, i) => (
        <div key={i} className="crow"><div className="nm"><Thumb cover={vm.sampleCovers[i] ?? null} off={s.off} /><div style={{ minWidth: 0 }}><b>{t(s.title)}</b><span>{t(s.when)}</span></div></div>
          <div><span className={`ptag ${s.tag[0]}`}>{t(s.tag[1])}</span></div><div className="hs2-c2"><b className="num">{s.applied}</b><span>{t(s.sub)}</span></div><div className={`hs2-t2 ${s.mut ? "mut" : ""}`}>{t(s.next)}</div></div>
      ))}</div>
    </div>
  );
}

// ——— 手机 ———

function MRow({ r, t, open }: { r: HcRow; t: T; open: (href: string) => void }) {
  return (
    <div className="mw-row" role="link" tabIndex={0} onClick={() => open(r.href)} onKeyDown={(e) => { if (e.key === "Enter") open(r.href); }}>
      <Thumb cls="mw-th" cover={r.coverM ?? r.cover} off={r.off} />
      <div className="m"><b>{r.title}</b><div className="s"><span className={`ptag ${r.tag.k}`}>{t(r.tag.l)}</span><span>{t(r.whenM ?? r.when)}</span></div>
        <div className="s"><span>{t(r.next)}</span></div>
        {r.checkIn ? <div className="s"><span className="btn3 xs p" {...goStop(() => open(r.checkInHref))}>{t(CX.openCheckIn)}</span></div> : null}</div>
      <span className="r"><b className="num">{r.applied}</b><span>{t(r.appliedSub)}</span></span>
    </div>
  );
}

function TilesNew({ vm, t }: { vm: HcVM; t: T }) {
  const open = useOpen();
  return <><div className="mw-sec"><b>{t(CX.newTitle)}</b><span className="sp" /></div>
    <div className="card"><div className="mw-tiles c2">
      <div {...go(() => open(CREATE_HREF))}><span className="ai"><I n="plus" /></span><b>{t(CX.create)}</b><span>{t(CX.createSub)}</span></div>
      <div {...go(() => open(PROFILES_HREF))}><span className="ai"><I n="building" /></span><b>{t(CX.orgPage)}</b><span>{vm.org ? t(CX.orgSub, { name: vm.org.name, n: vm.org.events }) : t(CX.orgNone)}</span></div>
    </div></div></>;
}

function MoreSentinel({ onMore }: { onMore: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) onMore(); }, { rootMargin: "200px" });
    io.observe(el);
    return () => io.disconnect();
  }, [onMore]);
  return <div className="mw-sk" ref={ref}><span className="bone c" /><div><span className="bone" /><span className="bone" /></div></div>;
}

function CenterMobile({ vm, q, t, acts, openFilter, filtered }: { vm: HcVM; q: string; t: T; acts: Acts; openFilter: () => void; filtered: boolean }) {
  const open = acts.open;
  const nav = <div className="mw-nav"><span className="bk" {...go(() => acts.open("/app/events"))}><I n="left" />{t(CX.back)}</span><span className="sp" /></div>;
  const top = <div className="mw-top"><h2>{t(CX.title)}</h2></div>;
  const tool = <div className="mw-tool"><NsInputOverlay cls="lsrch" lead={<I n="search" />} value={q} onChange={acts.query} placeholder={t(CX.search)} onEscape={() => acts.query("")} /><span className={`ib3${filtered ? " on" : ""}`} role="button" tabIndex={0} aria-label={t(CX.filter)} onClick={openFilter}><I n="sliders" /></span></div>;
  if (vm.state === "loading") {
    const sk = (k: number) => <div key={k} className="mw-sk"><span className="bone c" /><div><span className="bone" style={{ width: "72%" }} /><span className="bone" style={{ width: "46%" }} /></div></div>;
    return <>{nav}{top}
      <div className="card"><div className="mw-bones"><span className="bone" style={{ width: "30%" }} /><span className="bone b" style={{ width: "40%" }} /><div className="mw-sk"><span className="bone c" /><div><span className="bone" style={{ width: "70%" }} /><span className="bone" style={{ width: "40%" }} /></div></div></div></div>
      {tool}<div className="card">{[0, 1, 2, 3, 4].map(sk)}</div></>;
  }
  if (vm.state === "error") {
    return <>{nav}{top}
      <div className="card"><div className="mw-done mut"><i><I n="refresh" /></i><b>{t(CX.loadFailed)}</b><span>{t(CX.loadFailedSub)}</span><div className="mw-btns w"><span className="btnS" {...go(acts.retry)}>{t(CX.reload)}</span></div></div></div>
      <TilesNew vm={vm} t={t} /></>;
  }
  if (vm.state === "empty") {
    return <>{nav}{top}<div className="mw-sub">{t(CX.ctxEmpty)}</div>
      <div className="card mw-stack">
        <div className="mw-band"><span className="mw-k">{t(CX.forHosts)}</span><p><b>{t(CX.emptyTitle)}</b></p><span className="w">{t(CX.emptySub)}</span></div>
        <div className="mw-ul n">{([[CX.step1, CX.step1Sub], [CX.step2, CX.step2Sub], [CX.step3, CX.step3Sub]] as const).map(([a, b], i) => <div key={i}><i>{i + 1}</i><div><b>{t(a)}</b><span>{t(b)}</span></div></div>)}</div>
        <div className="mw-btns"><span className="btnS" {...go(() => open(TEMPLATE_HREF))}>{t(CX.seeTemplates)}</span><span className="btnP" {...go(() => open(CREATE_HREF))}><I n="plus" />{t(CX.create)}</span></div>
      </div>
      <div className="mw-sec"><b>{t(CX.sampleTitle)}</b><span className="ptag plain">{t(CX.sample)}</span><span className="sp" /></div>
      <div className="card mw-list" aria-hidden="true"><div className="mw-smp">{SAMPLE.map((s, i) => (
        <div key={i} className="mw-row"><Thumb cls="mw-th" cover={vm.sampleCoversM?.[i] ?? vm.sampleCovers[i] ?? null} off={s.off} />
          <div className="m"><b>{t(s.title)}</b><div className="s"><span className={`ptag ${s.tag[0]}`}>{t(s.tag[1])}</span><span>{t(s.whenM ?? s.when)}</span></div><div className="s"><span>{t(s.next)}</span></div></div>
          <span className="r"><b className="num">{s.applied}</b><span>{t(s.sub)}</span></span></div>
      ))}</div></div>
      <div className="mw-sec"><b>{t(CX.otherStarts)}</b><span className="sp" /></div>
      <div className="card"><div className="mw-tiles">
        <div {...go(() => open(TEMPLATE_HREF))}><span className="ai"><I n="layers" /></span><b>{t(CX.fromTemplate)}</b><span>{t(CX.fromTemplateSubM)}</span></div>
        <div {...go(() => open(NOTICE_HREF))}><span className="ai"><I n="link" /></span><b>{t(CX.fromNotice)}</b><span>{t(CX.fromNoticeSubM)}</span></div>
        <div {...go(() => open(JOIN_HREF))}><span className="ai"><I n="users" /></span><b>{t(CX.joinCohostM)}</b><span>{t(CX.joinCohostSubM)}</span></div>
      </div></div>
      <div className="mw-sec"><b>{t(CX.pastImport)}</b><span className="sp" /></div>
      <div className="card"><p className="mw-p s">{t(CX.pastImportBody)}</p></div></>;
  }
  return <>{nav}{top}
    <div className="mw-sub">{t(CX.subPre)}<b>{vm.upcoming ?? "—"}</b>{t(CX.subPost, { m: vm.appliedMonth ?? 0 })}</div>
    {vm.nextM ? <div className="card mw-list"><div className="mw-row" role="link" tabIndex={0} onClick={() => acts.open(vm.nextM!.href)}><Thumb cls="mw-th s" cover={vm.nextM.coverM ?? vm.nextM.cover} off={false} /><div className="m"><b>{vm.nextM.title}</b><div className="s"><span>{t(vm.nextM.line)}</span></div></div><span className="r"><I n="right" /></span></div></div> : null}
    {vm.todo.length ? <><div className="mw-sec"><b>{t(CX.todoTitle)}</b><span className="sp" /><span>{t(CX.countItems, { n: vm.todo.length })}</span></div>
      <div className="card">{vm.todo.map((x) => <div key={x.key} className="mw-li do"><span className={`mw-ic${x.tone ? " acc" : ""}`}><I n={x.icon} /></span><div className="m"><b>{t(x.title)}</b><span>{t(x.sub)}</span></div><span className="btn3 xs" {...go(() => open(x.href))}>{t(x.btn)}</span></div>)}</div></> : null}
    {tool}
    <div className="card mw-list">
      {(vm.rowsM ?? vm.rows).map((r) => <MRow key={r.id} r={r} t={t} open={acts.open} />)}
      {!vm.rows.length ? <div className="mw-p s">{t(CX.noResults)}</div> : null}
      {vm.more ? <MoreSentinel onMore={acts.more} /> : null}
    </div>
    {vm.outreach ? <><div className="mw-sec"><b>{t(CX.outreach)}</b><span className="sp" /><span>{vm.outreach.eventTitle}</span></div>
      <div className="card"><div className="mw-li do"><span className="mw-ic"><I n="users" /></span><div className="m"><b>{t(CX.importTitle)}</b><span>{t(CX.importSub)}</span></div><span className="btn3 xs" {...go(() => acts.open(vm.outreach!.href))}>{t(CX.importBtn)}</span></div></div></> : null}
    <TilesNew vm={vm} t={t} />
    {vm.ended ? <><div className="mw-sec"><b>{t(CX.endedTitle)}</b><span className="sp" /><span>{t(vm.ended.note)}</span></div>
      <div className="card"><div className="mwh-rings">
        <div><span className="mw-ring" style={{ "--p": vm.ended.checkIn ?? 0 } as CSSProperties} /><div className="m"><b>{vm.ended.checkIn ?? "—"}{vm.ended.checkIn != null ? <small>%</small> : null}</b><span>{t(CX.rateCheckIn)}</span></div></div>
        <div><span className="mw-ring" style={{ "--p": vm.ended.follow ?? 0 } as CSSProperties} /><div className="m"><b>{vm.ended.follow ?? "—"}{vm.ended.follow != null ? <small>%</small> : null}</b><span>{t(CX.rateFollow)}</span></div></div>
      </div></div></> : null}
  </>;
}
