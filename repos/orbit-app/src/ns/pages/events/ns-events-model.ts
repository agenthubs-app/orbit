// イベント 一级页（NS · 探す）：接口回答 → 视图数据（纯函数，不读时钟、不做 IO）。口径与 Web NS 同页一致
// （repos/orbits/app/(app)/app/orbit-ns/events/events-live.ts，提交 810f6f4ad / a0095440b）：
//   主列表 = /api/events/discover（当前条件；默认 すべて（12-02 用户定）· 场所不限 · 按日期，探す 时期规则 10-29；開催済み = 过去 1 年）
//   参加予定 区 = /api/events/mine?range=upcoming 的下一场（不重复出现在下面的列表里）
//   搜索 = /api/events/search（有字时代替主列表）
//   フォロー中の主催 = 默认条件 discover 的 community（communityReason = following），每个主办方取最近一场
//   卡上的事实只用 relevance（想见的人 / 认识的人 / 主题相近），不打分（11-15）；已结束 = 「参加しました」（我参加过）
// 设计稿上有、接口没有的（あなたの業界の人 / 前回会った人 的人数口径、早割の締切、主催的「申込受付中」…）不显示。
import type { EventDiscoverArea, EventDiscoverFormat, EventDiscoverPeriod, EventDiscoverQuery, EventDiscoverResponse, EventDiscoverRow, EventDiscoverTheme } from "../../../api/contract/event-discover";
import type { EventSearchResponse } from "../../../api/contract/event-search";
import type { MyEventItem, MyEventsResponse } from "../../../api/contract/events-mine";
import type { IconName } from "../../../components/ui/Icon";
import type { NsCoverCardData } from "../../events-components";
import type { NsRichPart } from "../../home-components";
import { areaLabel, periodLabel, publicOrganizerName, themeLabel, tokyo, weekday } from "../../../screens/events/v2/journey-model";
import type { NsFollowRowData } from "./NsEventsView";

export type EventsT = (key: string, values?: Record<string, string | number>) => string;

/** 接口条件 = これから（页面默认すべて由 all 控制） · 場所 不限 · テーマ 未选；sort=date 让地址与ホーム的 discover 读取相同（两页共用一份快照）。 */
export const NS_EVENTS_DEFAULT_QUERY: EventDiscoverQuery = { period: "upcoming", sort: "date" };
const PERIODS: readonly EventDiscoverPeriod[] = ["upcoming", "this_week", "this_month", "next_month", "past"];
const AREAS: readonly EventDiscoverArea[] = ["tokyo", "osaka", "nagoya", "online"];
const THEMES: readonly EventDiscoverTheme[] = ["funding", "saas", "manufacturing_dx", "hiring", "management", "networking", "ipo", "global"];
const FORMATS: readonly EventDiscoverFormat[] = ["speakers", "networking", "small"];
const DAY = 86_400_000;
const GOING_STATUS = new Set(["registered", "pending_review", "attended"]);

export const toggleIn = <V,>(list: readonly V[] | undefined, value: V): V[] => ((list ?? []).includes(value) ? (list ?? []).filter((x) => x !== value) : [...(list ?? []), value]);

/** /api/events/discover 的地址（参数顺序固定；默认条件 = ホーム的同一地址 `period=upcoming&sort=date`）。 */
export function nsDiscoverPath(query: EventDiscoverQuery): string {
  const parts: string[] = [];
  const add = (key: string, value: string) => parts.push(`${key}=${encodeURIComponent(value)}`);
  add("period", query.period ?? "upcoming");
  if (query.from) add("from", query.from);
  if (query.to) add("to", query.to);
  if (query.areas?.length) add("areas", query.areas.join(","));
  if (query.themes?.length) add("themes", query.themes.join(","));
  if (query.formats?.length) add("formats", query.formats.join(","));
  if (query.freeOnly) add("freeOnly", "1");
  add("sort", "date");
  return `/api/events/discover?${parts.join("&")}`;
}

/** 路由参数里的条件（`/events?period=this_week&areas=tokyo&themes=saas&formats=small&q=CFO`，与旧 探す / Web 同参数名）。 */
export function eventsQueryFromParams(params: Record<string, string | string[] | undefined>): EventDiscoverQuery {
  const one = (key: string) => { const value = params[key]; return Array.isArray(value) ? value[0] : value; };
  const list = <V extends string>(key: string, allowed: readonly V[]) => (one(key) ?? "").split(",").filter((v): v is V => (allowed as readonly string[]).includes(v));
  const period = one("period");
  return {
    ...NS_EVENTS_DEFAULT_QUERY,
    ...(period && (PERIODS as readonly string[]).includes(period) ? { period: period as EventDiscoverPeriod } : {}),
    areas: list("areas", AREAS), themes: list("themes", THEMES), formats: list("formats", FORMATS),
    ...(one("freeOnly") === "1" ? { freeOnly: true } : {}),
  };
}

/** 条件个数（「絞り込み」按钮上的数字）：非すべて算 1（12-02 用户定），其余每选一项算 1。 */
export function conditionCount(query: EventDiscoverQuery, all = false): number {
  return (all ? 0 : 1) + (query.areas?.length ?? 0) + (query.themes?.length ?? 0) + (query.formats?.length ?? 0) + (query.freeOnly ? 1 : 0);
}

/** 「12/6（土）18:30 · 勝どき」（东京时间）；终日 = 钟点的位置写「終日」。 */
export function nsEventWhen(iso: string, venue: string | null | undefined, language: string, t: EventsT, allDay = false): string {
  const p = tokyo(iso);
  if (!p) return venue ?? "";
  const wd = weekday(language, p.weekday);
  const date = language === "en" ? `${wd} ${p.month}/${p.day} ` : `${p.month}/${p.day}（${wd}）`;
  const clock = allDay ? t("events.ns.allDay") : `${p.hh}:${String(p.mm).padStart(2, "0")}`;
  return `${date}${clock}${venue ? ` · ${venue}` : ""}`;
}

/** 卡上第二行：「あなたの業界の人 <b>12</b> 人 · 投資家 <b>4</b> 人」（最多 3 项）。 */
export function relevanceFacts(row: Pick<EventDiscoverRow, "relevance">, t: EventsT): NsRichPart[] | null {
  const r = row.relevance;
  if (!r) return null;
  const items: { label: string; n: number | null; unit: string }[] = r.people.map((p) => ({ label: p.label, n: p.count, unit: p.source === "exhibitors" ? "events.ns.unitCompanies" : "events.ns.unitPeople" }));
  if (r.known && r.known.count > 0) items.push({ label: t("events.ns.known"), n: r.known.count, unit: "events.ns.unitPeople" });
  if (!r.people.length && r.topic?.labels.length) items.push({ label: t("events.ns.topicNear"), n: null, unit: "" });
  return factParts(items.slice(0, 3), t);
}

/** 事实 → 文字段：「名称 」+ 单位文案（「{n} 人」/ en「{n}」）里的 {n} 换成粗体数字。unit = 文案 key；n = null 时只有名称。 */
export function factParts(items: readonly { label: string; n: number | null; unit: string }[], t: EventsT): NsRichPart[] | null {
  if (!items.length) return null;
  const parts: NsRichPart[] = [];
  const mark = "\u0001";
  items.forEach((item, index) => {
    const lead = `${index ? " · " : ""}${item.label}`;
    if (item.n === null) { parts.push({ t: lead }); return; }
    const [before = "", after = ""] = t(item.unit, { n: mark }).split(mark);
    parts.push({ t: `${lead} ${before}` }, { b: String(item.n) });
    if (after) parts.push({ t: after });
  });
  return parts;
}

export interface CardContext { language: string; t: EventsT; cover: (url: string | null | undefined) => string | null }

function dateBox(iso: string, t: EventsT) {
  const p = tokyo(iso);
  return { month: p ? t("events.ns.month", { n: p.month }) : "", day: p ? String(p.day) : "" };
}

/** discover 的一行 → 活动卡。ended = 已结束（牌「終了」；我参加过 = 「参加しました」）。 */
export function rowCard(row: EventDiscoverRow, mine: ReadonlyMap<string, MyEventItem>, attendedIds: ReadonlySet<string>, ended: boolean, ctx: CardContext): NsCoverCardData {
  const { t } = ctx;
  const my = mine.get(row.eventId);
  const badge = ended ? t("events.ns.badgeEnded") : my && GOING_STATUS.has(my.status) ? t("events.ns.badgeGoing") : null;
  const facts = ended ? (attendedIds.has(row.eventId) ? [{ t: t("events.ns.attended") }] : null) : relevanceFacts(row, t);
  return {
    id: row.eventId, cover: ctx.cover(row.coverUrl), ...dateBox(row.startsAt, t), title: row.title, when: nsEventWhen(row.startsAt, row.venue, ctx.language, t),
    badge, facts, count: typeof row.registrationCount === "number" ? t("events.ns.count", { n: row.registrationCount }) : null, host: publicOrganizerName(row.organizerName),
  };
}

/** 我报名的活动（不在 discover 里的——外部评估 / 私人活动）也画成同一张卡。 */
export function mineCard(item: MyEventItem, ctx: CardContext): NsCoverCardData {
  const { t } = ctx;
  return { id: item.eventId, cover: ctx.cover(item.coverUrl), ...dateBox(item.startsAt, t), title: item.title, when: nsEventWhen(item.startsAt, item.venue, ctx.language, t, item.allDay === true),
    badge: GOING_STATUS.has(item.status) ? t("events.ns.badgeGoing") : null, facts: null, count: null, host: null };
}

/** 参加予定 区的那一场：报名 / 审核中 / 候补 / 计划里的，取最近一场（同 Web nextGoing）。 */
export function nextGoing(items: readonly MyEventItem[]): MyEventItem | null {
  return items.find((item) => item.status !== "cancelled" && item.status !== "rejected") ?? null;
}

export interface EventsWiden { key: string; icon: IconName; label: string; extra: string; action: string; patch: Partial<EventDiscoverQuery> }

export interface NsEventsData {
  going: { count: number; card: NsCoverCardData } | null;
  listTitle: string;
  cards: NsCoverCardData[];
  empty: { title: string; hint?: string; widen: EventsWiden[] } | null;
  follows: (NsFollowRowData & { href: string })[];
  /** 当前条件下的件数（底部面板「n件を表示」读到之前的初值）。 */
  total: number;
  /** 打开活动卡去哪（eventId → 地址）。 */
  hrefs: Record<string, string>;
}

const EMPTY_DISCOVER: EventDiscoverResponse = { all: [], community: [], planFit: [], planFitTotal: 0, popularityFallback: true, total: 0 };

export function nsEventsData(input: {
  query: EventDiscoverQuery;
  /** 页面すべて = upcoming + past；showcase 继续显式画これから。 */
  all?: boolean;
  discover: EventDiscoverResponse | null;
  /** 默认条件的 discover（フォロー中の主催；当前就是默认条件时传同一份）。 */
  base: EventDiscoverResponse | null;
  upcoming: MyEventsResponse | null;
  past: MyEventsResponse | null;
  /** 搜索词（已去空格）与回答；q 为空 = 不在搜索。data = undefined 表示还没回答。 */
  search: { q: string; data: EventSearchResponse | null | undefined };
  nowMs: number;
}, ctx: CardContext): NsEventsData {
  const { t } = ctx;
  const disc = input.discover ?? EMPTY_DISCOVER;
  const upItems = (input.upcoming?.items ?? []).filter((i) => i.status !== "cancelled" && i.status !== "rejected");
  const mine = new Map(upItems.map((i) => [i.eventId, i] as const));
  const attendedIds = new Set((input.past?.items ?? []).filter((i) => i.status === "attended" || Boolean(i.selfAttendance)).map((i) => i.eventId));
  const goingCount = input.upcoming?.upcomingCount ?? upItems.length;
  const next = nextGoing(upItems);
  const pastMode = input.query.period === "past";
  const q = input.search.q;
  const known = new Map([...disc.all, ...(disc.past ?? [])].map((r) => [r.eventId, r] as const));
  const hrefs: Record<string, string> = {};
  const hrefOf = (id: string, href: string | null | undefined) => { hrefs[id] = href && href.startsWith("/") ? href : `/events/${encodeURIComponent(id)}`; };

  let cards: NsCoverCardData[];
  let empty: NsEventsData["empty"] = null;
  const showAll = input.all && input.query.period === "upcoming";
  let listTitle = showAll ? t("eventsJourney.allTitlePlain") : t(pastMode ? "events.ns.past" : "events.ns.upcoming");
  if (q) {
    listTitle = t("events.ns.results");
    const hits = input.search.data?.events ?? [];
    cards = hits.map((h) => {
      hrefOf(h.eventId, h.href);
      const ended = Date.parse(h.startsAt) < input.nowMs - DAY / 4;
      const row = known.get(h.eventId);
      if (row) return rowCard(row, mine, attendedIds, ended, ctx);
      const going = h.myStatus === "registered" || h.myStatus === "pending_review";
      return { id: h.eventId, cover: null, ...dateBox(h.startsAt, t), title: h.title, when: nsEventWhen(h.startsAt, h.venue, ctx.language, t),
        badge: going ? t("events.ns.badgeGoing") : ended ? t("events.ns.badgeEnded") : null, facts: h.myStatus === "attended" ? [{ t: t("events.ns.attended") }] : null, count: null, host: null };
    });
    if (input.search.data !== undefined && !cards.length) empty = { title: t("events.ns.noMatch"), widen: [] };
  } else {
    cards = [...disc.all.map((r) => { hrefOf(r.eventId, r.href); return rowCard(r, mine, attendedIds, pastMode, ctx); }),
      ...(showAll ? disc.past ?? [] : []).map((r) => { hrefOf(r.eventId, r.href); return rowCard(r, mine, attendedIds, true, ctx); })];
    if (!cards.length) {
      const widen = pastMode ? [] : nsWiden(disc, input.query, t);
      empty = { title: t(pastMode ? "eventsJourney.pastEmpty" : "events.ns.noMatch"), ...(widen.length ? { hint: t("events.ns.widenHint") } : {}), widen };
    }
  }

  // 参加予定 区：下一场（Orbit 活动用 discover 那一行的事实；不在列表里的用自己的数据）；搜索中 / 開催済み 不画。
  let going: NsEventsData["going"] = null;
  if (!q && !pastMode && next) {
    const row = known.get(next.eventId);
    hrefOf(next.eventId, row?.href ?? next.href);
    going = { count: goingCount, card: row ? rowCard(row, mine, attendedIds, false, ctx) : mineCard(next, ctx) };
    cards = cards.filter((c) => c.id !== next.eventId);
  }

  // フォロー中の主催：默认条件 discover 的 community（following），每个主办方取最近一场。
  const follows: NsEventsData["follows"] = [];
  const seen = new Set<string>();
  for (const row of input.base?.community ?? []) {
    if (row.communityReason !== "following" || !row.organizerId || seen.has(row.organizerId)) continue;
    seen.add(row.organizerId);
    const name = publicOrganizerName(row.organizerName) ?? "";
    const p = tokyo(row.startsAt);
    follows.push({ key: row.organizerId, initial: [...name.trim()][0]?.toUpperCase() ?? "·", avatarSeed: `user:${row.organizerId}`, name, sub: p ? t("events.ns.nextOn", { date: `${p.month}/${p.day}` }) : "",
      href: row.href.startsWith("/") ? row.href : `/events/${encodeURIComponent(row.eventId)}` });
  }

  return { going, listTitle, cards, empty, follows, total: q ? input.search.data?.eventsTotal ?? cards.length : disc.total + (showAll ? disc.pastTotal ?? disc.past?.length ?? 0 : 0), hrefs };
}

const WIDEN_ICON = { period: "calendar", area: "pin", theme: "sliders" } as const;
/** 一张都没有时服务端给的「条件を広げると」（+n件）。 */
export function nsWiden(data: EventDiscoverResponse, query: EventDiscoverQuery, t: EventsT): EventsWiden[] {
  const jt: EventsT = (key, values) => t(`eventsJourney.${key}`, values);
  return (data.widen ?? []).map((w) => {
    const extra = jt("plusN", { n: w.extra });
    if (w.kind === "period") return { key: `period:${w.value}`, icon: WIDEN_ICON.period, label: jt("widenPeriod", { v: periodLabel(w.value as EventDiscoverPeriod, jt) }), extra, action: t("events.ns.change"), patch: { period: w.value as EventDiscoverPeriod } };
    if (w.kind === "area") return { key: `area:${w.value}`, icon: WIDEN_ICON.area, label: jt("widenAddArea", { v: areaLabel(w.value as EventDiscoverArea, jt) }), extra, action: t("events.ns.add"), patch: { areas: [...(query.areas ?? []), w.value as EventDiscoverArea] } };
    return { key: `theme:${w.value}`, icon: WIDEN_ICON.theme, label: jt("widenAddTheme", { v: themeLabel(w.value as EventDiscoverTheme, jt) }), extra, action: t("events.ns.add"), patch: { themes: [...(query.themes ?? []), w.value as EventDiscoverTheme] } };
  });
}

/** 条件写回地址（可分享、返回时还在；与旧 探す 同参数名）。 */
export function eventsQueryParams(query: EventDiscoverQuery, search: string, all = false): Record<string, string> {
  const p: Record<string, string> = {};
  if (!all) p.period = query.period ?? "upcoming";
  if (query.areas?.length) p.areas = query.areas.join(",");
  if (query.themes?.length) p.themes = query.themes.join(",");
  if (query.formats?.length) p.formats = query.formats.join(",");
  if (query.freeOnly) p.freeOnly = "1";
  if (search.trim()) p.q = search.trim();
  return p;
}
