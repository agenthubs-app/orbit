"use client";

// イベント新风格页（探す）← 现有接口（WEB-1TO1-PLAN §10 P3「接现有数据」）。只读现有接口，不另起数据；读取走首页同一个
// useHomeResource（按路径共享、SWR、写后刷新）——默认条件的 discover 路径与ホーム相同，两页共用一份缓存：
//   /api/events/discover（条件随页面）· /api/events/mine?range=upcoming / past · /api/events/search（输入时）·
//   /api/profile（准备清单）· /api/events/assessments/availability（URL で評価 是否可用）
// 设计稿上有、接口没有的（前回会った人 / 会った人、早割の締切、主催的「申込受付中」…）不显示，见 §10 P3「缺」。行业人数只消费 discover 的只读计数。
import { useEffect, useMemo, useState } from "react";
import { z } from "zod";

import { eventAssessmentAvailabilitySchema } from "../../../../../shared/api-schema/event-assessment";
import { eventDiscoverResponseSchema } from "../../../../../shared/api-schema/event-discover";
import { eventSearchResponseSchema } from "../../../../../shared/api-schema/event-search";
import { myEventsResponseSchema } from "../../../../../shared/api-schema/events-mine";
import type { EventAssessmentAvailability } from "../../../../../shared/contract/event-assessment";
import type { EventDiscoverQuery, EventDiscoverResponse, EventDiscoverRow } from "../../../../../shared/contract/event-discover";
import type { EventSearchResponse } from "../../../../../shared/contract/event-search";
import type { MyEventItem, MyEventsResponse } from "../../../../../shared/contract/events-mine";
import type { OrbitLanguage } from "../../../../../shared/contract/language";
import { useOrbitLanguage } from "../../orbit-language-context";
import { nextGoing } from "../../orbit-2026/events/events-model";
import { discoverQueryString } from "../../orbit-2026/events/journey-api";
import { useHomeResource } from "../../orbit-2026/home/use-home-resource";
import type { NsAvatarTone } from "../home/home-vm";
import { nsText, type NsText } from "../ns-text";
import { NS_AREA_LABEL, NS_PERIOD_LABEL, NS_THEME_LABEL } from "./events-copy";
import type { NsEventCard, NsEventFact, NsEventsVM, NsEventsWiden, NsMsg } from "./events-vm";

/** 默认条件 = これから · 場所 不限 · テーマ 未选（探す 时期规则 10-29）。sort=date 让路径与ホーム的 discover 读取相同（すべて 一律按日期，sort 不影响结果）。 */
export const NS_EVENTS_DEFAULT_QUERY: EventDiscoverQuery = { period: "upcoming", sort: "date" };
const DEFAULT_PATH = `/api/events/discover?${discoverQueryString(NS_EVENTS_DEFAULT_QUERY)}`;
const UPCOMING_PATH = "/api/events/mine?range=upcoming";
const PAST_PATH = "/api/events/mine?range=past&limit=50";
const AVAILABILITY_PATH = "/api/events/assessments/availability";
export const discoverPath = (query: EventDiscoverQuery) => `/api/events/discover?${discoverQueryString({ ...query, sort: "date" })}`;

const profileSchema = z.object({
  completeness: z.object({
    card: z.object({ items: z.array(z.object({ key: z.string(), done: z.boolean() }).passthrough()) }).passthrough().optional().catch(undefined),
  }).passthrough().optional().catch(undefined),
}).passthrough();
type ProfileAnswer = z.infer<typeof profileSchema>;

// ——— 界面文字 ———
const ALL_DAY: NsText = { ja: "終日", zh: "全天", en: "all day" };
const TODAY: NsText = { ja: "今日", zh: "今天", en: "today" };
const DAYS_LEFT: NsText = { ja: "あと {n} 日", zh: "还有 {n} 天", en: "in {n} days" };
const NEXT_ON: NsText = { ja: "次回 {date}", zh: "下一场 {date}", en: "Next {date}" };
const ENDED: NsText = { ja: "終了", zh: "已结束", en: "Ended" };
const GOING: NsText = { ja: "参加予定", zh: "将参加", en: "Going" };
const ATTENDED: NsText = { ja: "参加しました", zh: "已参加", en: "Attended" };
const KNOWN: NsText = { ja: "知り合い", zh: "认识的人", en: "You know" };
const SAME_INDUSTRY: NsText = { ja: "あなたの業界の人", zh: "你所在行业的人", en: "People in your industry" };
const TOPIC_NEAR: NsText = { ja: "テーマが近い", zh: "主题相近", en: "Related topic" };
const UPCOMING_TITLE: NsText = { ja: "これから", zh: "即将开始", en: "Upcoming" };
const PAST_TITLE: NsText = { ja: "開催済み", zh: "已结束", en: "Past" };
const ALL_TITLE: NsText = { ja: "すべてのイベント", zh: "全部活动", en: "All events" };
const SEARCH_TITLE: NsText = { ja: "検索結果", zh: "搜索结果", en: "Results" };
const WIDEN_PERIOD: NsText = { ja: "期間を「{v}」に", zh: "时间改为「{v}」", en: "Change period to \"{v}\"" };
const WIDEN_AREA: NsText = { ja: "場所に「{v}」を追加", zh: "地点加上「{v}」", en: "Add \"{v}\" to places" };
const WIDEN_THEME: NsText = { ja: "テーマに「{v}」を追加", zh: "主题加上「{v}」", en: "Add \"{v}\" to themes" };
const CHANGE: NsText = { ja: "変更", zh: "更改", en: "Change" };
const ADD: NsText = { ja: "追加", zh: "添加", en: "Add" };
const CHECK_SIGNUP: NsText = { ja: "申し込み", zh: "报名", en: "Sign-up" };
const CHECK_INTRO: NsText = { ja: "自己紹介", zh: "自我介绍", en: "Introduction" };
const CHECK_SEEKING: NsText = { ja: "「求めていること」を書く", zh: "填写「想找什么」", en: "Write what you're looking for" };
const CHECK_SEATS: NsText = { ja: "席とおすすめ（開始 1 時間前に公開）", zh: "座位和推荐（开始前 1 小时公布）", en: "Seat and picks (out 1 hour before)" };

// ——— 日期（东京时间；日文与设计稿同格式）———
const TOKYO = 9 * 3_600_000;
const DAY = 86_400_000;
const WD = { ja: ["日", "月", "火", "水", "木", "金", "土"], zh: ["周日", "周一", "周二", "周三", "周四", "周五", "周六"], en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] } as const;
function tk(iso: string) {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return null;
  const d = new Date(ms + TOKYO);
  return { m: d.getUTCMonth() + 1, d: d.getUTCDate(), wd: d.getUTCDay(), hh: d.getUTCHours(), mm: d.getUTCMinutes(), day: Math.floor((ms + TOKYO) / DAY) };
}
/** 「12/6（土）」/ en「Sat 12/6」。 */
export function nsDay(iso: string, lang: OrbitLanguage): string {
  const p = tk(iso);
  if (!p) return "";
  return lang === "en" ? `${WD.en[p.wd]} ${p.m}/${p.d}` : `${p.m}/${p.d}（${WD[lang][p.wd]}）`;
}
/** 「12/6（土）18:30 · 勝どき」；终日（00:00 开始且没有时刻）= 「終日」。 */
export function nsWhen(iso: string, venue: string | null | undefined, lang: OrbitLanguage, allDay = false): string {
  const p = tk(iso);
  if (!p) return venue ?? "";
  const clock = allDay ? nsText(ALL_DAY, lang) : `${p.hh}:${String(p.mm).padStart(2, "0")}`;
  return `${nsDay(iso, lang)}${lang === "en" ? " " : ""}${clock}${venue ? ` · ${venue}` : ""}`;
}
/** 「あと 7 日」/「今日」。 */
export function nsDaysLeft(iso: string, nowMs: number, lang: OrbitLanguage): string {
  const p = tk(iso);
  const n = p ? p.day - Math.floor((nowMs + TOKYO) / DAY) : 0;
  return nsText(n <= 0 ? TODAY : DAYS_LEFT, lang, { n });
}

const appHref = (href: string) => (href.startsWith("/app/") ? href : `/app${href}`);
const TONES: NsAvatarTone[] = ["mc1", "mc2", "mc3", "mc4", "mc5"];
const toneOf = (id: string): NsAvatarTone => TONES[[...id].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7) % TONES.length]!;
const GOING_STATUS = new Set(["registered", "pending_review", "attended"]);
const attended = (item: MyEventItem) => item.status === "attended" || Boolean(item.selfAttendance);

/** 卡上的事实：只用 relevance（想见的人 / 认识的人 / 主题相近），不打分（11-15 已定）。 */
function facts(row: EventDiscoverRow): NsEventFact[] {
  const r = row.relevance;
  if (!r) return [];
  const out: NsEventFact[] = r.people.map((p) => ({ icon: "target", label: p.label, n: p.count, unit: p.source === "exhibitors" ? "companies" : "people" }));
  if (r.known && r.known.count > 0) out.push({ icon: "hand", label: KNOWN, n: r.known.count, unit: "people" });
  if (!r.people.length && r.topic?.labels.length) out.push({ icon: "layers", label: TOPIC_NEAR, n: null });
  return out.slice(0, 3);
}

export function rowCard(row: EventDiscoverRow, mine: ReadonlyMap<string, MyEventItem>, attendedIds: ReadonlySet<string>, ended: boolean, lang: OrbitLanguage): NsEventCard {
  const p = tk(row.startsAt);
  const my = mine.get(row.eventId);
  const badge: NsEventCard["badge"] = ended ? { kind: "ended", text: ENDED } : my && GOING_STATUS.has(my.status) ? { kind: "going", text: GOING } : null;
  const f = ended ? (attendedIds.has(row.eventId) ? [{ icon: "check", label: ATTENDED, n: null }] : []) : facts(row);
  if (row.sameIndustryCount != null) f.unshift({ icon: "users", label: SAME_INDUSTRY, n: row.sameIndustryCount });
  return {
    id: row.eventId, href: appHref(row.href), cover: row.coverUrl ?? null, month: p?.m ?? 0, day: p?.d ?? 0, title: row.title,
    when: nsWhen(row.startsAt, row.venue, lang), badge, facts: f, count: row.registrationCount ?? null, host: row.organizerName ?? null, past: ended,
  };
}

/** 我报名的活动（没有在 discover 里的——外部评估 / 私人活动）也画成同一张卡。 */
function mineCard(item: MyEventItem, lang: OrbitLanguage): NsEventCard {
  const p = tk(item.startsAt);
  return { id: item.eventId, href: item.href, cover: item.coverUrl ?? null, month: p?.m ?? 0, day: p?.d ?? 0, title: item.title, when: nsWhen(item.startsAt, item.venue, lang, item.allDay === true),
    badge: GOING_STATUS.has(item.status) ? { kind: "going", text: GOING } : null, facts: [], count: null, host: null, past: false };
}

const WIDEN_ICON = { period: "calendar", area: "pin", theme: "sliders" } as const;
function widen(data: EventDiscoverResponse, query: EventDiscoverQuery): NsEventsWiden[] {
  return (data.widen ?? []).map((w): NsEventsWiden => {
    if (w.kind === "period") return { icon: WIDEN_ICON.period, label: { t: WIDEN_PERIOD, p: { v: NS_PERIOD_LABEL[w.value as keyof typeof NS_PERIOD_LABEL] ?? w.value } }, extra: w.extra, action: CHANGE, patch: { period: w.value as EventDiscoverQuery["period"] } };
    if (w.kind === "area") return { icon: WIDEN_ICON.area, label: { t: WIDEN_AREA, p: { v: NS_AREA_LABEL[w.value as keyof typeof NS_AREA_LABEL] ?? w.value } }, extra: w.extra, action: ADD, patch: { areas: [...(query.areas ?? []), w.value as never] } };
    return { icon: WIDEN_ICON.theme, label: { t: WIDEN_THEME, p: { v: NS_THEME_LABEL[w.value as keyof typeof NS_THEME_LABEL] ?? w.value } }, extra: w.extra, action: ADD, patch: { themes: [...(query.themes ?? []), w.value as never] } };
  });
}

export interface NsEventsLive { vm: NsEventsVM | null; searching: boolean }

/** 页面的全部读取；条件 / 搜索变了只重读 discover / search（其余共享缓存）。读失败的块按「没有数据」处理。 */
/**
 * all（12-01 用户定）：时期一排的「すべて」——これから（近的在前）接着 開催済み（过去一年，新的在前），不分段、没有「最近終わった」分隔。
 * 默认仍是「これから」；all 只在 period = upcoming 时生效。
 */
export function useNsEventsLive(query: EventDiscoverQuery, search: string, all = false): NsEventsLive {
  const { language } = useOrbitLanguage();
  const lang = language as OrbitLanguage;
  const path = discoverPath(query);
  const discover = useHomeResource(path, eventDiscoverResponseSchema as z.ZodType<EventDiscoverResponse>);
  const base = useHomeResource(DEFAULT_PATH, eventDiscoverResponseSchema as z.ZodType<EventDiscoverResponse>);
  const upcoming = useHomeResource(UPCOMING_PATH, myEventsResponseSchema as z.ZodType<MyEventsResponse>);
  const past = useHomeResource(PAST_PATH, myEventsResponseSchema as z.ZodType<MyEventsResponse>);
  const profile = useHomeResource("/api/profile", profileSchema);
  const availability = useHomeResource(AVAILABILITY_PATH, eventAssessmentAvailabilitySchema as z.ZodType<EventAssessmentAvailability>);
  // 搜索：输入停 250ms 再问（同旧 探す）；空 = 不搜。
  const [q, setQ] = useState(search.trim());
  useEffect(() => { const id = window.setTimeout(() => setQ(search.trim()), 250); return () => window.clearTimeout(id); }, [search]);
  // 搜索结果不进共享缓存（每次输入都是新词）；旧回答在新回答到之前保留（不闪空）。
  const [hits, setHits] = useState<{ q: string; data: EventSearchResponse | null } | null>(null);
  useEffect(() => {
    if (!q) { setHits(null); return; }
    let alive = true;
    void fetch(`/api/events/search?q=${encodeURIComponent(q.slice(0, 100))}&limit=20`, { cache: "no-store" })
      .then((r) => r.json() as Promise<{ data?: unknown }>)
      .then((body) => { const parsed = eventSearchResponseSchema.safeParse(body?.data); if (alive) setHits({ q, data: parsed.success ? parsed.data as EventSearchResponse : null }); })
      .catch(() => { if (alive) setHits({ q, data: null }); });
    return () => { alive = false; };
  }, [q]);
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => { const id = window.setInterval(() => setNowMs(Date.now()), 60_000); return () => window.clearInterval(id); }, []);

  const ready = <T,>(r: { kind: string; data?: T }): T | null => (r.kind === "ready" ? (r as { data: T }).data : null);
  const core = [discover, upcoming, past, profile, availability];
  const pending = {
    head: [upcoming, past].some(r => r.kind === "loading"),
    cards: [discover, upcoming, past].some(r => r.kind === "loading"),
    prep: [upcoming, profile].some(r => r.kind === "loading"),
    follows: base.kind === "loading", assessment: availability.kind === "loading",
  };
  const searching = Boolean(q) && hits?.q !== q;

  const vm = useMemo((): NsEventsVM | null => {
    const disc = ready<EventDiscoverResponse>(discover) ?? { all: [], community: [], planFit: [], planFitTotal: 0, popularityFallback: true, total: 0 };
    const up = ready<MyEventsResponse>(upcoming);
    const before = ready<MyEventsResponse>(past);
    const prof = ready<ProfileAnswer>(profile);
    const avail = ready<EventAssessmentAvailability>(availability);
    const upItems = (up?.items ?? []).filter((i) => i.status !== "cancelled" && i.status !== "rejected");
    const mine = new Map(upItems.map((i) => [i.eventId, i] as const));
    const attendedIds = new Set((before?.items ?? []).filter(attended).map((i) => i.eventId));
    const attendedCount = attendedIds.size;
    const goingCount = up?.upcomingCount ?? upItems.length;
    const next = nextGoing(upItems);
    const pastMode = query.period === "past";

    // 主网格
    const hitData = q ? hits?.data ?? null : null;
    let cards: NsEventCard[];
    let empty: NsEventsVM["empty"] = null;
    let recentPast: NsEventsVM["recentPast"] = null;
    let mobileTitle: NsMsg = pastMode ? PAST_TITLE : UPCOMING_TITLE;
    const known = new Map([...disc.all, ...(disc.past ?? [])].map((r) => [r.eventId, r] as const));
    if (q) {
      mobileTitle = SEARCH_TITLE;
      cards = (hitData?.events ?? []).map((h) => {
        const row = known.get(h.eventId);
        const ended = Date.parse(h.startsAt) < nowMs - DAY / 4;
        if (row) return rowCard(row, mine, attendedIds, ended, lang);
        const p = tk(h.startsAt);
        const status = h.myStatus === "registered" || h.myStatus === "pending_review" ? { kind: "going" as const, text: GOING } : ended ? { kind: "ended" as const, text: ENDED } : null;
        return { id: h.eventId, href: appHref(h.href), cover: null, month: p?.m ?? 0, day: p?.d ?? 0, title: h.title, when: nsWhen(h.startsAt, h.venue, lang), badge: status,
          facts: h.myStatus === "attended" ? [{ icon: "check", label: ATTENDED, n: null }] : [], count: null, host: null, past: ended };
      });
      if (hits?.q === q && !cards.length) empty = { widen: [] };
    } else if (all && query.period === "upcoming") {
      mobileTitle = ALL_TITLE;
      cards = [...disc.all.map((r) => rowCard(r, mine, attendedIds, false, lang)), ...(disc.past ?? []).map((r) => rowCard(r, mine, attendedIds, true, lang))];
      if (!cards.length) empty = { widen: widen(disc, query) };
    } else {
      cards = disc.all.map((r) => rowCard(r, mine, attendedIds, pastMode, lang));
      if (!cards.length) empty = { widen: pastMode ? [] : widen(disc, query) };
      if (!pastMode && disc.past?.length) recentPast = { cards: disc.past.slice(0, 3).map((r) => rowCard(r, mine, attendedIds, true, lang)), more: (disc.pastTotal ?? disc.past.length) > 0 };
    }

    // 手机「参加予定」区：下一场（Orbit 活动用 discover 那一行的事实；不在列表里的用自己的数据）
    const goingCard = !q && !pastMode && next ? { count: goingCount, card: known.has(next.eventId) ? rowCard(known.get(next.eventId)!, mine, attendedIds, false, lang) : mineCard(next, lang) } : null;
    const mobileCards = goingCard ? cards.filter((c) => c.id !== goingCard.card.id) : cards;

    // 电脑右列「参加予定」卡
    const done = (key: string) => prof?.completeness?.card?.items.find((i) => i.key === key)?.done === true;
    const orbitEvent = next && !next.privateEvent && !next.eventId.startsWith("assessment:");
    const prep: NsEventsVM["prep"] = next ? (() => {
      const p = tk(next.startsAt);
      const intro = done("intro"), seeking = done("seeking");
      return {
        month: p?.m ?? 0, day: p?.d ?? 0, title: next.title, href: next.href, total: goingCount,
        sub: `${nsWhen(next.startsAt, next.venue, lang, next.allDay === true)} · ${nsDaysLeft(next.startsAt, nowMs, lang)}`,
        checks: orbitEvent ? [
          { state: next.status === "registered" || next.status === "pending_review" || next.status === "attended" ? "d" : "", label: CHECK_SIGNUP, edit: null },
          { state: intro ? "d" : "", label: CHECK_INTRO, edit: intro ? null : "/app/profile?edit=card" },
          { state: seeking ? "d" : "", label: CHECK_SEEKING, edit: seeking ? null : "/app/profile?edit=tags" },
          // 席・おすすめ = 开始 1 小时前公开（活动流程 11-29；events-detail 稿同句）。
          { state: "wait", label: CHECK_SEATS, edit: null },
        ] : null,
      };
    })() : null;

    // フォロー中の主催：默认条件 discover 的 community（following），每个主办方取最近一场。
    const baseData = ready<EventDiscoverResponse>(base) ?? (path === DEFAULT_PATH ? disc : null);
    const seen = new Set<string>();
    const follows: NsEventsVM["follows"] = [];
    for (const row of baseData?.community ?? []) {
      if (row.communityReason !== "following" || !row.organizerId || seen.has(row.organizerId)) continue;
      seen.add(row.organizerId);
      const name = row.organizerName ?? "";
      const day = tk(row.startsAt);
      follows.push({ key: row.organizerId, initial: [...name.trim()][0]?.toUpperCase() ?? "·", tone: toneOf(row.organizerId), name, href: `/app/o/${encodeURIComponent(row.eventId)}`,
        sub: day ? nsText(NEXT_ON, lang, { date: `${day.m}/${day.d}` }) : "" });
    }

    return {
      pending,
      head: { going: goingCount, attended: attendedCount, next: next ? { date: nsDay(next.startsAt, lang), rest: `${next.title} · ${nsDaysLeft(next.startsAt, nowMs, lang)}` } : null },
      tabCount: goingCount + attendedCount,
      query, total: q ? hitData?.eventsTotal ?? cards.length : disc.total + (all && query.period === "upcoming" ? disc.pastTotal ?? 0 : 0),
      cards, recentPast, empty, goingCard, mobileCards, mobileTitle, prep, follows,
      assessAi: avail?.aiReadAvailable !== false,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nowMs, lang, q, path, hits, all, ...[...core, base].map((r) => (r.kind === "ready" ? r.data : r.kind))]);

  return { vm, searching };
}

/** 底部面板 / テーマ 弹层的「{n}件を表示」：草稿条件的件数（读 discover，共享缓存）。 */
export async function nsEventsMatchCount(query: EventDiscoverQuery, all = false): Promise<number | null> {
  try {
    const response = await fetch(discoverPath(query), { cache: "no-store" });
    const body = (await response.json()) as { data?: { total?: unknown; pastTotal?: unknown } } | null;
    if (typeof body?.data?.total !== "number") return null;
    // 全部（all）= これから + 開催済み（过去一年）。
    return body.data.total + (all && query.period === "upcoming" && typeof body.data.pastTotal === "number" ? body.data.pastTotal : 0);
  } catch { return null; }
}
