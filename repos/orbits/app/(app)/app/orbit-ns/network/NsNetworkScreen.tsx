"use client";

// 人脈一级页 · 新风格（NSW1 试点）。DOM 与类名逐段照抄设计稿：
//   电脑 docs/designs/redesign-2026-10/new-style/ja-web-desktop_2026-11-29/network-new-style-proposal.html 的 build()
//   手机 docs/designs/redesign-2026-10/new-style/ja-web-mobile_2026-11-30/network-mobile.html 的 net()
// 改结构前先改设计稿；样式全部来自 orbit-ns/kit（不在这里写样式）。
import "../kit/ns-ext-network.css";
import "../kit/ns-ext-empty0.css";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { NsShell } from "../NsShell";
import { I, useNsText } from "../ns-ui";
import { OX } from "../overlays/overlay-copy";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

import { ADD_SCAN_HREF } from "../../orbit-2026/add/AddContactDoors";
import { NsNetworkActions, useNsNetworkActions, type NsActionsFixture } from "./NsNetworkActions";
import { useNetworkT } from "../../orbit-2026/network/ContactDrawer";
import { STAGE_OPTIONS, MET_OPTIONS, industryOptionLabel } from "../../orbit-2026/network/network-model";
import { useOrbitLanguage } from "../../orbit-language-context";
import type { NsMsg } from "../ns-ui";
import { NsFilterPopover, NsFilterSheet, NsSourceMenu, useChipLabel } from "./NsNetworkFilters";
import { NS_EMPTY_FILTERS, nsFilterCount, useNsNetworkLive, type NsNetworkFilters, type NsNetworkTab } from "./network-live";
import type { ContactCardSummaryDTO } from "../../../../../shared/contract/contact-card-page";
import type { NsNetworkPerson, NsNetworkVM } from "./network-vm";
import { Av } from "../ns-avatar";

type Tab = NsNetworkTab;
const dots = (n: number) => <>{"●".repeat(n)}<em>{"●".repeat(3 - n)}</em></>;

/** kit NS.meta(NS.icon(name), label, sub, tone)：列表行右侧「最終接点」格。 */
function MetaCell({ icon, label, sub, warn }: { icon: string; label: string; sub: string; warn: boolean }) {
  const tone = warn ? "warn" : "";
  return <div className="tc mcell"><span className="ld"><span className="lic"><I n={icon} /></span></span><span className="tx"><span className={`l1 ${tone}`}>{label}</span><em className={tone}>{sub}</em></span></div>;
}

/**
 * 设计稿的搜索框是一段文字（.lsrch 宽度随文字）。产品要能输入：文字照样画出来（空 = 提示语，有值 = 输入的字），
 * 一个透明的 input 盖在整个框上接收输入（只露光标），这样宽度、字形与设计稿一致。
 */
export function SearchBox({ value, onChange, placeholder, children }: { value: string; onChange: (v: string) => void; placeholder: string; children?: ReactNode }) {
  const text = useRef<HTMLSpanElement>(null);
  const box = useRef<HTMLSpanElement>(null);
  // 光标起点 = 文字起点（图标宽 + 间距 + 内边距随画框不同，量出来）。
  useLayoutEffect(() => { if (text.current && box.current) box.current.style.setProperty("--ns-srch-x", `${text.current.offsetLeft}px`); });
  return (
    <span className="lsrch ns-srch" ref={box}>
      <I n="search" />
      <span ref={text} style={value ? { color: "var(--ink)" } : undefined}>{value || placeholder}</span>
      {children}
      <input className="ns-srch-in" aria-label={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
    </span>
  );
}

/** 演示数据（门禁）传 fixture；否则读现有接口（network-live.ts）。 */
/** 示例数据（门禁）：overlays = 打开即在某个浮层；initialFilters / initialFilterOpen / fixtureMatched = 絞り込み 画板的状态。 */
export function NsNetworkScreen({ fixture, nowIso, overlays, initialFilters, initialFilterOpen = null, fixtureMatched, loading = false, startManual = false, startInvite = false }: { fixture?: NsNetworkVM; nowIso: string; overlays?: NsActionsFixture; initialFilters?: NsNetworkFilters; initialFilterOpen?: "desktop" | "mobile" | null; fixtureMatched?: number; /** 示例数据：读取中骨架画板 */ loading?: boolean; /** /app/contacts/new?add=manual|invite（NSW4-C） */ startManual?: boolean; startInvite?: boolean }) {
  const [tab, setTab] = useState<Tab>("all");
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<NsNetworkFilters>(initialFilters ?? NS_EMPTY_FILTERS);
  const live = useNsNetworkLive(tab, query, filters, nowIso, !fixture && !loading);
  const params = useSearchParams();
  // Only project an already-authorized design fixture; live data never follows nsfx.
  const emptyFixture = useMemo<NsNetworkVM | undefined>(() => fixture && params?.get("nsfx") === "empty" ? {
    ...fixture, total: 0, addedThisMonth: 0, addedPeople: [], addedOthers: 0,
    tabs: { all: 0, goal: 0, follow: 0 }, people: [], mobilePeople: [], opportunities: [], many: false,
    paging: { page: 1, pages: 1, from: 0, to: 0, matched: 0, mobileHasMore: false },
    analysis: { structure: { industry: [], seniority: null, met: [] }, strength: null, talked: null,
      gap: fixture.analysis.gap ? { ...fixture.analysis.gap, rows: fixture.analysis.gap.rows.map(([label, , need]) => [label, 0, need]), reading: null } : null,
      insight: { locked: true, left: 10 } }, tiers: null, monthlyAddedBars: [],
  } : undefined, [fixture, params]);
  const vm = emptyFixture ?? fixture ?? live.vm;
  // 读取中：network-detail 稿 A7「人脈 · 読み込み中（骨架）」（页名 / 页签 / 工具条先出，名单与分析是同高骨架）。
  if (!vm || loading) return <NsNetworkSkeleton />;
  return (
    <NsNetworkActions fixture={overlays} takeDeleted={!overlays} onRestored={live.reload} startManual={startManual} startInvite={startInvite}>
      <NsNetworkView vm={vm} tab={tab} setTab={setTab} query={query} setQuery={setQuery} filterLocally={Boolean(fixture)} goPage={live.goPage} loadMore={fixture ? () => undefined : live.loadMore}
        filters={filters} setFilters={setFilters} summary={live.summary} reload={live.reload} initialFilterOpen={initialFilterOpen} fixtureMatched={fixtureMatched} />
    </NsNetworkActions>
  );
}

/** network-detail 稿 A7（电脑）/ network-detail-mobile 稿 A7（手机）：人脈 · 読み込み中。 */
/** 人脈 读取中骨架（network-detail 稿「読み込み中（骨架）」）；路由读取中（NsRouteLoading）也用它。 */
export function NsNetworkSkeleton() {
  const t = useNsText();
  const bn = (k: number) => <div key={k} className="nw2-bn"><div className="nm"><span className="bone c" /><div><span className="bone w60" /><span className="bone w45 h8" /></div></div><div className="nw2-bone-g"><span className="bone w30" /><span className="bone w80 h8" /></div><div className="nw2-bone-g"><span className="bone w60" /><span className="bone w45 h8" /></div><span /></div>;
  const sk = (k: number) => <div key={k} className="mw-sk"><span className="bone c" /><div><span className="bone" /><span className="bone" /></div><span className="bone" /></div>;
  const search = t({ ja: "名前・会社・メモで検索", zh: "按姓名、公司、笔记搜索", en: "Search people" });
  const desktop = <>
    <div className="phd"><div className="r1"><h2>{t({ ja: "人脈", zh: "人脉", en: "Network" })}</h2><span className="sp" /></div><div className="r2"><span className="bone h40" style={{ width: 160 }} /></div></div>
    <div className="ptabs"><span className="seg3"><span className="on">{t({ ja: "すべて", zh: "全部", en: "All" })}</span><span>{t({ ja: "目標に関係", zh: "与目标相关", en: "Goal-related" })}</span><span>{t({ ja: "要フォロー", zh: "需要跟进", en: "Needs follow-up" })}</span></span><span className="sp" />
      <div className="tb"><span className="lsrch"><I n="search" />{search}<kbd>/</kbd></span><span className="sp" /><span className="srcs"><span><I n="card" />{t({ ja: "出どころ：すべて", zh: "来源：全部", en: "Source: All" })}<I n="down" /></span></span><span className="fbtn"><I n="sliders" />{t({ ja: "絞り込み", zh: "筛选", en: "Filters" })}</span></div></div>
    <div className="grid">
      <div className="col"><div className="card listcard"><div className="thead"><span>{t({ ja: "人", zh: "人", en: "people" })}</span><span>{t({ ja: "つながりのポイント", zh: "关系要点", en: "Key points" })}</span><span>{t({ ja: "最終接点", zh: "最近往来", en: "Last contact" })}</span><span /></div>{Array.from({ length: 7 }, (_, k) => bn(k))}</div></div>
      <div className="col"><div className="card"><div className="ch"><b>{t({ ja: "人脈分析", zh: "人脉分析", en: "Network analysis" })}</b><span className="sp" /></div><div className="nw2-bone-g"><span className="bone w30" />{[80, 60, 45, 30].map((w) => <span key={w} className={`bone w${w} h8`} />)}<span className="bone w30" style={{ marginTop: 12 }} /><span className="bone h40" /><span className="bone h40" /></div></div></div>
    </div></>;
  const mobile = <>
    <div className="mw-top"><h2>{t({ ja: "人脈", zh: "人脉", en: "Network" })}</h2></div>
    <div className="card mw-bones"><span className="bone t w40" /><span className="bone b w40" /><span className="bone b" /></div>
    <div className="mw-add raised c q4">{([["meishi", { ja: "名刺スキャン", zh: "扫描名片", en: "Scan cards" }], ["memo", { ja: "交流を記録", zh: "记录往来", en: "Log interaction" }], ["qr", { ja: "交換用 QR", zh: "交换用 QR", en: "Swap QR" }], ["stack", { ja: "招待コード", zh: "邀请码", en: "Invite code" }]] as const).map(([k, label]) => <div key={k}><span className={`ill s ${k}`}><i /></span><b>{t(label)}</b></div>)}</div>
    <div className="mw-tool"><span className="lsrch"><I n="search" /><span>{search}</span></span><span className="ib3"><I n="sliders" /></span></div>
    <div className="card mw-list" style={{ paddingTop: 6, paddingBottom: 10 }}>{Array.from({ length: 7 }, (_, k) => sk(k))}</div></>;
  return <NsShell active="users" rootClass="ns-x-network" main={desktop} mobile={mobile} mainStyle={{ "--rcol": "400px" } as React.CSSProperties} />;
}

/** 设计稿 SK：手机名单滑到底时的骨架行（network-mobile.html）。第一行进入视口 → 读下一批。 */
function MoreSkeleton({ onVisible }: { onVisible: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) onVisible(); }, { rootMargin: "200px" });
    io.observe(el);
    return () => io.disconnect();
  }, [onVisible]);
  const sk = <><span className="bone c" /><div><span className="bone" /><span className="bone" /></div><span className="bone" /></>;
  return <><div className="mw-sk" ref={ref}>{sk}</div><div className="mw-sk">{sk}</div></>;
}

/** 设计稿 pager：「1–20 / 286 人 · 表示 20 件 · ‹ 1 2 3 … 15 ›」。页码：当前页前后各一页 + 首尾，中间省略。 */
function pageNumbers(page: number, pages: number): (number | "gap")[] {
  const keep = new Set([1, pages, page - 1, page, page + 1, ...(page <= 2 ? [2, 3] : [])].filter((n) => n >= 1 && n <= pages));
  const out: (number | "gap")[] = [];
  [...keep].sort((a, b) => a - b).forEach((n, k, arr) => { if (k && n - arr[k - 1]! > 1) out.push("gap"); out.push(n); });
  return out;
}

function NsNetworkView({ vm, tab, setTab, query, setQuery, filterLocally, goPage, loadMore, filters, setFilters, summary, reload, initialFilterOpen, fixtureMatched }: { vm: NsNetworkVM; tab: Tab; setTab: (t: Tab) => void; query: string; setQuery: (q: string) => void; filterLocally: boolean; goPage: (page: number) => void; loadMore: () => void; filters: NsNetworkFilters; setFilters: (f: NsNetworkFilters) => void; summary: ContactCardSummaryDTO | null; reload: () => void; initialFilterOpen: "desktop" | "mobile" | null; fixtureMatched?: number }) {
  const router = useRouter();
  const actions = useNsNetworkActions();
  const nt = useNetworkT();
  const { language } = useOrbitLanguage();
  const [filterOpen, setFilterOpen] = useState<"desktop" | "mobile" | "source" | null>(initialFilterOpen);
  const openLog = () => actions.log(undefined, reload);
  const fbtn = useRef<HTMLSpanElement>(null);
  const sbtn = useRef<HTMLSpanElement>(null);
  const chipLabel = useChipLabel();
  const chip = filters.chips[0] ?? null;
  const nf = nsFilterCount(filters);
  // 名单点一行 = 进人物ページ（SPEC §四：只有一种人物详情；返回时列表状态由浏览器历史保留）。
  const openPerson = (id: string) => router.push(`/app/contacts/${encodeURIComponent(id)}`);
  const stop = (fn: () => void) => (e: React.MouseEvent) => { e.stopPropagation(); fn(); };
  const panel = { applied: filters, onApply: setFilters, summary, total: vm.total, query, tab, live: !filterLocally, onClose: () => setFilterOpen(null), fixtureCount: fixtureMatched };
  // 絞り込み · 該当なし（network-detail 稿 C2）：有条件（筛选或搜索）却一个也没有 → 名单卡里一句 + 当前条件（× 逐个去掉）+ クリア。
  const STAGE_TEXT = { active: "stageActive", nurture: "stageNurture" } as const;
  const MET_TEXT = { event: "metEvent", referral: "metReferral", visit: "metVisit", other: "metOther" } as const;
  const condChips: { label: NsMsg; clear: () => void }[] = [
    ...(filters.statuses.length ? [{ label: `${nt("groupStage")}：${filters.statuses.filter((k) => (STAGE_OPTIONS as readonly string[]).includes(k)).map((k) => nt(STAGE_TEXT[k as keyof typeof STAGE_TEXT])).join(" / ")}`, clear: () => setFilters({ ...filters, statuses: [] }) }] : []),
    ...(filters.industries.length ? [{ label: `${nt("groupIndustry")}：${filters.industries.map((k) => industryOptionLabel(k, language, nt("facetOther"))).join(" / ")}`, clear: () => setFilters({ ...filters, industries: [] }) }] : []),
    ...(filters.mets.length ? [{ label: `${nt("groupMet")}：${filters.mets.filter((k) => (MET_OPTIONS as readonly string[]).includes(k)).map((k) => nt(MET_TEXT[k as keyof typeof MET_TEXT])).join(" / ")}`, clear: () => setFilters({ ...filters, mets: [] }) }] : []),
    ...(filters.densities.length ? [{ label: `${nt("groupDensity")}：${filters.densities.map((k) => "●".repeat(Number(k)) + "○".repeat(3 - Number(k))).join(" / ")}`, clear: () => setFilters({ ...filters, densities: [] }) }] : []),
    ...(filters.tiers.length ? [{ label: { ja: "関係", zh: "关系", en: "Relationship" }, clear: () => setFilters({ ...filters, tiers: [] }) }] : []),
  ];
  const clearAll = () => { setFilters({ ...NS_EMPTY_FILTERS, chips: filters.chips }); setQuery(""); };
  const t = useNsText();
  const [structure, setStructure] = useState<"industry" | "seniority" | "met">("industry");
  const match = (person: NsNetworkPerson) => {
    if (!filterLocally) return true;
    if (tab === "goal" && person.tagKind !== "goal") return false;
    if (tab === "follow" && person.tagKind !== "todo") return false;
    const q = query.trim();
    return !q || `${person.name} ${person.org} ${person.memo}`.includes(q);
  };
  const people = useMemo(() => vm.people.filter(match), [vm.people, tab, query]); // eslint-disable-line react-hooks/exhaustive-deps
  const fresh = vm.total === 0 && vm.people.length === 0 && tab === "all" && nf === 0 && !query.trim() && !vm.fixtureEmptyChips;
  const empty = people.length === 0 && ((vm.total === 0 && tab !== "all") || nf > 0 || query.trim() !== "" || Boolean(vm.fixtureEmptyChips));
  const mobilePeople = useMemo(() => vm.mobilePeople.filter(match), [vm.mobilePeople, tab, query]); // eslint-disable-line react-hooks/exhaustive-deps
  const a = vm.analysis;
  const st = a.strength;
  const ins = a.insight;
  // tsconfig.build 不开 strictNullChecks，布尔判别不收窄：解锁后的那支单独取出。
  const open = ins && !ins.locked ? (ins as Extract<NonNullable<typeof ins>, { locked: false }>) : null;
  const strengthTotal = st ? Math.max(1, st.strong + st.some + st.nameOnly) : 1;
  const bars = (structure === "seniority" ? a.structure.seniority : structure === "met" ? a.structure.met : a.structure.industry) ?? [];
  const barMax = Math.max(1, ...bars.map(([, n]) => n));
  const many = vm.many;
  const addedNames = vm.addedPeople.slice(0, 2).map((x) => x.name).join("、") + (vm.addedOthers ? t({ ja: " ほか {n} 人", zh: " 等 {n} 人", en: " and {n} more" }, { n: vm.addedOthers }) : "");

  const desktop = (
    <>
      <div className="phd">
        <div className="r1"><h2>{t({ ja: "人脈", zh: "人脉", en: "Network" })}</h2><span className="sp" /></div>
        <div className="r2"><div className="hm"><b className="num">{vm.total}</b><span className="u">{t({ ja: "人", zh: "人", en: "people" })}</span>{fresh ? null : <span className="pill up"><em className="ar">↑</em> {t({ ja: "{n} 今月", zh: "本月 {n} 人", en: "{n} this month" }, { n: vm.addedThisMonth })}</span>}</div>
          {!fresh && vm.addedPeople.length ? <div className="ctx"><span className="avs2">{vm.addedPeople.slice(0, 3).map((x) => <Av key={x.id} cls={`avM ${x.tone}`} t={x.initial} seed={x.id} avatar={x.avatar} />)}</span><span>{addedNames}</span></div> : null}</div>
      </div>
      <div className="ptabs"><span className="seg3">
        {([["all", { ja: "すべて", zh: "全部", en: "All" }, vm.tabs.all], ["goal", { ja: "目標に関係", zh: "与目标相关", en: "Goal-related" }, vm.tabs.goal], ["follow", { ja: "要フォロー", zh: "需要跟进", en: "Needs follow-up" }, vm.tabs.follow]] as const).map(([key, label, n]) => (
          <span key={key} className={tab === key ? "on" : ""} role="tab" aria-selected={tab === key} tabIndex={0} onClick={() => setTab(key)}>{t(label)} <i>{n}</i></span>
        ))}
      </span><span className="sp" />{fresh ? null : <div className="tb"><SearchBox value={query} onChange={setQuery} placeholder={t({ ja: "名前・会社・メモで検索", zh: "按姓名、公司、笔记搜索", en: "Search people" })}><kbd>/</kbd></SearchBox><span className="sp" /><span className="srcs"><span ref={sbtn} className={filterOpen === "source" ? "anc" : undefined} role="button" tabIndex={0} aria-haspopup="menu" aria-expanded={filterOpen === "source"} onClick={() => setFilterOpen(filterOpen === "source" ? null : "source")}><I n="card" />{chip ? `${t({ ja: "出どころ：", zh: "来源：", en: "Source: " })}${chipLabel(chip)}` : t({ ja: "出どころ：すべて", zh: "来源：全部", en: "Source: All" })}<I n="down" /></span></span><span ref={fbtn} className={`fbtn${nf ? " on" : ""}${filterOpen === "desktop" ? " anc" : ""}`} role="button" tabIndex={0} aria-expanded={filterOpen === "desktop"} onClick={() => setFilterOpen(filterOpen === "desktop" ? null : "desktop")}><I n="sliders" />{t({ ja: "絞り込み", zh: "筛选", en: "Filters" })}{nf ? <> <i>{nf}</i></> : null}</span></div>}</div>
      <div className={`grid${fresh ? " em0 ns-x-empty0" : ""}`}>
        <div className="col">
          <div className="card listcard">
            {fresh ? <div className="em0-none"><I n="users" /><b>{t({ ja: "まだ誰もいません", zh: "还没有人", en: "No one yet" })}</b></div> : <>
            <div className="thead"><span>{t({ ja: "人", zh: "人", en: "people" })}</span><span>{t({ ja: "つながりのポイント", zh: "关系要点", en: "Key points" })}</span><span>{t({ ja: "最終接点", zh: "最近往来", en: "Last contact" })}</span><span /></div>
            {empty ? <div className="nw2-in ns-x-network"><div className="none2"><I n="search" /><b>{t(OX.noMatch)}</b><span>{t(OX.noMatchBody)}</span>
              <div className="nw3-fc">{(vm.fixtureEmptyChips?.desktop.map((label) => ({ label, clear: clearAll })) ?? condChips).map((c, k) => <span key={k} className="chipS" role="button" tabIndex={0} style={{ cursor: "pointer" }} onClick={c.clear}>{t(c.label)}<I n="x" /></span>)}</div>
              <span className="btn3" role="button" tabIndex={0} onClick={clearAll}>{t(OX.clear)}</span></div></div> : <>
            <div className={`lbody ${many ? "scroll" : ""}`}>{people.map((x) => (
              <div key={x.id} className="crow" role="link" tabIndex={0} style={{ cursor: "pointer" }} onClick={() => openPerson(x.id)}><div className="nm"><Av cls={`avM ${x.tone}`} t={x.initial} seed={x.id} avatar={x.avatar} /><div style={{ minWidth: 0 }}><b>{x.name}<span className="dots sm" title={t({ ja: "情報の濃さ", zh: "信息完整度", en: "How much you know" })}>{dots(x.density)}</span></b><span>{x.org}</span></div></div><div className="pt">{x.tag ? <span className={`ptag ${x.tagKind}`}>{t(x.tag)}</span> : null}<span className="mm">{x.memo}</span></div><MetaCell icon={x.touchIcon} label={x.touchHow} sub={x.touchWhen} warn={x.touchWarn} /><span className="act"><span className="btn3" role="button" tabIndex={0} onClick={stop(() => actions.reach(x.id, x.name))}>{t({ ja: "連絡", zh: "联系", en: "Contact" })}</span></span></div>
            ))}
            </div>{many ? <div className="pager"><span className="pcnt"><b className="num">{vm.paging.from}–{vm.paging.to}</b> / {vm.paging.matched} {t({ ja: "人", zh: "人", en: "people" })}</span><span className="ppg">{t({ ja: "表示", zh: "显示", en: "Show" })} <span className="sel">{t({ ja: "{n} 件", zh: "{n} 条", en: "{n}" }, { n: 20 })} <I n="down" /></span></span><span className="sp" /><span className="pg"><span className="nav" role="button" tabIndex={0} aria-label="‹" onClick={() => vm.paging.page > 1 && goPage(vm.paging.page - 1)}><I n="left" /></span>{pageNumbers(vm.paging.page, vm.paging.pages).map((n, k) => n === "gap" ? <span key={`g${k}`} className="gap">…</span> : <span key={n} className={n === vm.paging.page ? "on" : ""} role="button" tabIndex={0} onClick={() => goPage(n)}>{n}</span>)}<span className="nav" role="button" tabIndex={0} aria-label="›" onClick={() => vm.paging.page < vm.paging.pages && goPage(vm.paging.page + 1)}><I n="right" /></span></span></div> : <div className="fewfoot"><I n="scan" /><span>{t({ ja: "まだ {n} 人です。名刺をスキャンすると、ここに増えていきます。", zh: "目前只有 {n} 人。扫描名片后，这里会越来越多。", en: "Just {n} people so far. Scan cards and they'll show up here." }, { n: vm.total })}</span><span className="sp" /><Link className="btn3 p" href={ADD_SCAN_HREF}>{t({ ja: "名刺をスキャン", zh: "扫描名片", en: "Scan cards" })}</Link></div>}</>}</>}
          </div>
          {fresh ? null : <div className="card anl opp">
            <div className="ch"><b>{t({ ja: "いま連絡すると良い人", zh: "现在适合联系的人", en: "Good to contact now" })}</b><span className="sp" /><a role="button" tabIndex={0} style={{ cursor: "pointer" }} onClick={() => setTab("follow")}>{t({ ja: "すべて見る", zh: "查看全部", en: "See all" })}<I n="right" /></a></div>
            <div className="opg">{vm.opportunities.map((x) => (
              <div key={x.id ?? x.name} className="oc" role="link" tabIndex={0} style={{ cursor: "pointer" }} onClick={() => x.id && openPerson(x.id)}><Av cls={`avM ${x.tone}`} t={x.initial} seed={x.id} avatar={x.avatar} /><div className="m"><div className="r"><b>{x.name}</b><span className={`ptag ${x.tagKind}`}>{t(x.tag)}</span></div><small>{x.reason}</small></div><span className="go" role="button" tabIndex={0} aria-label={t({ ja: "連絡", zh: "联系", en: "Contact" })} onClick={stop(() => x.id && actions.reach(x.id, x.name))}><I n="send" /></span></div>
            ))}</div>
          </div>}
          <div className="card addrow">
            <Link className="ad" href={ADD_SCAN_HREF}><span className="ai"><I n="scan" /></span><div className="m"><b>{t({ ja: "名刺をスキャン", zh: "扫描名片", en: "Scan cards" })}</b><span>{t({ ja: "撮るだけで連絡先に", zh: "拍一下就存进通讯录", en: "Snap to save a contact" })}</span></div></Link>
            <div className="ad" role="button" tabIndex={0} style={{ cursor: "pointer" }} onClick={openLog}><span className="ai"><I n="pen" /></span><div className="m"><b>{t({ ja: "交流を記録", zh: "记录往来", en: "Log interaction" })}</b><span>{t({ ja: "会った・話したをひとことで", zh: "一句话记下见面和聊天", en: "One line on who you met" })}</span></div></div>
            <div className="ad" role="button" tabIndex={0} style={{ cursor: "pointer" }} onClick={actions.invite}><span className="ai"><I n="link" /></span><div className="m"><b>{t({ ja: "交換用 QR", zh: "交换用 QR", en: "Swap QR" })}</b><span>{t({ ja: "読んでもらうと交換完了", zh: "对方一扫就交换完成", en: "They scan, you connect" })}</span></div></div>
            <div className="ad" role="button" tabIndex={0} style={{ cursor: "pointer" }} onClick={() => !vm.inviteCode && actions.invite()}><span className="ai"><I n="user" /></span><div className="m"><b>{t({ ja: "招待コード", zh: "邀请码", en: "Invite code" })}</b>{vm.inviteCode ? <span className="num">{vm.inviteCode}</span> : null}</div>{vm.inviteCode ? <span className="btn3 xs" role="button" tabIndex={0} onClick={() => void navigator.clipboard?.writeText(vm.inviteCode ?? "")}>{t({ ja: "コピー", zh: "复制", en: "Copy" })}</span> : null}</div>
          </div>
        </div>
        <div className="col">
          <div className={`card${fresh ? "" : " hov"} anl`}>
            <div className="ch"><b>{t({ ja: "人脈分析", zh: "人脉分析", en: "Network analysis" })}</b><span className="sp" />{fresh ? null : <Link href="/app/contacts/dashboard">{t({ ja: "すべて見る", zh: "查看全部", en: "See all" })}<I n="right" /></Link>}</div>
            {fresh ? <div className="sec"><div className="gp"><span>{t({ ja: "登録した人", zh: "已添加的人", en: "People added" })}</span><i><b style={{ width: "0%" }} /></i><em>0 / 10</em></div><p className="rd">{t({ ja: "あと {n} 人で人脈分析が始まります", zh: "再加 {n} 人就开始人脉分析", en: "{n} more to start network analysis" }, { n: 10 })}</p></div> : <>
            <div className="sec"><div className="kh"><span className="k">{t({ ja: "構造", zh: "结构", en: "Structure" })}</span><span className="mt">{([["industry", { ja: "業界", zh: "行业", en: "Industry" }], ["seniority", { ja: "役職層", zh: "职级", en: "Seniority" }], ["met", { ja: "出会った場所", zh: "认识的场合", en: "Where you met" }]] as const).map(([key, label]) => <span key={key} className={structure === key ? "on" : ""} role="tab" aria-selected={structure === key} tabIndex={0} onClick={() => setStructure(key)}>{t(label)}</span>)}</span></div>
              {bars.map(([label, n], k) => <div key={t(label)} className="hb"><span>{t(label)}</span><i><b style={{ width: `${many ? n / barMax * 100 : n * 45}%`, ...(k ? {} : { background: "var(--acc)" }) }} /></i><em>{n}</em></div>)}
            </div>
            {st || a.talked ? <div className="sec two">
              {st ? <div><span className="k">{t({ ja: "関係の濃さ", zh: "关系深浅", en: "Relationship depth" })}</span>
                <div className="donut" style={{ "--a": Math.round(st.strong / strengthTotal * 100), "--b": Math.round(st.some / strengthTotal * 100) } as React.CSSProperties}><span><b className="num">{st.strong}</b><small>{t({ ja: "よく知る", zh: "很熟", en: "Know well" })}</small></span></div>
                <div className="lg3"><span style={{ "--c": "var(--acc)" } as React.CSSProperties}>{t({ ja: "よく知る", zh: "很熟", en: "Know well" })} <b>{st.strong}</b></span><span style={{ "--c": "var(--acc-2)" } as React.CSSProperties}>{t({ ja: "少し", zh: "有点了解", en: "A little" })} <b>{st.some}</b></span><span style={{ "--c": "var(--bar)" } as React.CSSProperties}>{t({ ja: "名前だけ", zh: "只知道名字", en: "Name only" })} <b>{st.nameOnly}</b></span></div>
              </div> : null}
              {a.talked ? <div><span className="k">{t({ ja: "話した人 · 月ごと", zh: "聊过的人 · 按月", en: "People you talked to · by month" })}</span>
                <div className="mcol">{a.talked.monthly.map((v, k, arr) => <i key={k} style={{ height: `${Math.max(6, v / Math.max(1, ...arr) * 100)}%` }} className={k === arr.length - 1 ? "on" : ""} />)}</div>
                <div className="mx"><span>{t({ ja: "6月", zh: "6月", en: "Jun" })}</span><span>{t({ ja: "11月", zh: "11月", en: "Nov" })}</span></div>
                <div className="ms"><b className="num">{a.talked.thisMonth}</b> {t({ ja: "人 今月 · 先月", zh: "人 本月 · 上月", en: "this month · last month" })} {a.talked.lastMonth}</div>
              </div> : null}
            </div> : null}
            </>}
            {a.gap ? <div className="sec"><span className="k">{t(a.gap.title)}</span>
              {a.gap.rows.map(([label, have, need]) => <div key={t(label)} className="gp"><span>{t(label)}</span><i><b style={{ width: `${Math.min(100, have / Math.max(1, need) * 100)}%` }} className={have >= need ? "ok" : ""} /></i><em>{have} / {need}</em></div>)}
              {a.gap.reading ? <p className="rd">{t(a.gap.reading)}</p> : null}
            </div> : null}
            {fresh || ins === null ? null : ins.locked ? <div className="sec lockd"><span className="k">{t({ ja: "インサイト", zh: "洞察", en: "Insight" })}</span>
              <div className="blur"><p>{t({ ja: "投資家が多く、事業会社のつながりが少なめです。次は製造業の…", zh: "投资人多，和企业的联系偏少。下一步是制造业的…", en: "Lots of investors, few corporate contacts. Next, manufacturing…" })}</p><p>{t({ ja: "イベントで会った人の 6 割と、まだ…", zh: "活动上认识的人里有六成，还没…", en: "60% of people you met at events haven't…" })}</p></div>
              <span className="lk btn3"><I n="lock" />{t({ ja: "10 人で解放 · あと {n} 人", zh: "满 10 人解锁 · 还差 {n} 人", en: "Unlocks at 10 · {n} to go" }, { n: ins.left })}</span>
            </div> : <div className="sec"><span className="k">{t({ ja: "インサイト", zh: "洞察", en: "Insight" })}</span><p className="ins">{open?.text}</p><ul className="rs">{open?.evidence.map((e) => <li key={e.text}><I n={e.icon} />{e.text}</li>)}</ul></div>}
          </div>
        </div>
      </div>
    </>
  );

  const mobile = (
    <>
      <div className="mw-top"><h2>{t({ ja: "人脈", zh: "人脉", en: "Network" })}</h2></div>
      {fresh ? null : <div className="card mw-hero">
        <span className="l"><I n="users" />{t(many ? { ja: "全員", zh: "全部", en: "Everyone" } : { ja: "いまの人脈", zh: "现在的人脉", en: "Network now" })}</span>
        <div className="v"><b>{vm.total}<small>{t({ ja: "人", zh: "人", en: "people" })}</small></b><span className="d"><span className="pill up sm"><em className="ar">↑</em> {vm.addedThisMonth}</span>{t({ ja: "今月", zh: "本月", en: "This month" })}</span></div>
        <div className="mw-bars">{vm.monthlyAddedBars.map((v, k, arr) => <i key={k} className={k === arr.length - 1 ? "on" : ""} style={{ height: `${Math.max(v, 4)}%` }} />)}</div>
        <div className="mw-axis"><span>{t({ ja: "12月", zh: "12月", en: "Dec" })}</span><span>{t({ ja: "毎月の追加", zh: "每月新增", en: "Added per month" })}</span><span>{t({ ja: "11月", zh: "11月", en: "Nov" })}</span></div>
        {many && vm.tiers ? (() => {
          // network-mobile 画板 2：关系强度分段条 + 4 档人数（コア / やりとり / 新しい / 休眠中）。
          const tiers = vm.tiers;
          const sum = Math.max(1, tiers.core + tiers.active + tiers.new + tiers.dormant);
          const rows = [["var(--acc)", { ja: "コア", zh: "核心", en: "Core" }, tiers.core], ["color-mix(in oklab,var(--acc) 62%,var(--card))", { ja: "やりとり", zh: "往来记录", en: "Interactions" }, tiers.active], ["var(--acc-2)", { ja: "新しい", zh: "新认识", en: "New" }, tiers.new], ["var(--ink-4)", { ja: "休眠中", zh: "休眠", en: "Dormant" }, tiers.dormant]] as const;
          return <div style={{ gridColumn: "1/-1", marginTop: 12, paddingTop: 12, borderTop: "1px solid var(--line)" }}><div className="mw-stk">{rows.map(([c, l, n]) => <i key={c} style={{ "--c": c, width: `${Math.round(n / sum * 100)}%` } as React.CSSProperties} />)}</div>
            <div className="mw-leg">{rows.map(([c, l, n]) => <div key={c}><span style={{ "--c": c } as React.CSSProperties}>{t(l)}</span><b>{n}</b></div>)}</div></div>;
        })() : null}
      </div>}
      <div className="mw-add raised c q4">{([["meishi", { ja: "名刺スキャン", zh: "扫描名片", en: "Scan cards" }, () => router.push(ADD_SCAN_HREF)], ["memo", { ja: "交流を記録", zh: "记录往来", en: "Log interaction" }, openLog], ["qr", { ja: "交換用 QR", zh: "交换用 QR", en: "Swap QR" }, actions.invite], ["stack", { ja: "招待コード", zh: "邀请码", en: "Invite code" }, actions.invite]] as const).map(([k, label, go]) => <div key={k} role={go ? "button" : undefined} tabIndex={go ? 0 : undefined} style={go ? { cursor: "pointer" } : undefined} onClick={go ?? undefined}><span className={`ill s ${k}`}><i /></span><b>{t(label)}</b></div>)}</div>
      {!fresh && (many || !ins?.locked) ? null : <div className="card" style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 14px" }}><span className="mw-ring" style={{ "--p": fresh ? 0 : Math.round(vm.total / (vm.total + (ins?.locked ? ins.left : 0)) * 100) } as React.CSSProperties}>{vm.total}</span><span style={{ fontSize: 12, color: "var(--ink-2)", flex: 1 }}>{t({ ja: "あと {n} 人で人脈分析が始まります", zh: "再加 {n} 人就开始人脉分析", en: "{n} more to start network analysis" }, { n: fresh ? 10 : ins?.locked ? ins.left : 0 })}</span></div>}
      {fresh ? null : <div className="mw-tool"><SearchBox value={query} onChange={setQuery} placeholder={t({ ja: "名前・会社・メモで検索", zh: "按姓名、公司、笔记搜索", en: "Search people" })} /><span className={`ib3${filterOpen === "mobile" ? " anc" : ""}`} role="button" tabIndex={0} aria-label={t({ ja: "絞り込み", zh: "筛选", en: "Filters" })} onClick={() => setFilterOpen("mobile")}><I n="sliders" />{nf ? <span className="n">{nf}</span> : null}</span></div>}
      <div className="card mw-list" style={fresh ? undefined : { paddingTop: 6, paddingBottom: 10 }}>
        {fresh ? <div className="mw-empty"><span className="mw-ic"><I n="users" /></span><b>{t({ ja: "まだ誰もいません", zh: "还没有人", en: "No one yet" })}</b></div> : null}
        {empty ? <div className="mw-empty"><span className="mw-ic"><I n="search" /></span><b>{t(OX.noMatch)}</b><span>{t(OX.noMatchBody)}</span>
          <div className="mw-choice" style={{ justifyContent: "center" }}>{(vm.fixtureEmptyChips?.mobile.map((label) => ({ label, clear: clearAll })) ?? condChips).map((c, k) => <span key={k} className="mw-chip" role="button" tabIndex={0} onClick={c.clear}>{t(c.label)}<I n="x" /></span>)}</div>
          <span className="btnS" role="button" tabIndex={0} onClick={clearAll}>{t(OX.clear)}</span></div> : null}
        {mobilePeople.map((x) => (
          <div key={x.id} className="mw-row" role="link" tabIndex={0} style={{ cursor: "pointer" }} onClick={() => openPerson(x.id)}><Av cls="avM m" t={x.initial} seed={x.id} avatar={x.avatar} /><div className="m"><b>{x.name} <span style={{ fontSize: 12, fontWeight: 400, color: "var(--ink-2)" }}>{x.org}</span></b><div className="s">{x.tag ? <span className={`ptag ${x.tagKind}`}>{t(x.tag)}</span> : null}<span>{x.memo}</span></div></div><span className="r"><b>{x.touchWhen}</b><span>{x.touchHow}</span></span></div>
        ))}
        {vm.paging.mobileHasMore ? <MoreSkeleton onVisible={loadMore} /> : null}
      </div>
    </>
  );

  return <NsShell active="users" main={<>{desktop}<NsFilterPopover {...panel} open={filterOpen === "desktop"} anchor={fbtn} tr={t} /><NsSourceMenu open={filterOpen === "source"} onClose={() => setFilterOpen(null)} anchor={sbtn} summary={summary} value={chip} onChange={(c) => setFilters({ ...filters, chips: c ? [c] : [] })} allLabel={t({ ja: "すべて", zh: "全部", en: "All" })} /></>} mainStyle={{ "--rcol": "400px" } as React.CSSProperties} mobile={mobile}
    mobileOverlay={<NsFilterSheet {...panel} open={filterOpen === "mobile"} tr={t} tabs={vm.tabs} onTab={setTab} />} />;
}
