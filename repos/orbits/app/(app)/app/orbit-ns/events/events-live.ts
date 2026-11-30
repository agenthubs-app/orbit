"use client";

// イベント新风格页（探す）← 现有接口（WEB-1TO1-PLAN §10 P3「接现有数据」）。只读现有接口，不另起数据；读取走首页同一个
// useHomeResource（按路径共享、SWR、写后刷新）——默认条件的 discover 路径与ホーム相同，两页共用一份缓存：
//   /api/events/discover（条件随页面）· /api/events/mine?range=upcoming / past · /api/events/search（输入时）·
//   /api/profile（准备清单）· /api/events/assessments/availability（URL で評価 是否可用）
// 设计稿上有、接口没有的（あなたの業界の人、前回会った人 / 会った人、早割の締切、主催的「申込受付中」…）不显示，见 §10 P3「缺」。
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
  const clock = allDay ? (lang === "ja" ? "終日" : lang === "zh" ? "全天" : "all day") : `${p.hh}:${String(p.mm).padStart(2, "0")}`;
  return `${nsDay(iso, lang)}${lang === "en" ? " " : ""}${clock}${venue ? ` · ${venue}` : ""}`;
}
/** 「あと 7 日」/「今日」。 */
export function nsDaysLeft(iso: string, nowMs: number, lang: OrbitLanguage): string {
  const p = tk(iso);
  const n = p ? p.day - Math.floor((nowMs + TOKYO) / DAY) : 0;
  if (n <= 0) return lang === "ja" ? "今日" : lang === "zh" ? "今天" : "today";
  return lang === "ja" ? `あと ${n} 日` : lang === "zh" ? `还有 ${n} 天` : `in ${n} days`;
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
  const out: NsEventFact[] = r.people.map((p) => ({ icon: "target", label: p.label, n: p.count, unit: p.source === "exhibitors" ? "社" : "人" }));
  if (r.known && r.known.count > 0) out.push({ icon: "hand", label: "知り合い", n: r.known.count, unit: "人" });
  if (!r.people.length && r.topic?.labels.length) out.push({ icon: "layers", label: "テーマが近い", n: null });
  return out.slice(0, 3);
}

function rowCard(row: EventDiscoverRow, mine: ReadonlyMap<string, MyEventItem>, attendedIds: ReadonlySet<string>, ended: boolean, lang: OrbitLanguage): NsEventCard {
  const p = tk(row.startsAt);
  const my = mine.get(row.eventId);
  const badge: NsEventCard["badge"] = ended ? { kind: "ended", text: "終了" } : my && GOING_STATUS.has(my.status) ? { kind: "going", text: "参加予定" } : null;
  const f = ended ? (attendedIds.has(row.eventId) ? [{ icon: "check", label: "参加しました", n: null }] : []) : facts(row);
  return {
    id: row.eventId, href: appHref(row.href), cover: row.coverUrl ?? null, month: p?.m ?? 0, day: p?.d ?? 0, title: row.title,
    when: nsWhen(row.startsAt, row.venue, lang), badge, facts: f, count: row.registrationCount ?? null, host: row.organizerName ?? null, past: ended,
  };
}

/** 我报名的活动（没有在 discover 里的——外部评估 / 私人活动）也画成同一张卡。 */
function mineCard(item: MyEventItem, lang: OrbitLanguage): NsEventCard {
  const p = tk(item.startsAt);
  return { id: item.eventId, href: item.href, cover: item.coverUrl ?? null, month: p?.m ?? 0, day: p?.d ?? 0, title: item.title, when: nsWhen(item.startsAt, item.venue, lang, item.allDay === true),
    badge: GOING_STATUS.has(item.status) ? { kind: "going", text: "参加予定" } : null, facts: [], count: null, host: null, past: false };
}

const WIDEN_ICON = { period: "calendar", area: "pin", theme: "sliders" } as const;
const PERIOD_JA = { upcoming: "これから", this_week: "今週", this_month: "今月", next_month: "来月", past: "開催済み", custom: "日付を指定" } as const;
const AREA_JA = { online: "オンライン", tokyo: "東京", osaka: "大阪", nagoya: "名古屋" } as const;
const THEME_JA = { funding: "資金調達", saas: "SaaS", manufacturing_dx: "製造業 DX", hiring: "採用", management: "経営管理", networking: "ネットワーキング", ipo: "IPO 準備", global: "海外展開" } as const;

function widen(data: EventDiscoverResponse, query: EventDiscoverQuery): NsEventsWiden[] {
  return (data.widen ?? []).map((w): NsEventsWiden => {
    if (w.kind === "period") return { icon: WIDEN_ICON.period, label: { k: "期間を「{v}」に", p: { v: PERIOD_JA[w.value as keyof typeof PERIOD_JA] ?? w.value } }, extra: w.extra, action: "変更", patch: { period: w.value as EventDiscoverQuery["period"] } };
    if (w.kind === "area") return { icon: WIDEN_ICON.area, label: { k: "場所に「{v}」を追加", p: { v: AREA_JA[w.value as keyof typeof AREA_JA] ?? w.value } }, extra: w.extra, action: "追加", patch: { areas: [...(query.areas ?? []), w.value as never] } };
    return { icon: WIDEN_ICON.theme, label: { k: "テーマに「{v}」を追加", p: { v: THEME_JA[w.value as keyof typeof THEME_JA] ?? w.value } }, extra: w.extra, action: "追加", patch: { themes: [...(query.themes ?? []), w.value as never] } };
  });
}

export interface NsEventsLive { vm: NsEventsVM | null; searching: boolean }

/** 页面的全部读取；条件 / 搜索变了只重读 discover / search（其余共享缓存）。读失败的块按「没有数据」处理。 */
export function useNsEventsLive(query: EventDiscoverQuery, search: string): NsEventsLive {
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
  const loading = core.some((r) => r.kind === "loading");
  const searching = Boolean(q) && hits?.q !== q;

  const vm = useMemo((): NsEventsVM | null => {
    if (loading) return null;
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
    let mobileTitle: NsMsg = pastMode ? "開催済み" : "これから";
    const known = new Map([...disc.all, ...(disc.past ?? [])].map((r) => [r.eventId, r] as const));
    if (q) {
      mobileTitle = "検索結果";
      cards = (hitData?.events ?? []).map((h) => {
        const row = known.get(h.eventId);
        const ended = Date.parse(h.startsAt) < nowMs - DAY / 4;
        if (row) return rowCard(row, mine, attendedIds, ended, lang);
        const p = tk(h.startsAt);
        const status = h.myStatus === "registered" || h.myStatus === "pending_review" ? { kind: "going" as const, text: "参加予定" } : ended ? { kind: "ended" as const, text: "終了" } : null;
        return { id: h.eventId, href: appHref(h.href), cover: null, month: p?.m ?? 0, day: p?.d ?? 0, title: h.title, when: nsWhen(h.startsAt, h.venue, lang), badge: status,
          facts: h.myStatus === "attended" ? [{ icon: "check", label: "参加しました", n: null }] : [], count: null, host: null, past: ended };
      });
      if (hits?.q === q && !cards.length) empty = { widen: [] };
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
          { state: next.status === "registered" || next.status === "pending_review" || next.status === "attended" ? "d" : "", label: "申し込み", edit: null },
          { state: intro ? "d" : "", label: "自己紹介", edit: intro ? null : "/app/profile?edit=card" },
          { state: seeking ? "d" : "", label: "「求めていること」を書く", edit: seeking ? null : "/app/profile?edit=tags" },
          // 席・おすすめ = 开始 1 小时前公开（活动流程 11-29；events-detail 稿同句）。
          { state: "wait", label: "席とおすすめ（開始 1 時間前に公開）", edit: null },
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
        sub: day ? (lang === "ja" ? `次回 ${day.m}/${day.d}` : lang === "zh" ? `下一场 ${day.m}/${day.d}` : `Next ${day.m}/${day.d}`) : "" });
    }

    return {
      head: { going: goingCount, attended: attendedCount, next: next ? { date: nsDay(next.startsAt, lang), rest: `${next.title} · ${nsDaysLeft(next.startsAt, nowMs, lang)}` } : null },
      tabCount: goingCount + attendedCount,
      query, total: q ? hitData?.eventsTotal ?? cards.length : disc.total,
      cards, recentPast, empty, goingCard, mobileCards, mobileTitle, prep, follows,
      assessAi: avail?.aiReadAvailable !== false,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, nowMs, lang, q, path, hits, ...[...core, base].map((r) => (r.kind === "ready" ? r.data : r.kind))]);

  return { vm, searching };
}

/** 底部面板 / テーマ 弹层的「{n}件を表示」：草稿条件的件数（读 discover，共享缓存）。 */
export async function nsEventsMatchCount(query: EventDiscoverQuery): Promise<number | null> {
  try {
    const response = await fetch(discoverPath(query), { cache: "no-store" });
    const body = (await response.json()) as { data?: { total?: unknown } } | null;
    return typeof body?.data?.total === "number" ? body.data.total : null;
  } catch { return null; }
}
