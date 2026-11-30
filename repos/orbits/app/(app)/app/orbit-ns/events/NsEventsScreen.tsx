"use client";

// イベント一级页 · 探す · 新风格（NSW3 P3）。DOM 与类名逐段照抄设计稿：
//   电脑 docs/designs/redesign-2026-10/new-style/ja-web-desktop_2026-11-29/events-new-style-proposal.html 的 html / card
//   手机 docs/designs/redesign-2026-10/new-style/ja-web-mobile_2026-11-30/events-mobile.html 的 page(fresh) / sheetPage()
//   未在一级稿画出的状态照 events-detail 稿（電脑「探す · テーマ（ポップオーバー）」「探す · 該当なし」/ 手机同名画板）。
// 参加イベント / 評価 11-30 起是二级页（NSW4）：页签与入口跳到旧页面（/app/events?tab=going|assess，ns-routes nsKeepsOld）。
// 改结构前先改设计稿；样式全部来自 orbit-ns/kit（不在这里写样式）。
import "../kit/ns-ext-events.css";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

import type { EventDiscoverArea, EventDiscoverFormat, EventDiscoverPeriod, EventDiscoverQuery, EventDiscoverTheme } from "../../../../../shared/contract/event-discover";
import type { OrbitLanguage } from "../../../../../shared/contract/language";
import { useOrbitLanguage } from "../../orbit-language-context";
import { eventAssessmentLimitText } from "../../orbit-2026/copy/ai-monthly-limit";
import { translator as assessTranslator } from "../../orbit-2026/events/AssessmentDetail";
import { eventsApi, newIdempotencyKey, pollAssessment } from "../../orbit-2026/events/events-api";
import { NsShell } from "../NsShell";
import { I, useNsT, type NsDict } from "../ns-ui";
import DICT from "../kit/i18n/events-new-style-proposal.json";
import { useDismiss, usePlace } from "../network/NsNetworkFilters";
import { NS_EVENTS_DEFAULT_QUERY, nsEventsMatchCount, useNsEventsLive } from "./events-live";
import type { NsEventCard, NsEventsVM, NsMsg } from "./events-vm";

/** 设计稿三语词典里没有的词（手机稿 / events-detail 稿 / 真实数据的模板）。键 = 日文原文（{x} 为参数）。 */
const EXTRA: NsDict = {
  "参加 {n} 回": { zh: "参加过 {n} 次", en: "Attended {n}" },
  "参加 {n} 名": { zh: "{n} 人参加", en: "{n} going" },
  "すべて {n}": { zh: "全部 {n}", en: "All {n}" },
  "{n}件": { zh: "{n} 场", en: "{n}" },
  "{n}月": { zh: "{n}月", en: "{n}" },
  "+{n}件": { zh: "+{n} 场", en: "+{n}" },
  "{n}件を表示": { zh: "显示{n}场", en: "Show {n}" },
  "場所：{v}": { zh: "地点：{v}", en: "Place: {v}" },
  "テーマ：{n}": { zh: "主题：{n}", en: "Theme: {n}" },
  すべて: { zh: "全部", en: "All" },
  知り合い: { zh: "认识的人", en: "You know" },
  テーマが近い: { zh: "主题相近", en: "Related topic" },
  社: { zh: "家", en: "" },
  検索結果: { zh: "搜索结果", en: "Results" },
  絞り込み: { zh: "筛选", en: "Filter" },
  クリア: { zh: "清除", en: "Clear" },
  時期: { zh: "时间", en: "When" },
  場所: { zh: "地点", en: "Where" },
  形式: { zh: "活动形式", en: "Format" },
  無料のみ: { zh: "仅免费", en: "Free only" },
  変更: { zh: "更改", en: "Change" },
  追加: { zh: "添加", en: "Add" },
  "期間を「{v}」に": { zh: "时间改为「{v}」", en: "Change period to \"{v}\"" },
  "場所に「{v}」を追加": { zh: "地点加上「{v}」", en: "Add \"{v}\" to places" },
  "テーマに「{v}」を追加": { zh: "主题加上「{v}」", en: "Add \"{v}\" to themes" },
  該当するイベントはありません: { zh: "没有符合条件的活动", en: "No matching events" },
  "条件を広げると、もっと見つかります": { zh: "放宽条件，能找到更多", en: "Widen the filters to find more" },
  過去1年に終わったイベントはありません: { zh: "过去一年没有已结束的活动", en: "No events ended in the past year" },
  "席とおすすめ（開始 1 時間前に公開）": { zh: "座位和推荐（开始前 1 小时公开）", en: "Seats & picks (shown 1 hour before)" },
  "日時・参加費・テーマを読み取り、あなたの予定と目標に照らします。": { zh: "读取时间、费用和主题，对照你的日程和目标。", en: "Reads the date, fee and theme, and checks them against your schedule and goals." },
  "主催をフォローすると、次回の告知がここに出ます": { zh: "关注主办方后，下一场的通知会出现在这里", en: "Follow an organizer to see their next event here" },
  主催の名前: { zh: "主办方名称", en: "Organizer name" },
  "次回 · 申込受付中": { zh: "下一场 · 报名中", en: "Next · Open" },
  次回は未定: { zh: "下一场未定", en: "Next: TBD" },
  読み取り中: { zh: "读取中", en: "Reading" },
  "https:// から始まる URL を貼ってください": { zh: "请粘贴以 https:// 开头的网址", en: "Paste a link starting with https://" },
};

type T = (m: NsMsg) => string;
const PERIODS: readonly [EventDiscoverPeriod, string][] = [["upcoming", "これから"], ["this_week", "今週"], ["this_month", "今月"], ["next_month", "来月"], ["past", "開催済み"]];
const AREAS: readonly [EventDiscoverArea, string][] = [["tokyo", "東京"], ["osaka", "大阪"], ["nagoya", "名古屋"], ["online", "オンライン"]];
const THEMES: readonly [EventDiscoverTheme, string][] = [["funding", "資金調達"], ["saas", "SaaS"], ["manufacturing_dx", "製造業 DX"], ["hiring", "採用"], ["management", "経営管理"], ["networking", "ネットワーキング"], ["ipo", "IPO 準備"], ["global", "海外展開"]];
const FORMATS: readonly [EventDiscoverFormat, string][] = [["speakers", "登壇あり"], ["networking", "交流会"], ["small", "少人数（〜30名）"]];
/** 选项文字沿用产品 eventsJourney 文案（设计稿说明：「文案照产品 eventsJourney」）。 */
const OPTION_DICT: NsDict = {
  今週: { zh: "本周", en: "This week" }, 今月: { zh: "本月", en: "This month" }, 来月: { zh: "下月", en: "Next month" },
  東京: { zh: "东京", en: "Tokyo" }, 大阪: { zh: "大阪市", en: "Osaka" }, 名古屋: { zh: "名古屋市", en: "Nagoya" }, オンライン: { zh: "线上", en: "Online" },
  資金調達: { zh: "融资", en: "Fundraising" }, SaaS: { zh: "SaaS", en: "SaaS tools" }, "製造業 DX": { zh: "制造业 DX", en: "Manufacturing DX" }, 採用: { zh: "招聘", en: "Hiring" },
  経営管理: { zh: "经营管理", en: "Management" }, ネットワーキング: { zh: "交流", en: "Networking" }, "IPO 準備": { zh: "IPO 准备", en: "IPO prep" }, 海外展開: { zh: "海外拓展", en: "Going global" },
  登壇あり: { zh: "有演讲", en: "Talks" }, 交流会: { zh: "交流活动", en: "Networking" }, "少人数（〜30名）": { zh: "小规模（30人以内）", en: "Small (≤30)" },
};

const go = (fn: () => void) => ({ role: "button" as const, tabIndex: 0, style: { cursor: "pointer" } as CSSProperties, onClick: fn, onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter") fn(); } });
const toggle = <V,>(list: readonly V[] | undefined, v: V): V[] => ((list ?? []).includes(v) ? (list ?? []).filter((x) => x !== v) : [...(list ?? []), v]);
/** 条件个数（手机「絞り込み」按钮上的数字）。 */
const conditionCount = (q: EventDiscoverQuery) => (q.period && q.period !== "upcoming" ? 1 : 0) + (q.areas?.length ?? 0) + (q.themes?.length ?? 0) + (q.formats?.length ?? 0) + (q.freeOnly ? 1 : 0);

// ——— URL ⇄ 条件（可分享；与旧 探す 同参数名）———
function queryFrom(params: URLSearchParams | null): EventDiscoverQuery {
  const pick = <V extends string>(key: string, allowed: readonly [V, string][]) => (params?.get(key) ?? "").split(",").filter((v): v is V => allowed.some(([k]) => k === v));
  const period = params?.get("period");
  return {
    ...NS_EVENTS_DEFAULT_QUERY,
    ...(period && PERIODS.some(([k]) => k === period) ? { period: period as EventDiscoverPeriod } : {}),
    areas: pick("areas", AREAS), themes: pick("themes", THEMES), formats: pick("formats", FORMATS),
    ...(params?.get("freeOnly") === "1" ? { freeOnly: true } : {}),
  };
}
function queryUrl(q: EventDiscoverQuery, search: string): string {
  const p = new URLSearchParams();
  if (q.period && q.period !== "upcoming") p.set("period", q.period);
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
  if (fixture) return <NsEventsView vm={fixture} live={false} initialSheet={sheetOpen} query={fixture.query} setQuery={() => undefined} search="" setSearch={() => undefined} />;
  return <NsEventsLiveScreen />;
}

function NsEventsLiveScreen() {
  const params = useSearchParams();
  const router = useRouter();
  const [query, setQuery] = useState<EventDiscoverQuery>(() => queryFrom(params ? new URLSearchParams(params.toString()) : null));
  const [search, setSearch] = useState(() => params?.get("q") ?? "");
  const live = useNsEventsLive(query, search);
  // 条件写回地址栏（可分享、返回时还在）；不加历史记录。
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const id = window.setTimeout(() => router.replace(queryUrl(query, search), { scroll: false }), 300);
    return () => window.clearTimeout(id);
  }, [query, search, router]);
  // 读取中：外壳照常，主区先空（骨架屏属 NSW4 全局状态稿，接入前不画近似骨架）——同人脈 / ホーム。
  if (!live.vm) return <NsShell active="calendar" mainStyle={{ "--rcol": "340px" } as CSSProperties} main={null} mobile={null} />;
  return <NsEventsView vm={live.vm} live query={query} setQuery={setQuery} search={search} setSearch={setSearch} />;
}

function NsEventsView({ vm, live, initialSheet = false, query, setQuery, search, setSearch }: { vm: NsEventsVM; live: boolean; initialSheet?: boolean; query: EventDiscoverQuery; setQuery: (q: EventDiscoverQuery) => void; search: string; setSearch: (s: string) => void }) {
  const router = useRouter();
  const { language } = useOrbitLanguage();
  const lang = language as OrbitLanguage;
  const t0 = useNsT(DICT as NsDict, EXTRA, OPTION_DICT);
  const t: T = (m) => (typeof m === "string" ? t0(m) : "j" in m ? m.j.map(t).join(" · ") : Object.entries(m.p).reduce((s, [k, v]) => s.split(`{${k}}`).join(String(v)), t0(m.k)));
  const nav = (href: string) => () => router.push(href);
  const [pop, setPop] = useState<"place" | "theme" | null>(null);
  const [sheet, setSheet] = useState(initialSheet);
  const placeBtn = useRef<HTMLSpanElement>(null);
  const themeBtn = useRef<HTMLSpanElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const set = (patch: Partial<EventDiscoverQuery>) => setQuery({ ...query, ...patch });
  const past = query.period === "past";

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
    if (!vm.assessAi) { router.push("/app/events?tab=assess"); return; }
    const value = url.trim();
    if (!/^https?:\/\//u.test(value)) { setAssessNote(t("https:// から始まる URL を貼ってください")); return; }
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
  const factText = (f: NsEventCard["facts"][number]) => (f.n === null ? null : <>{" "}<b>{f.n}</b>{" "}{t(f.unit ?? "人")}</>);
  const dcard = (c: NsEventCard) => (
    <div key={c.id} className={`card hov ec ${c.past ? "past" : ""}`} {...go(nav(c.href))}>
      <div className="cv" style={c.cover ? { backgroundImage: `url('${c.cover}')` } : undefined}><span className="dtc"><small>{t({ k: "{n}月", p: { n: c.month } })}</small><b>{c.day}</b></span>{c.badge ? <span className={`st ${c.badge.kind === "ended" ? "" : c.badge.kind}`}>{t(c.badge.text)}</span> : null}</div>
      <div className="bd"><b>{c.title}</b><span className="w"><I n="clock" />{c.when}</span>
        <div className="fx">{c.facts.map((f, i) => <span key={i}><I n={f.icon} />{t(f.label)}{factText(f)}</span>)}</div>
        <div className="ft"><span>{c.count !== null ? t({ k: "参加 {n} 名", p: { n: c.count } }) : ""}</span><span>{c.host ?? ""}</span></div></div>
    </div>
  );
  const mcard = (c: NsEventCard) => (
    <div key={c.id} className="card mw-cover" {...go(nav(c.href))}>
      <div className="cv" style={c.cover ? { backgroundImage: `url('${c.cover}')` } : undefined}><span className="dtc"><small>{t({ k: "{n}月", p: { n: c.month } })}</small><b>{c.day}</b></span>{c.badge ? <span className="st">{t(c.badge.text)}</span> : null}</div>
      <div className="bd"><b>{c.title}</b><p className="mw-p s">{c.when}</p>
        {c.facts.length ? <p className="mw-p s">{c.facts.map((f, i) => <span key={i} style={{ display: "contents" }}>{i ? " · " : ""}{t(f.label)}{factText(f)}</span>)}</p> : null}
        <div className="mw-line"><span>{c.count !== null ? t({ k: "参加 {n} 名", p: { n: c.count } }) : ""}</span><span className="sp" /><span>{c.host ?? ""}</span></div></div>
    </div>
  );

  // ——— 工具条文字 ———
  const areaText = query.areas?.length ? query.areas.map((a) => t(AREAS.find(([k]) => k === a)?.[1] ?? a)).join("・") : null;
  const themeN = (query.themes?.length ?? 0) + (query.formats?.length ?? 0) + (query.freeOnly ? 1 : 0);
  const emptyLine = past ? "過去1年に終わったイベントはありません" : "該当するイベントはありません";

  const desktop = (
    <>
      <div className="phd">
        <div className="r1"><h2>{t("イベント")}</h2><span className="sp" /></div>
        <div className="r2"><div className="hm"><b className="num">{vm.head.going}</b><span className="u">{t("件 参加予定")}</span>{vm.head.attended ? <span className="pill flat">{t({ k: "参加 {n} 回", p: { n: vm.head.attended } })}</span> : null}</div>
          {vm.head.next ? <div className="ctx"><span className="lb">{t("次")}</span><span><b className="num" style={{ color: "var(--ink)" }}>{vm.head.next.date}</b> {vm.head.next.rest}</span></div> : null}</div>
      </div>
      <div className="ptabs"><span className="seg3" role="tablist"><span className="on" role="tab" aria-selected>{t("探す")}</span><span role="tab" aria-selected={false} {...go(nav("/app/events?tab=going"))}>{t("参加イベント")}{vm.tabCount ? <>{" "}<i>{vm.tabCount}</i></> : null}</span><span role="tab" aria-selected={false} {...go(nav("/app/events?tab=assess"))}>{t("評価")}</span></span><span className="sp" />
        <div className="tb">
          <TextBox cls="lsrch" icon="search" value={search} onChange={setSearch} placeholder={t("イベント名・主催・場所で検索")} inputRef={searchInput}><kbd>/</kbd></TextBox>
          <span className="srcs">
            <span className={past ? "" : "on"} role="button" tabIndex={0} onClick={() => set({ period: "upcoming" })}>{t("これから")}</span>
            <span className={past ? "on" : ""} role="button" tabIndex={0} onClick={() => set({ period: "past" })}>{t("開催済み")}</span>
            <span ref={placeBtn} className={pop === "place" ? "anc" : undefined} role="button" tabIndex={0} aria-haspopup="menu" aria-expanded={pop === "place"} onClick={() => setPop(pop === "place" ? null : "place")}><I n="pin" />{areaText ? t({ k: "場所：{v}", p: { v: areaText } }) : t("場所：すべて")}</span>
          </span>
          <span ref={themeBtn} className={`fbtn${pop === "theme" ? " anc" : ""}`} role="button" tabIndex={0} aria-expanded={pop === "theme"} onClick={() => setPop(pop === "theme" ? null : "theme")}><I n="sliders" />{themeN ? t({ k: "テーマ：{n}", p: { n: themeN } }) : t("テーマ")}</span>
        </div></div>
      <div className="grid">
        <div className="col">
          {vm.empty ? <div className="card ev2-empty ns-x-events"><div className="none2 ev2-w"><I n="search" /><b>{t(vm.empty.widen.length || !past ? "該当するイベントはありません" : emptyLine)}</b>{vm.empty.widen.length ? <span>{t("条件を広げると、もっと見つかります")}</span> : null}
            {vm.empty.widen.length ? <div className="ev2-widen">{vm.empty.widen.map((w, i) => <div key={i}><I n={w.icon} />{t(w.label)}<em>{t({ k: "+{n}件", p: { n: w.extra } })}</em><span className="btn3 xs" role="button" tabIndex={0} onClick={() => set(w.patch)}>{t(w.action)}</span></div>)}</div> : null}</div></div>
            : <div className="evgrid">{vm.cards.map(dcard)}{vm.recentPast?.cards.length ? <><div className="gdiv"><span>{t("最近終わったイベント")}</span>{vm.recentPast.more ? <a role="button" tabIndex={0} style={{ cursor: "pointer" }} onClick={() => set({ period: "past" })}>{t("開催済みをすべて見る")}<I n="right" /></a> : null}</div>{vm.recentPast.cards.map(dcard)}</> : null}</div>}
        </div>
        <div className="col">
          {vm.prep ? <div className="card hov prep">
            <div className="ch"><b>{t("参加予定")}</b><span className="sp" /><Link href="/app/events?tab=going">{t({ k: "すべて {n}", p: { n: vm.prep.total } })}<I n="right" /></Link></div>
            <div className="evm" {...go(nav(vm.prep.href))}><div className="dt"><small>{t({ k: "{n}月", p: { n: vm.prep.month } })}</small><b>{vm.prep.day}</b></div><div><b className="t">{vm.prep.title}</b><span>{vm.prep.sub}</span></div></div>
            {vm.prep.checks ? <div className="chk">{vm.prep.checks.map((c) => (
              <div key={String(c.label)} className={c.state || undefined}><i className="mk">{c.state === "d" ? <I n="check" /> : null}</i><span>{t(c.label)}</span>{c.edit ? <Link className="btn3 xs" href={c.edit}><I n="pen" />{t("編集")}</Link> : null}</div>
            ))}</div> : null}
          </div> : null}
          <div className="card assess">
            <div className="ch"><b>{t("URL で評価")}</b><span className="sp" /></div>
            <div className="in2 ns-srch"><I n="link" /><TextBoxInline value={url} onChange={(v) => { setUrl(v); setAssessNote(null); }} placeholder={t("Peatix・connpass の URL を貼る")} onEnter={() => void assess()} /><span className="sp" /><span className="btn3 p" role="button" tabIndex={0} style={{ position: "relative" }} onClick={() => void assess()}>{assessing ? t("読み取り中") : t("評価")}</span></div>
            <p>{assessNote ?? t("このイベントに行く価値があるか、あなたの目標と参加者の情報から確かめます。")}</p>
          </div>
          {vm.follows.length ? <div className="card">
            <div className="ch"><b>{t("フォロー中の主催")}</b><span className="sp" />{live ? null : <a>{t("すべて見る")}<I n="right" /></a>}</div>
            {vm.follows.map((o) => <div key={o.key} className="hostf" {...(o.href ? go(nav(o.href)) : {})}><span className={`avM ${o.tone}`}>{o.initial}</span><div className="m"><b>{o.name}</b><span>{o.sub}</span></div></div>)}
          </div> : null}
        </div>
      </div>
      <NsPlaceMenu open={pop === "place"} onClose={() => setPop(null)} anchor={placeBtn} value={query.areas ?? []} onChange={(areas) => set({ areas })} t={t} />
      <NsThemePop open={pop === "theme"} onClose={() => setPop(null)} anchor={themeBtn} query={query} onApply={(patch) => { set(patch); setPop(null); }} live={live} total={vm.total} t={t} />
    </>
  );

  const fresh = vm.follows.length === 0;
  const followRow = (key: string, initial: string, name: string, sub: string, href: string | null) => (
    <div key={key} className="mw-row" {...(href ? go(nav(href)) : {})}><span className="avM m">{initial}</span><div className="m"><b>{name}</b><div className="s"><span>{sub}</span></div></div><span className="r"><I n="right" /></span></div>
  );
  const cnt = conditionCount(query);
  const mobile = (
    <>
      <div className="mw-top"><h2>{t("イベント")}</h2></div>
      {vm.goingCard ? <><div className="mw-sec"><b>{t("参加予定")}</b><span>{t({ k: "{n}件", p: { n: vm.goingCard.count } })}</span><span className="sp" /><Link href="/app/events?tab=going">{t("参加イベント")}<I n="right" /></Link></div>{mcard(vm.goingCard.card)}</> : null}
      <div className="mw-tool"><TextBox cls="lsrch" icon="search" value={search} onChange={setSearch} placeholder={t("イベント名・主催・場所で検索")} /><span className={`ib3${sheet ? " anc" : ""}`} role="button" tabIndex={0} aria-label={t("絞り込み")} onClick={() => setSheet(true)}><I n="sliders" />{cnt ? <span className="n">{cnt}</span> : null}</span></div>
      <div className="mw-sec"><b>{t(vm.mobileTitle)}</b></div>
      {vm.empty ? <div className="card mw-list"><div className="mw-empty"><span className="mw-ic"><I n="search" /></span><b>{t(vm.empty.widen.length || !past ? "該当するイベントはありません" : emptyLine)}</b>{vm.empty.widen.length ? <span>{t("条件を広げると、もっと見つかります")}</span> : null}</div>
        {vm.empty.widen.map((w, i) => <div key={i} className="mw-row"><span className="mw-ic"><I n={w.icon} /></span><div className="m"><b>{t(w.label)}</b><div className="s"><span>{t({ k: "+{n}件", p: { n: w.extra } })}</span></div></div><span className="r"><span className="btn3 xs" role="button" tabIndex={0} onClick={() => set(w.patch)}>{t(w.action)}</span></span></div>)}</div>
        : vm.mobileCards.map(mcard)}
      <div className="card"><div className="ch"><b>{t("URL で評価")}</b><span className="sp" /></div>
        <div className="mw-stack"><div className="mw-inb"><TextBox cls="inp" icon="link" value={url} onChange={(v) => { setUrl(v); setAssessNote(null); }} placeholder={t("Peatix・connpass の URL を貼る")} onEnter={() => void assess()} /><span className="btnP" role="button" tabIndex={0} onClick={() => void assess()}>{assessing ? t("読み取り中") : t("評価")}</span></div>
          <div className="mw-note"><span>{assessNote ?? t("日時・参加費・テーマを読み取り、あなたの予定と目標に照らします。")}</span></div></div></div>
      <div className="card mw-list"><div className="ch"><b>{t("フォロー中の主催")}</b><span className="sp" />{fresh || live ? null : <a>{t("すべて見る")}<I n="right" /></a>}</div>
        {fresh ? <><div className="mw-note"><span>{t("主催をフォローすると、次回の告知がここに出ます")}</span></div><div className="mw-smp">{followRow("s1", "日", t("主催の名前"), t("次回 · 申込受付中"), null)}{followRow("s2", "C", t("主催の名前"), t("次回は未定"), null)}</div></>
          : vm.follows.map((o) => followRow(o.key, o.initial, o.name, o.sub, o.href))}</div>
    </>
  );

  return <NsShell active="calendar" mainStyle={{ "--rcol": "340px" } as CSSProperties} main={desktop} mobile={mobile} mobileOverlay={<NsEventsSheet open={sheet} onClose={() => setSheet(false)} query={query} onApply={(q) => { setQuery(q); setSheet(false); }} live={live} total={vm.total} t={t} />} />;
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
function useDraftCount(open: boolean, draft: EventDiscoverQuery, live: boolean, total: number): number {
  const [count, setCount] = useState<number | null>(null);
  const key = JSON.stringify(draft);
  useEffect(() => {
    if (!open || !live) return;
    let alive = true;
    const id = window.setTimeout(() => { void nsEventsMatchCount(draft).then((n) => { if (alive) setCount(n); }); }, 150);
    return () => { alive = false; window.clearTimeout(id); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, live, key]);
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
      <div className={`mi${value.length ? "" : " on"}`} role="menuitemcheckbox" aria-checked={!value.length} tabIndex={0} onClick={() => { onChange([]); onClose(); }}><I n="pin" />{t("すべて")}</div>
      {AREAS.map(([k, l]) => <div key={k} className={`mi${value.includes(k) ? " on" : ""}`} role="menuitemcheckbox" aria-checked={value.includes(k)} tabIndex={0} onClick={() => onChange(toggle(value, k))}><I n="pin" />{t(l)}</div>)}
    </div>
  );
}

/** 电脑 · テーマ 弹层：events-detail 稿「探す · テーマ（ポップオーバー）」（.pop.ev2-p-theme）：テーマ / 形式 多选 + 無料のみ；クリア + 「N件を表示」。 */
function NsThemePop({ open, onClose, anchor, query, onApply, live, total, t }: { open: boolean; onClose: () => void; anchor: React.RefObject<HTMLElement | null>; query: EventDiscoverQuery; onApply: (patch: Partial<EventDiscoverQuery>) => void; live: boolean; total: number; t: T }) {
  const pop = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState<Pick<EventDiscoverQuery, "themes" | "formats" | "freeOnly">>({});
  useEffect(() => { if (open) setDraft({ themes: query.themes ?? [], formats: query.formats ?? [], freeOnly: Boolean(query.freeOnly) }); }, [open, query]);
  const n = useDraftCount(open, { ...query, ...draft }, live, total);
  usePlace(open, anchor, pop);
  useDismiss(open, onClose, [pop, anchor]);
  if (!open) return null;
  const oc = (label: string, on: boolean, onClick: () => void, key: string) => <span key={key} className={`ev2-oc ${on ? "on" : ""}`} role="checkbox" aria-checked={on} tabIndex={0} onClick={onClick}>{on ? <I n="check" /> : null}{t(label)}</span>;
  return (
    <div className="pop ev2-p-theme ns-x-events" ref={pop} role="dialog" aria-label={t("テーマ")}>
      <div className="mlab">{t("テーマ")}</div><div className="ev2-chips">{THEMES.map(([k, l]) => oc(l, Boolean(draft.themes?.includes(k)), () => setDraft({ ...draft, themes: toggle(draft.themes, k) }), k))}</div>
      <div className="sep" /><div className="mlab">{t("形式")}</div><div className="ev2-chips">{FORMATS.map(([k, l]) => oc(l, Boolean(draft.formats?.includes(k)), () => setDraft({ ...draft, formats: toggle(draft.formats, k) }), k))}</div>
      <div className="sep" /><div className="mi" role="switch" aria-checked={Boolean(draft.freeOnly)} tabIndex={0} onClick={() => setDraft({ ...draft, freeOnly: !draft.freeOnly })}>{t("無料のみ")}<span className="sp" style={{ flex: 1 }} /><span className={`sw${draft.freeOnly ? " on" : ""}`}><i /></span></div>
      <div className="ev2-pf"><span className="btn3 xs" role="button" tabIndex={0} onClick={() => setDraft({ themes: [], formats: [], freeOnly: false })}>{t("クリア")}</span><span className="btn3 xs p" role="button" tabIndex={0} onClick={() => onApply({ themes: draft.themes ?? [], formats: draft.formats ?? [], freeOnly: draft.freeOnly ? true : undefined })}>{t({ k: "{n}件を表示", p: { n } })}</span></div>
    </div>
  );
}

/** 手机 · 絞り込み 底部面板（events-mobile 画板 2）：時期 / 場所 / テーマ / 形式；クリア + 「N件を表示」（实时件数）。 */
function NsEventsSheet({ open, onClose, query, onApply, live, total, t }: { open: boolean; onClose: () => void; query: EventDiscoverQuery; onApply: (q: EventDiscoverQuery) => void; live: boolean; total: number; t: T }) {
  const [draft, setDraft] = useState<EventDiscoverQuery>(query);
  useEffect(() => { if (open) setDraft(query); }, [open, query]);
  const n = useDraftCount(open, draft, live, total);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [open, onClose]);
  if (!open) return null;
  const chip = (label: string, on: boolean, onClick: () => void, key: string) => <span key={key} className={`mw-chip${on ? " on" : ""}`} role="checkbox" aria-checked={on} tabIndex={0} onClick={onClick}>{t(label)}</span>;
  const group = (label: string, chips: ReactNode) => <div className="fld"><label>{t(label)}</label><div className="mw-choice">{chips}</div></div>;
  const period = draft.period ?? "upcoming";
  return (
    <>
      <div className="mw-ovl" onClick={onClose} />
      <div className="mw-sheet" role="dialog" aria-label={t("絞り込み")}><span className="gr" /><div className="sh"><b>{t("絞り込み")}</b><span className="sp" /><span className="ib3 xs" role="button" tabIndex={0} aria-label="×" onClick={onClose}><I n="x" /></span></div>
        {group("時期", PERIODS.map(([k, l]) => chip(l, period === k, () => setDraft({ ...draft, period: k }), k)))}
        {group("場所", [chip("すべて", !draft.areas?.length, () => setDraft({ ...draft, areas: [] }), "all"), ...AREAS.map(([k, l]) => chip(l, Boolean(draft.areas?.includes(k)), () => setDraft({ ...draft, areas: toggle(draft.areas, k) }), k))])}
        {group("テーマ", THEMES.map(([k, l]) => chip(l, Boolean(draft.themes?.includes(k)), () => setDraft({ ...draft, themes: toggle(draft.themes, k) }), k)))}
        {group("形式", FORMATS.map(([k, l]) => chip(l, Boolean(draft.formats?.includes(k)), () => setDraft({ ...draft, formats: toggle(draft.formats, k) }), k)))}
        <div className="mw-btns w" style={{ marginTop: 4 }}><span className="btnS" role="button" tabIndex={0} onClick={() => setDraft({ ...NS_EVENTS_DEFAULT_QUERY, areas: [], themes: [], formats: [] })}>{t("クリア")}</span><span className="btnP" role="button" tabIndex={0} onClick={() => onApply(draft)}>{t({ k: "{n}件を表示", p: { n } })}</span></div>
      </div>
    </>
  );
}
