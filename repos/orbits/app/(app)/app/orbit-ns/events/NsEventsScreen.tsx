"use client";

// イベント一级页 · 探す · 新风格（NSW3 P3）。DOM 与类名逐段照抄设计稿：
//   电脑 docs/designs/redesign-2026-10/new-style/ja-web-desktop_2026-11-29/events-new-style-proposal.html 的 html / card
//   手机 docs/designs/redesign-2026-10/new-style/ja-web-mobile_2026-11-30/events-mobile.html 的 page(fresh) / sheetPage()
//   未在一级稿画出的状态照 events-detail 稿（電脑「探す · テーマ（ポップオーバー）」「探す · 該当なし」/ 手机同名画板）。
// 参加イベント / 評価 11-30 起是二级页（NSW4）：页签与入口跳到旧页面（/app/events?tab=going|assess，ns-routes nsKeepsOld）。
// 改结构前先改设计稿；样式全部来自 orbit-ns/kit（不在这里写样式）。
import "../kit/ns-ext-events.css";
import "../kit/ns-ext-empty0.css";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

import type { EventDiscoverArea, EventDiscoverFormat, EventDiscoverPeriod, EventDiscoverQuery, EventDiscoverTheme } from "../../../../../shared/contract/event-discover";
import type { OrbitLanguage } from "../../../../../shared/contract/language";
import { useOrbitLanguage } from "../../orbit-language-context";
import { eventAssessmentLimitText } from "../../orbit-2026/copy/ai-monthly-limit";
import { translator as assessTranslator } from "../../orbit-2026/events/AssessmentDetail";
import { eventsApi, newIdempotencyKey, pollAssessment } from "../../orbit-2026/events/events-api";
import { NsBone } from "../ns-loading";
import { NsCountSkeleton } from "../ns-count-skeleton";
import { NsShell } from "../NsShell";
import { I, NS_LIST_SEP, useNsText, type NsText, type NsTextFn } from "../ns-ui";
import { nsCoverStyle } from "../ns-cover";
import { useDismiss, usePlace } from "../network/NsNetworkFilters";
import { NS_EVENTS_DEFAULT_QUERY, nsEventsMatchCount, useNsEventsLive } from "./events-live";
import { NS_AREA_LABEL, NS_FORMAT_LABEL, NS_PERIOD_LABEL, NS_THEME_LABEL } from "./events-copy";
import type { NsEventCard, NsEventsVM } from "./events-vm";
import { Av } from "../ns-avatar";

type T = NsTextFn;
/** 条件选项（顺序 = 设计稿 / 旧 探す）；文字 = events-copy.ts。 */
const options = <K extends string>(labels: Record<K, NsText>, keys: readonly K[]): readonly (readonly [K, NsText])[] => keys.map((k) => [k, labels[k]] as const);
const PERIODS = options<EventDiscoverPeriod>(NS_PERIOD_LABEL, ["upcoming", "this_week", "this_month", "next_month", "past"]);
const AREAS = options<EventDiscoverArea>(NS_AREA_LABEL, ["tokyo", "osaka", "nagoya", "online"]);
const THEMES = options<EventDiscoverTheme>(NS_THEME_LABEL, ["funding", "saas", "manufacturing_dx", "hiring", "management", "networking", "ipo", "global"]);
const FORMATS = options<EventDiscoverFormat>(NS_FORMAT_LABEL, ["speakers", "networking", "small"]);
/** 卡上事实的单位（「<b>12</b> 人」）。 */
const UNIT: Record<"people" | "companies", NsText> = { people: { ja: "人", zh: "人", en: "" }, companies: { ja: "社", zh: "家", en: "" } };
const NO_MATCH: NsText = { ja: "該当するイベントはありません", zh: "没有符合条件的活动", en: "No matching events" };
const NO_PAST: NsText = { ja: "過去1年に終わったイベントはありません", zh: "过去一年没有已结束的活动", en: "No events ended in the past year" };

const go = (fn: () => void) => ({ role: "button" as const, tabIndex: 0, style: { cursor: "pointer" } as CSSProperties, onClick: fn, onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter") fn(); } });
const toggle = <V,>(list: readonly V[] | undefined, v: V): V[] => ((list ?? []).includes(v) ? (list ?? []).filter((x) => x !== v) : [...(list ?? []), v]);
/** 条件个数（手机「絞り込み」按钮上的数字）。 */
const conditionCount = (q: EventDiscoverQuery, all = false) => (all ? 0 : 1) + (q.areas?.length ?? 0) + (q.themes?.length ?? 0) + (q.formats?.length ?? 0) + (q.freeOnly ? 1 : 0);

// ——— URL ⇄ 条件（可分享；与旧 探す 同参数名）———
function queryFrom(params: URLSearchParams | null): EventDiscoverQuery {
  const pick = <V extends string>(key: string, allowed: readonly (readonly [V, NsText])[]) => (params?.get(key) ?? "").split(",").filter((v): v is V => allowed.some(([k]) => k === v));
  const period = params?.get("period");
  return {
    ...NS_EVENTS_DEFAULT_QUERY,
    ...(period && PERIODS.some(([k]) => k === period) ? { period: period as EventDiscoverPeriod } : {}),
    areas: pick("areas", AREAS), themes: pick("themes", THEMES), formats: pick("formats", FORMATS),
    ...(params?.get("freeOnly") === "1" ? { freeOnly: true } : {}),
  };
}
function queryUrl(q: EventDiscoverQuery, search: string, all: boolean): string {
  const p = new URLSearchParams();
  // 12-02 用户定：默认 = すべて（不写）；これから = period=upcoming；開催済み = period=past。
  // すべて 只在页面这边用，接口仍读 upcoming + 開催済み一年。
  if (!all) p.set("period", q.period ?? "upcoming");
  if (q.areas?.length) p.set("areas", q.areas.join(","));
  if (q.themes?.length) p.set("themes", q.themes.join(","));
  if (q.formats?.length) p.set("formats", q.formats.join(","));
  if (q.freeOnly) p.set("freeOnly", "1");
  if (search.trim()) p.set("q", search.trim());
  const s = p.toString();
  return `/app/events${s ? `?${s}` : ""}`;
}

/**
 * 设计稿的搜索框 / URL 框是一段文字（宽度随文字）。产品要能输入：文字照样画出来（空 = 提示语，有值 = 输入的字），
 * 一个透明的 input 盖在整个框上接收输入（只露光标）——同人脈页 SearchBox（frame 适配在 product.css .ns-srch）。
 */
function TextBox({ cls, value, onChange, placeholder, icon, onEnter, inputRef, children }: { cls: string; value: string; onChange: (v: string) => void; placeholder: string; icon: string; onEnter?: () => void; inputRef?: React.Ref<HTMLInputElement>; children?: ReactNode }) {
  const text = useRef<HTMLSpanElement>(null);
  const box = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => { if (text.current && box.current) box.current.style.setProperty("--ns-srch-x", `${text.current.offsetLeft}px`); });
  return (
    <span className={`${cls} ns-srch`} ref={box}>
      <I n={icon} />
      <span ref={text} style={value ? { color: "var(--ink)" } : undefined}>{value || placeholder}</span>
      {children}
      <input ref={inputRef} className="ns-srch-in" aria-label={placeholder} value={value} onChange={(e) => onChange(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) onEnter?.(); }} />
    </span>
  );
}

/** 演示数据（门禁）传 fixture；否则读现有接口（events-live.ts）。 */
export function NsEventsScreen({ fixture, sheetOpen = false }: { fixture?: NsEventsVM; sheetOpen?: boolean }) {
  if (fixture) return <NsEventsFixtureScreen fixture={fixture} sheetOpen={sheetOpen} />;
  return <NsEventsLiveScreen />;
}

// Web 门禁通过显式 period=upcoming 保留设计态；无 period 的预览同真实页默认すべて。
function NsEventsFixtureScreen({ fixture, sheetOpen }: { fixture: NsEventsVM; sheetOpen: boolean }) {
  const params = useSearchParams();
  const period = params?.get("period");
  const [query, setQuery] = useState<EventDiscoverQuery>(() => ({ ...fixture.query, ...(period && PERIODS.some(([k]) => k === period) ? { period: period as EventDiscoverPeriod } : {}) }));
  const [all, setAll] = useState(() => !period || period === "all");
  const [search, setSearch] = useState("");
  const showAll = all && query.period === "upcoming";
  const past = fixture.recentPast?.cards ?? [];
  const vm = showAll ? { ...fixture, cards: [...fixture.cards, ...past], mobileCards: [...fixture.mobileCards, ...past], recentPast: null }
    : query.period === "past" ? { ...fixture, cards: past, mobileCards: past, recentPast: null, goingCard: null } : fixture;
  return <NsEventsView vm={vm} live={false} initialSheet={sheetOpen} query={query} setQuery={setQuery} search={search} setSearch={setSearch} all={all} setAll={setAll} />;
}

function NsEventsLiveScreen() {
  const params = useSearchParams();
  const router = useRouter();
  const [query, setQuery] = useState<EventDiscoverQuery>(() => queryFrom(params ? new URLSearchParams(params.toString()) : null));
  const [search, setSearch] = useState(() => params?.get("q") ?? "");
  // 12-02 用户定（推翻 12-01）：打开活动页默认停在「すべて」——不要一进来就筛成「これから」（没有即将开始的活动时整页是空的）。
  // 页面上一排 これから · 開催済み · すべて 直接切换；すべて = これから（近的在前）接着 開催済み（过去一年，新的在前）。
  // 地址：无 period = すべて；?period=upcoming / past = 对应筛选；旧链接 ?period=all 仍 = すべて。
  const [all, setAll] = useState(() => { const p = params?.get("period"); return !p || p === "all"; });
  const live = useNsEventsLive(query, search, all);
  (require("../../../../rum/content-ready") as typeof import("../../../../rum/content-ready")).useContentReady("/app/events", live.vm && !live.vm.pending?.cards && !live.vm.pending?.head ? live.vm : null);
  // 条件写回地址栏（可分享、返回时还在）；不加历史记录。
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const id = window.setTimeout(() => router.replace(queryUrl(query, search, all), { scroll: false }), 300);
    return () => window.clearTimeout(id);
  }, [query, search, all, router]);
  return <NsEventsView vm={live.vm ?? pendingEvents(query)} loading={!live.vm} live query={query} setQuery={setQuery} search={search} setSearch={setSearch} all={all} setAll={setAll} />;
}

function NsEventsView({ vm, live, loading = false, initialSheet = false, query, setQuery, search, setSearch, all = false, setAll = () => undefined }: { vm: NsEventsVM; live: boolean; loading?: boolean; initialSheet?: boolean; query: EventDiscoverQuery; setQuery: (q: EventDiscoverQuery) => void; search: string; setSearch: (s: string) => void; all?: boolean; setAll?: (all: boolean) => void }) {
  const cardsLoading = loading || vm.pending?.cards;
  const headLoading = loading || vm.pending?.head;
  const followsLoading = loading || vm.pending?.follows;
  const desktopFresh = !headLoading && !followsLoading && !vm.goingCard && !vm.follows.length && (!live || (vm.head.going === 0 && vm.head.attended === 0));
  const cards = cardsLoading ? pendingEvents(query).cards : vm.cards;
  const mobileCards = cardsLoading ? pendingEvents(query).mobileCards : vm.mobileCards;
  const empty = cardsLoading ? null : vm.empty;
  const router = useRouter();
  const { language } = useOrbitLanguage();
  const lang = language as OrbitLanguage;
  const t = useNsText();
  const nav = (href: string) => () => router.push(href);
  const [pop, setPop] = useState<"place" | "theme" | null>(null);
  const [sheet, setSheet] = useState(initialSheet);
  const placeBtn = useRef<HTMLSpanElement>(null);
  const themeBtn = useRef<HTMLSpanElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const set = (patch: Partial<EventDiscoverQuery>) => { if (patch.period) setAll(false); setQuery({ ...query, ...patch }); };
  const past = query.period === "past";
  const showAll = all && query.period === "upcoming";
  /** 时期一排（これから · 開催済み · すべて）：单选。 */
  const pickPeriod = (period: "upcoming" | "past" | "all") => {
    if (period === "all") { setAll(true); setQuery({ ...query, period: "upcoming" }); return; }
    setAll(false); set({ period });
  };
  const PERIOD_TABS: readonly ["upcoming" | "past" | "all", NsText, boolean][] = [
    ["upcoming", { ja: "これから", zh: "即将开始", en: "Upcoming" }, !past && !showAll],
    ["past", { ja: "開催済み", zh: "已结束", en: "Past" }, past],
    ["all", { ja: "すべて", zh: "全部", en: "All" }, showAll],
  ];

  // 「/」= 搜索（设计稿搜索框里的 kbd）；输入框里不接管。
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (e.key !== "/" || e.metaKey || e.ctrlKey || el?.closest("input, textarea, select, [contenteditable]")) return;
      e.preventDefault();
      searchInput.current?.focus();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  // ——— URL で評価：读取（同旧 評価 页的 create + 轮询），完成后进评估结果页 ———
  const [url, setUrl] = useState("");
  const [assessing, setAssessing] = useState(false);
  const [assessNote, setAssessNote] = useState<string | null>(null);
  const assess = async () => {
    if (loading || vm.pending?.assessment) return;
    if (!vm.assessAi) { router.push("/app/events?tab=assess"); return; }
    const value = url.trim();
    if (!/^https?:\/\//u.test(value)) { setAssessNote(t({ ja: "https:// から始まる URL を貼ってください", zh: "请粘贴以 https:// 开头的网址", en: "Paste a link starting with https://" })); return; }
    if (!live || assessing) return;
    const at = assessTranslator(lang);
    setAssessing(true);
    setAssessNote(null);
    const created = await eventsApi.create({ idempotencyKey: newIdempotencyKey(), sourceKind: "url", url: value });
    if (created.ok === false) { setAssessing(false); setAssessNote(created.reason === "rate_limited" ? at("rateLimited") : at("genericError")); return; }
    const done = created.data.status === "reading" ? await pollAssessment(created.data.id, () => undefined) : created.data;
    setAssessing(false);
    if (done?.status === "failed" && done.failureReason === "quota_exceeded") {
      const avail = await eventsApi.availability();
      setAssessNote((avail.ok ? eventAssessmentLimitText(lang, avail.data) : null) ?? at("genericError"));
      return;
    }
    if (done?.status === "failed" && done.failureReason !== "login_required" && done.failureReason !== "not_event_page") { setAssessNote(at("genericError")); return; }
    router.push(`/app/events/assessments/${encodeURIComponent(created.data.id)}`);
  };

  // ——— 卡片 ———
  const monthLabel = (month: number, loading = false) => t({ ja: "{n}月", zh: "{n}月", en: "{month}" }, { n: loading ? "" : month, month: loading ? "" : ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][month - 1] ?? "" });
  const factText = (f: NsEventCard["facts"][number]) => (f.n === null ? null : <>{" "}<b>{f.n}</b>{" "}{t(UNIT[f.unit ?? "people"])}</>);
  const dcard = (c: NsEventCard) => (
    <div key={c.id} className={`card hov ec ${c.past ? "past" : ""}`} {...go(nav(c.href))}>
      <div className="cv" style={cardsLoading ? undefined : nsCoverStyle(c.cover, c.id)}>{cardsLoading ? <NsBone w="100%" h="100%" /> : null}<span className="dtc"><small>{monthLabel(c.month, !!cardsLoading)}</small><b>{cardsLoading ? <NsBone w="1em" h="1em" /> : c.day}</b></span>{c.badge ? <span className={`st ${c.badge.kind === "ended" ? "" : c.badge.kind}`}>{t(c.badge.text)}</span> : null}</div>
      <div className="bd"><b>{cardsLoading ? <NsBone w="85%" h="1em" /> : c.title}</b><span className="w"><I n="clock" />{cardsLoading ? <NsBone w="75%" h="1em" /> : c.when}</span>
        <div className="fx">{cardsLoading ? <NsBone w="80%" h="1em" /> : c.facts.filter((f) => !desktopFresh || (f.icon !== "hand" && f.icon !== "check")).map((f, i) => <span key={i}><I n={f.icon} />{t(f.label)}{factText(f)}</span>)}</div>
        <div className="ft"><span>{c.count !== null ? t({ t: { ja: "参加 {n} 名", zh: "{n} 人参加", en: "{n} going" }, p: { n: c.count } }) : ""}</span><span>{cardsLoading ? <NsBone w="5em" h="1em" /> : c.host ?? ""}</span></div></div>
    </div>
  );
  const mcard = (c: NsEventCard) => (
    <div key={c.id} className="card mw-cover" {...go(nav(c.href))}>
      <div className="cv" style={cardsLoading ? undefined : nsCoverStyle(c.cover, c.id)}>{cardsLoading ? <NsBone w="100%" h="100%" /> : null}<span className="dtc"><small>{monthLabel(c.month, !!cardsLoading)}</small><b>{cardsLoading ? <NsBone w="1em" h="1em" /> : c.day}</b></span>{c.badge ? <span className="st">{t(c.badge.text)}</span> : null}</div>
      <div className="bd"><b>{cardsLoading ? <NsBone w="85%" h="1em" /> : c.title}</b><p className="mw-p s">{cardsLoading ? <NsBone w="75%" h="1em" /> : c.when}</p>
        {c.facts.length ? <p className="mw-p s">{c.facts.map((f, i) => <span key={i} style={{ display: "contents" }}>{i ? " · " : ""}{t(f.label)}{factText(f)}</span>)}</p> : null}
        <div className="mw-line"><span>{c.count !== null ? t({ t: { ja: "参加 {n} 名", zh: "{n} 人参加", en: "{n} going" }, p: { n: c.count } }) : ""}</span><span className="sp" /><span>{cardsLoading ? <NsBone w="5em" h="1em" /> : c.host ?? ""}</span></div></div>
    </div>
  );

  // ——— 工具条文字 ———
  const areaText = query.areas?.length ? query.areas.map((a) => t(NS_AREA_LABEL[a] ?? a)).join(t(NS_LIST_SEP)) : null;
  const themeN = (query.themes?.length ?? 0) + (query.formats?.length ?? 0) + (query.freeOnly ? 1 : 0);
  const emptyLine = past ? NO_PAST : NO_MATCH;

  const desktop = (
    <>
      <div className="phd">
        <div className="r1"><h2>{t({ ja: "イベント", zh: "活动", en: "Events" })}</h2><span className="sp" /></div>
        <div className="r2"><div className="hm"><b className="num" data-ns-loading-key="events-going" data-ns-loading-type="number">{headLoading ? <span style={{ position: "relative" }}><span aria-hidden="true" style={{ visibility: "hidden" }}>00</span><span style={{ position: "absolute", inset: 0, display: "flex" }}><NsBone w="100%" h="100%" r={3} /></span></span> : (desktopFresh ? 0 : vm.head.going)}</b><span className="u">{t({ ja: "件 参加予定", zh: " 场待参加", en: " upcoming" })}</span>{<span className="pill flat" style={{ visibility: !headLoading && (desktopFresh || !vm.head.attended) ? "hidden" : undefined }}><NsCountSkeleton loading={!!headLoading} sample={t({ ja: "参加 {n} 回", zh: "参加过 {n} 次", en: "Attended {n}" }, { n: 0 })}>{t({ t: { ja: "参加 {n} 回", zh: "参加过 {n} 次", en: "Attended {n}" }, p: { n: vm.head.attended } })}</NsCountSkeleton></span>}</div>
          {!desktopFresh && vm.head.next ? <div className="ctx"><span className="lb">{t({ ja: "次", zh: "下一场", en: "Next" })}</span><span><b className="num" style={{ color: "var(--ink)" }}>{vm.head.next.date}</b> {vm.head.next.rest}</span></div> : null}</div>
      </div>
      <div className="ptabs"><span className="seg3" role="tablist"><span className="on" role="tab" aria-selected>{t({ ja: "探す", zh: "发现", en: "Discover" })}</span><span role="tab" aria-selected={false} {...go(nav("/app/events?tab=going"))}>{t({ ja: "参加イベント", zh: "我的活动", en: "My events" })}{<>{" "}<i style={{ visibility: !headLoading && !vm.tabCount ? "hidden" : undefined }}><NsCountSkeleton loading={!!headLoading}>{vm.tabCount}</NsCountSkeleton></i></>}</span><span role="tab" aria-selected={false} {...go(nav("/app/events?tab=assess"))}>{t({ ja: "評価", zh: "评估", en: "Assess" })}</span></span><span className="sp" />
        <div className="tb">
          <TextBox cls="lsrch" icon="search" value={search} onChange={setSearch} placeholder={t({ ja: "イベント名・主催・場所で検索", zh: "按活动名、主办方、地点搜索", en: "Search event, host, place" })} inputRef={searchInput}><kbd>/</kbd></TextBox>
          <span className="srcs">
            {PERIOD_TABS.map(([k, label, on]) => <span key={k} className={on ? "on" : ""} role="button" tabIndex={0} aria-pressed={on} onClick={() => pickPeriod(k)}>{t(label)}</span>)}
            <span ref={placeBtn} className={pop === "place" ? "anc" : undefined} role="button" tabIndex={0} aria-haspopup="menu" aria-expanded={pop === "place"} onClick={() => setPop(pop === "place" ? null : "place")}><I n="pin" />{areaText ? t({ t: { ja: "場所：{v}", zh: "地点：{v}", en: "Place: {v}" }, p: { v: areaText } }) : t({ ja: "場所", zh: "地点", en: "Place" })}</span>
          </span>
          <span ref={themeBtn} className={`fbtn${pop === "theme" ? " anc" : ""}`} role="button" tabIndex={0} aria-expanded={pop === "theme"} onClick={() => setPop(pop === "theme" ? null : "theme")}><I n="sliders" />{themeN ? t({ t: { ja: "テーマ：{n}", zh: "主题：{n}", en: "Theme: {n}" }, p: { n: themeN } }) : t({ ja: "テーマ", zh: "主题", en: "Theme" })}</span>
        </div></div>
      <div className={`grid${desktopFresh ? " em0 ns-x-empty0" : ""}`}>
        <div className="col">
          {empty ? <div className="card ev2-empty ns-x-events"><div className="none2 ev2-w"><I n="search" /><b>{t(empty.widen.length || !past ? NO_MATCH : emptyLine)}</b>{empty.widen.length ? <span>{t({ ja: "条件を広げると、もっと見つかります", zh: "放宽条件，能找到更多", en: "Widen the filters to find more" })}</span> : null}
            {empty.widen.length ? <div className="ev2-widen">{empty.widen.map((w, i) => <div key={i}><I n={w.icon} />{t(w.label)}<em>{t({ t: { ja: "+{n}件", zh: "+{n} 场", en: "+{n}" }, p: { n: w.extra } })}</em><span className="btn3 xs" role="button" tabIndex={0} onClick={() => set(w.patch)}>{t(w.action)}</span></div>)}</div> : null}</div></div>
            : <div className="evgrid">{cards.map(dcard)}{!cardsLoading && vm.recentPast?.cards.length ? <><div className="gdiv"><span>{t({ ja: "最近終わったイベント", zh: "最近结束的活动", en: "Recently ended" })}</span>{vm.recentPast.more ? <a role="button" tabIndex={0} style={{ cursor: "pointer" }} onClick={() => set({ period: "past" })}>{t({ ja: "開催済みをすべて見る", zh: "查看全部已结束", en: "See all past" })}<I n="right" /></a> : null}</div>{vm.recentPast.cards.map(dcard)}</> : null}</div>}
        </div>
        <div className="col">
          {!desktopFresh && vm.prep ? <div className="card hov prep">
            <div className="ch"><b>{t({ ja: "参加予定", zh: "将参加", en: "Going" })}</b><span className="sp" /><Link href="/app/events?tab=going">{t({ t: { ja: "すべて {n}", zh: "全部 {n}", en: "All {n}" }, p: { n: vm.prep.total } })}<I n="right" /></Link></div>
            <div className="evm" {...go(nav(vm.prep.href))}><div className="dt"><small>{monthLabel(vm.prep.month)}</small><b>{vm.prep.day}</b></div><div><b className="t">{vm.prep.title}</b><span>{vm.prep.sub}</span></div></div>
            {vm.prep.checks ? <div className="chk">{vm.prep.checks.map((c) => (
              <div key={t(c.label)} className={c.state || undefined}><i className="mk">{c.state === "d" ? <I n="check" /> : null}</i><span>{t(c.label)}</span>{c.edit ? <Link className="btn3 xs" href={c.edit}><I n="pen" />{t({ ja: "編集", zh: "编辑", en: "Edit" })}</Link> : null}</div>
            ))}</div> : null}
          </div> : null}
          <div className="card assess">
            <div className="ch"><b>{t({ ja: "URL で評価", zh: "用网址评估", en: "Assess a link" })}</b><span className="sp" /></div>
            <div className="in2 ns-srch"><I n="link" /><TextBoxInline value={url} onChange={(v) => { setUrl(v); setAssessNote(null); }} placeholder={t({ ja: "Peatix・connpass の URL を貼る", zh: "粘贴 Peatix、connpass 链接", en: "Paste an event link" })} onEnter={() => void assess()} /><span className="sp" /><span className="btn3 p" role="button" tabIndex={0} style={{ position: "relative" }} onClick={() => void assess()}>{assessing ? t({ ja: "読み取り中", zh: "读取中", en: "Reading" }) : t({ ja: "評価", zh: "评估", en: "Assess" })}</span></div>
            <p>{assessNote ?? t({ ja: "このイベントに行く価値があるか、あなたの目標と参加者の情報から確かめます。", zh: "根据你的目标和参加者信息，判断这场活动值不值得去。", en: "Checks whether this event is worth it, based on your goal and who's attending." })}</p>
          </div>
          {vm.follows.length ? <div className="card">
            <div className="ch"><b>{t({ ja: "フォロー中の主催", zh: "关注的主办方", en: "Hosts you follow" })}</b><span className="sp" />{live ? null : <a>{t({ ja: "すべて見る", zh: "查看全部", en: "See all" })}<I n="right" /></a>}</div>
            {vm.follows.map((o) => <div key={o.key} className="hostf" {...(o.href ? go(nav(o.href)) : {})}><Av cls={`avM ${o.tone}`} t={o.initial} seed={`user:${o.key}`} /><div className="m"><b>{o.name}</b><span>{o.sub}</span></div></div>)}
          </div> : followsLoading ? null : <div className="card ns-x-empty0">
            <div className="ch"><b>{t({ ja: "フォロー中の主催", zh: "关注的主办方", en: "Hosts you follow" })}</b><span className="sp" /></div>
            <p className="em0-note">{t({ ja: "主催をフォローすると、次回の告知がここに出ます", zh: "关注主办方后，下次的预告会出现在这里", en: "Follow hosts to see their next event here" })}</p>
            <div className="em0-smp">{[{ ja: "次回 · 申込受付中", zh: "下一场 · 报名中", en: "Next · open" }, { ja: "次回は未定", zh: "下一场未定", en: "Next TBD" }].map((sub, k) => <div key={k} className="hostf"><span className="avM" /><div className="m"><b>{t({ ja: "主催の名前", zh: "主办方名称", en: "Host name" })}</b><span>{t(sub)}</span></div></div>)}</div>
          </div>}
        </div>
      </div>
      <NsPlaceMenu open={pop === "place"} onClose={() => setPop(null)} anchor={placeBtn} value={query.areas ?? []} onChange={(areas) => set({ areas })} t={t} />
      <NsThemePop open={pop === "theme"} onClose={() => setPop(null)} anchor={themeBtn} query={query} onApply={(patch) => { set(patch); setPop(null); }} live={live} total={vm.total} all={showAll} t={t} />
    </>
  );

  const fresh = vm.follows.length === 0;
  // seed：真实关注的主办方 = user:<主办方 ID>（与电脑版 / App 同一张头像）；示例行不传（按设计稿规则挑）。
  const followRow = (key: string, initial: string, name: string, sub: string, href: string | null, seed?: string) => (
    <div key={key} className="mw-row" {...(href ? go(nav(href)) : {})}><Av cls="avM m" t={initial} {...(seed ? { seed } : {})} /><div className="m"><b>{name}</b><div className="s"><span>{sub}</span></div></div><span className="r"><I n="right" /></span></div>
  );
  const cnt = conditionCount(query, all);
  const mobile = (
    <>
      <div className="mw-top"><h2>{t({ ja: "イベント", zh: "活动", en: "Events" })}</h2></div>
      {vm.goingCard ? <><div className="mw-sec"><b>{t({ ja: "参加予定", zh: "将参加", en: "Going" })}</b><span>{t({ t: { ja: "{n}件", zh: "{n} 场", en: "{n}" }, p: { n: vm.goingCard.count } })}</span><span className="sp" /><Link href="/app/events?tab=going">{t({ ja: "参加イベント", zh: "我的活动", en: "My events" })}<I n="right" /></Link></div>{mcard(vm.goingCard.card)}</> : null}
      <div className="mw-tool"><TextBox cls="lsrch" icon="search" value={search} onChange={setSearch} placeholder={t({ ja: "イベント名・主催・場所で検索", zh: "按活动名、主办方、地点搜索", en: "Search event, host, place" })} /><span className={`ib3${sheet ? " anc" : ""}`} role="button" tabIndex={0} aria-label={t({ ja: "絞り込み", zh: "筛选", en: "Filters" })} onClick={() => setSheet(true)}><I n="sliders" />{cnt ? <span className="n">{cnt}</span> : null}</span></div>
      {/* 时期一排（手机）：直接看得到、点一下就换；搜索时显示「検索結果」标题。 */}
      {search.trim() ? <div className="mw-sec"><b>{t(vm.mobileTitle)}</b></div> : <div className="mw-tabs"><span className="seg3" role="tablist">{PERIOD_TABS.map(([k, label, on]) => <span key={k} className={on ? "on" : ""} role="tab" aria-selected={on} tabIndex={0} onClick={() => pickPeriod(k)}>{t(label)}</span>)}</span></div>}
      {empty ? <div className="card mw-list"><div className="mw-empty"><span className="mw-ic"><I n="search" /></span><b>{t(empty.widen.length || !past ? NO_MATCH : emptyLine)}</b>{empty.widen.length ? <span>{t({ ja: "条件を広げると、もっと見つかります", zh: "放宽条件，能找到更多", en: "Widen the filters to find more" })}</span> : null}</div>
        {empty.widen.map((w, i) => <div key={i} className="mw-row"><span className="mw-ic"><I n={w.icon} /></span><div className="m"><b>{t(w.label)}</b><div className="s"><span>{t({ t: { ja: "+{n}件", zh: "+{n} 场", en: "+{n}" }, p: { n: w.extra } })}</span></div></div><span className="r"><span className="btn3 xs" role="button" tabIndex={0} onClick={() => set(w.patch)}>{t(w.action)}</span></span></div>)}</div>
        : mobileCards.map(mcard)}
      <div className="card"><div className="ch"><b>{t({ ja: "URL で評価", zh: "用网址评估", en: "Assess a link" })}</b><span className="sp" /></div>
        <div className="mw-stack"><div className="mw-inb"><TextBox cls="inp" icon="link" value={url} onChange={(v) => { setUrl(v); setAssessNote(null); }} placeholder={t({ ja: "Peatix・connpass の URL を貼る", zh: "粘贴 Peatix、connpass 链接", en: "Paste an event link" })} onEnter={() => void assess()} /><span className="btnP" role="button" tabIndex={0} onClick={() => void assess()}>{assessing ? t({ ja: "読み取り中", zh: "读取中", en: "Reading" }) : t({ ja: "評価", zh: "评估", en: "Assess" })}</span></div>
          <div className="mw-note"><span>{assessNote ?? t({ ja: "日時・参加費・テーマを読み取り、あなたの予定と目標に照らします。", zh: "读取时间・参加费・主题，对照你的日程和目标。", en: "Reads date, fee and topic, then checks your schedule and goals." })}</span></div></div></div>
      <div className="card mw-list"><div className="ch"><b>{t({ ja: "フォロー中の主催", zh: "关注的主办方", en: "Hosts you follow" })}</b><span className="sp" />{fresh || live ? null : <a>{t({ ja: "すべて見る", zh: "查看全部", en: "See all" })}<I n="right" /></a>}</div>
        {followsLoading ? <div className="mw-row"><NsBone w={36} h={36} r="50%" /><div className="m"><b><NsBone w="8em" h="1em" /></b></div></div> : fresh ? <><div className="mw-note"><span>{t({ ja: "主催をフォローすると、次回の告知がここに出ます", zh: "关注主办方后，下次的预告会出现在这里", en: "Follow hosts to see their next event here" })}</span></div><div className="mw-smp">{followRow("s1", t({ ja: "日", zh: "日", en: "O" }), t({ ja: "主催の名前", zh: "主办方名称", en: "Host name" }), t({ ja: "次回 · 申込受付中", zh: "下一场 · 报名中", en: "Next · open" }), null)}{followRow("s2", "C", t({ ja: "主催の名前", zh: "主办方名称", en: "Host name" }), t({ ja: "次回は未定", zh: "下一场未定", en: "Next TBD" }), null)}</div></>
          : vm.follows.map((o) => followRow(o.key, o.initial, o.name, o.sub, o.href, `user:${o.key}`))}</div>
    </>
  );

  return <NsShell active="calendar" mainStyle={{ "--rcol": "340px" } as CSSProperties} main={desktop} mobile={mobile} mobileOverlay={<NsEventsSheet open={sheet} onClose={() => setSheet(false)} query={query} all={showAll} onApply={(q, nextAll) => { setAll(nextAll); setQuery(q); setSheet(false); }} live={live} total={vm.total} t={t} />} />;
}

/** 电脑 URL 框里的文字（in2 本身是框，透明 input 盖在整个 in2 上，按钮 z-index 在上）。 */
function TextBoxInline({ value, onChange, placeholder, onEnter }: { value: string; onChange: (v: string) => void; placeholder: string; onEnter: () => void }) {
  const text = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => { const box = text.current?.parentElement; if (text.current && box) box.style.setProperty("--ns-srch-x", `${text.current.offsetLeft}px`); });
  return (
    <>
      <span ref={text} style={value ? { color: "var(--ink)", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } : undefined}>{value || placeholder}</span>
      <input className="ns-srch-in" type="url" inputMode="url" aria-label={placeholder} value={value} onChange={(e) => onChange(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) onEnter(); }} />
    </>
  );
}

/** 草稿条件的实时件数（演示数据时 = 视图里的件数）。 */
function useDraftCount(open: boolean, draft: EventDiscoverQuery, live: boolean, total: number, all = false): number {
  const [count, setCount] = useState<number | null>(null);
  const key = JSON.stringify(draft);
  useEffect(() => {
    if (!open || !live) return;
    let alive = true;
    const id = window.setTimeout(() => { void nsEventsMatchCount(draft, all).then((n) => { if (alive) setCount(n); }); }, 150);
    return () => { alive = false; window.clearTimeout(id); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, live, key, all]);
  return live ? count ?? total : total;
}

/** 电脑 · 場所 下拉：.pop 菜单（global-overlays 稿的 .mi 行，选中 = .on），すべて = 不限；可多选（与旧 探す 一致）。 */
function NsPlaceMenu({ open, onClose, anchor, value, onChange, t }: { open: boolean; onClose: () => void; anchor: React.RefObject<HTMLElement | null>; value: readonly EventDiscoverArea[]; onChange: (v: EventDiscoverArea[]) => void; t: T }) {
  const pop = useRef<HTMLDivElement>(null);
  usePlace(open, anchor, pop);
  useDismiss(open, onClose, [pop, anchor]);
  if (!open) return null;
  return (
    <div className="pop" ref={pop} role="menu" style={{ width: 200 }}>
      <div className={`mi${value.length ? "" : " on"}`} role="menuitemcheckbox" aria-checked={!value.length} tabIndex={0} onClick={() => { onChange([]); onClose(); }}><I n="pin" />{t({ ja: "すべて", zh: "全部", en: "All" })}</div>
      {AREAS.map(([k, l]) => <div key={k} className={`mi${value.includes(k) ? " on" : ""}`} role="menuitemcheckbox" aria-checked={value.includes(k)} tabIndex={0} onClick={() => onChange(toggle(value, k))}><I n="pin" />{t(l)}</div>)}
    </div>
  );
}

/** 电脑 · テーマ 弹层：events-detail 稿「探す · テーマ（ポップオーバー）」（.pop.ev2-p-theme）：テーマ / 形式 多选 + 無料のみ；クリア + 「N件を表示」。 */
function NsThemePop({ open, onClose, anchor, query, onApply, live, total, all = false, t }: { open: boolean; onClose: () => void; anchor: React.RefObject<HTMLElement | null>; query: EventDiscoverQuery; onApply: (patch: Partial<EventDiscoverQuery>) => void; live: boolean; total: number; all?: boolean; t: T }) {
  const pop = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState<Pick<EventDiscoverQuery, "themes" | "formats" | "freeOnly">>({});
  useEffect(() => { if (open) setDraft({ themes: query.themes ?? [], formats: query.formats ?? [], freeOnly: Boolean(query.freeOnly) }); }, [open, query]);
  const n = useDraftCount(open, { ...query, ...draft }, live, total, all);
  usePlace(open, anchor, pop);
  useDismiss(open, onClose, [pop, anchor]);
  if (!open) return null;
  const oc = (label: NsText, on: boolean, onClick: () => void, key: string) => <span key={key} className={`ev2-oc ${on ? "on" : ""}`} role="checkbox" aria-checked={on} tabIndex={0} onClick={onClick}>{on ? <I n="check" /> : null}{t(label)}</span>;
  return (
    <div className="pop ev2-p-theme ns-x-events" ref={pop} role="dialog" aria-label={t({ ja: "テーマ", zh: "主题", en: "Theme" })}>
      <div className="mlab">{t({ ja: "テーマ", zh: "主题", en: "Theme" })}</div><div className="ev2-chips">{THEMES.map(([k, l]) => oc(l, Boolean(draft.themes?.includes(k)), () => setDraft({ ...draft, themes: toggle(draft.themes, k) }), k))}</div>
      <div className="sep" /><div className="mlab">{t({ ja: "形式", zh: "形式", en: "Format" })}</div><div className="ev2-chips">{FORMATS.map(([k, l]) => oc(l, Boolean(draft.formats?.includes(k)), () => setDraft({ ...draft, formats: toggle(draft.formats, k) }), k))}</div>
      <div className="sep" /><div className="mi" role="switch" aria-checked={Boolean(draft.freeOnly)} tabIndex={0} onClick={() => setDraft({ ...draft, freeOnly: !draft.freeOnly })}>{t({ ja: "無料のみ", zh: "仅免费", en: "Free only" })}<span className="sp" style={{ flex: 1 }} /><span className={`sw${draft.freeOnly ? " on" : ""}`}><i /></span></div>
      <div className="ev2-pf"><span className="btn3 xs" role="button" tabIndex={0} onClick={() => setDraft({ themes: [], formats: [], freeOnly: false })}>{t({ ja: "クリア", zh: "清除", en: "Clear" })}</span><span className="btn3 xs p" role="button" tabIndex={0} onClick={() => onApply({ themes: draft.themes ?? [], formats: draft.formats ?? [], freeOnly: draft.freeOnly ? true : undefined })}>{t({ t: { ja: "{n}件を表示", zh: "显示{n}场", en: "Show {n}" }, p: { n } })}</span></div>
    </div>
  );
}

/** 手机 · 絞り込み 底部面板（events-mobile 画板 2）：時期 / 場所 / テーマ / 形式；クリア + 「N件を表示」（实时件数）。 */
function NsEventsSheet({ open, onClose, query, all, onApply, live, total, t }: { open: boolean; onClose: () => void; query: EventDiscoverQuery; all: boolean; onApply: (q: EventDiscoverQuery, all: boolean) => void; live: boolean; total: number; t: T }) {
  const [draft, setDraft] = useState<EventDiscoverQuery>(query);
  const [draftAll, setDraftAll] = useState(all);
  useEffect(() => { if (open) { setDraft(query); setDraftAll(all); } }, [open, query, all]);
  const n = useDraftCount(open, draft, live, total, draftAll);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [open, onClose]);
  if (!open) return null;
  const chip = (label: NsText, on: boolean, onClick: () => void, key: string) => <span key={key} className={`mw-chip${on ? " on" : ""}`} role="checkbox" aria-checked={on} tabIndex={0} onClick={onClick}>{t(label)}</span>;
  const group = (label: NsText, chips: ReactNode) => <div className="fld"><label>{t(label)}</label><div className="mw-choice">{chips}</div></div>;
  const period = draft.period ?? "upcoming";
  return (
    <>
      <div className="mw-ovl" onClick={onClose} />
      <div className="mw-sheet" role="dialog" aria-label={t({ ja: "絞り込み", zh: "筛选", en: "Filters" })}><span className="gr" /><div className="sh"><b>{t({ ja: "絞り込み", zh: "筛选", en: "Filters" })}</b><span className="sp" /><span className="ib3 xs" role="button" tabIndex={0} aria-label="×" onClick={onClose}><I n="x" /></span></div>
        {group({ ja: "時期", zh: "时间", en: "Timing" }, PERIODS.map(([k, l]) => chip(l, period === k && !(k === "upcoming" && draftAll), () => { setDraftAll(false); setDraft({ ...draft, period: k }); }, k)))}
        {group({ ja: "場所", zh: "地点", en: "Place" }, [chip({ ja: "すべて", zh: "全部", en: "All" }, !draft.areas?.length, () => setDraft({ ...draft, areas: [] }), "all"), ...AREAS.map(([k, l]) => chip(l, Boolean(draft.areas?.includes(k)), () => setDraft({ ...draft, areas: toggle(draft.areas, k) }), k))])}
        {group({ ja: "テーマ", zh: "主题", en: "Theme" }, THEMES.map(([k, l]) => chip(l, Boolean(draft.themes?.includes(k)), () => setDraft({ ...draft, themes: toggle(draft.themes, k) }), k)))}
        {group({ ja: "形式", zh: "形式", en: "Format" }, FORMATS.map(([k, l]) => chip(l, Boolean(draft.formats?.includes(k)), () => setDraft({ ...draft, formats: toggle(draft.formats, k) }), k)))}
        <div className="mw-btns w" style={{ marginTop: 4 }}><span className="btnS" role="button" tabIndex={0} onClick={() => { setDraftAll(live); setDraft({ ...NS_EVENTS_DEFAULT_QUERY, areas: [], themes: [], formats: [] }); }}>{t({ ja: "クリア", zh: "清除", en: "Clear" })}</span><span className="btnP" role="button" tabIndex={0} onClick={() => onApply(draft, draftAll)}>{t({ t: { ja: "{n}件を表示", zh: "显示{n}场", en: "Show {n}" }, p: { n } })}</span></div>
      </div>
    </>
  );
}

function pendingEvents(query: EventDiscoverQuery): NsEventsVM {
  const cards: NsEventCard[] = Array.from({ length: 3 }, (_, i): NsEventCard => ({ id: `ns-loading:${i}`, href: "/app/events", cover: null, month: 0, day: 0, title: "", when: "", badge: null, facts: [], count: null, host: null, past: query.period === "past" }));
  return { head: { going: 0, attended: 0, next: null }, tabCount: 0, query, total: 0, cards, mobileCards: cards, recentPast: null, empty: null, goingCard: null, mobileTitle: "", prep: null, follows: [], assessAi: false };
}

export function NsEventsLoading() {
  const params = useSearchParams();
  const query = queryFrom(params ? new URLSearchParams(params.toString()) : null);
  // 12-02 用户定：占位与加载完成后的默认时期一致，避免先亮これから再切到すべて。
  const period = params?.get("period");
  return <NsEventsView vm={pendingEvents(query)} live loading all={!period || period === "all"} query={query} setQuery={() => undefined} search={params?.get("q") ?? ""} setSearch={() => undefined} />;
}
