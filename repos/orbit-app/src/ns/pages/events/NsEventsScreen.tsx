// イベント 一级页（NS · 探す）的数据接入：接原来的活动接口，不改接口（口径同 Web NS 同页，见 ns-events-model.ts 顶部）——
//   /api/events/discover（当前条件；默认条件与ホーム同一地址，共用快照）· /api/events/mine?range=upcoming / past（同ホーム）·
//   /api/events/search（输入停 250ms 再问，同旧 探す）· 絞り込み 面板的件数 = 草稿条件再问一次 discover（同旧 探す）·
//   URL で評価 = 旧評価页同一条 POST /api/events/assessments（读完进结果页 /events/assessments/:id，失败原因由结果页说明）。
// 条件 / 搜索词：进来时读路由参数（period / areas / themes / formats / freeOnly / q，全局搜索「イベントで探す」带 q），
// 之后按账户记在内存里，进详情再回来不丢（同人脈页）。
// 参加イベント / 評価 11-30 起是二级页（events-detail 稿，NSA-2）：在新稿落地前仍由旧页面 EventsHome 显示（/events?tab=going|assess，同 Web nsKeepsOld）。
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useOrbitApiBaseUrl } from "../../../api/ApiBaseUrlProvider";
import { useOrbitAuthSession } from "../../../api/AuthSessionProvider";
import type { EventDiscoverQuery, EventDiscoverResponse } from "../../../api/contract/event-discover";
import type { EventSearchResponse } from "../../../api/contract/event-search";
import type { MyEventsResponse } from "../../../api/contract/events-mine";
import { eventDiscoverResponseSchema } from "../../../api/schema/event-discover";
import { myEventsResponseSchema } from "../../../api/schema/events-mine";
import { openMainTab } from "../../../components/shell-navigation";
import { useApiResource } from "../../../hooks/useApiResource";
import { useRelationshipInboxBadgeCount } from "../../../hooks/useRelationshipInboxBadgeCount";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { coverUri } from "../../../screens/events/v2/event-cover";
import { newIdempotencyKey, useEventsApi } from "../../../screens/events/v2/events-api";
import { useJourneyApi } from "../../../screens/events/v2/journey-api";
import { NsEventsFilterSheet } from "./NsEventsFilterSheet";
import { NsEventsEmptyState } from "./NsEventsEmptyState";
import { NsEventsView, type NsEventsViewProps } from "./NsEventsView";
import { useNsEventsEmptyPreparation } from "./useNsEventsEmptyPreparation";
import { conditionCount, eventsQueryFromParams, eventsQueryParams, NS_EVENTS_DEFAULT_QUERY, nsDiscoverPath, nsEventsData, type EventsT } from "./ns-events-model";
import type { ZodType } from "zod";
import { useNsSelfAvatar } from "../../self-avatar";

const UPCOMING_PATH = "/api/events/mine?range=upcoming";
const PAST_PATH = "/api/events/mine?range=past&limit=50";
const DEFAULT_PATH = nsDiscoverPath(NS_EVENTS_DEFAULT_QUERY);
const POLL_MS = 2_000;
const POLL_LIMIT_MS = 90_000;

interface Memory { query: EventDiscoverQuery; search: string; all: boolean }
const memory = new Map<string, Memory>();
export function resetNsEventsMemory(): void { memory.clear(); }

function parsed<T>(state: { kind: string; data?: unknown }, schema: ZodType<T>): T | null {
  if (state.kind !== "success" && state.kind !== "empty") return null;
  const result = schema.safeParse(state.data);
  return result.success ? result.data : null;
}

export function NsEventsScreen({ scopeKey = "default", now = () => Date.now() }: { scopeKey?: string; now?: () => number } = {}) {
  const { t, language } = useOrbitLocale();
  const tt = t as unknown as EventsT;
  const router = useRouter();
  const auth = useOrbitAuthSession();
  const selfAvatar = useNsSelfAvatar();
  const server = useOrbitApiBaseUrl();
  const nowMs = now();
  const params = useLocalSearchParams<Record<string, string | string[]>>();
  const fromParams = Object.keys(params).some((k) => ["period", "areas", "themes", "formats", "freeOnly", "q"].includes(k));
  const remembered = fromParams ? undefined : memory.get(scopeKey);
  const [query, setQuery] = useState<EventDiscoverQuery>(() => remembered?.query ?? eventsQueryFromParams(params));
  const [search, setSearch] = useState(() => remembered?.search ?? (typeof params.q === "string" ? params.q : ""));
  // 12-02 用户定：无 period / 旧 period=all = すべて；显式 period 保留筛选。
  const period = Array.isArray(params.period) ? params.period[0] : params.period;
  const [all, setAll] = useState(() => remembered?.all ?? (!period || period === "all"));
  useEffect(() => { memory.set(scopeKey, { query, search, all }); }, [scopeKey, query, search, all]);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    router.setParams({ period: undefined, areas: undefined, themes: undefined, formats: undefined, freeOnly: undefined, q: undefined, ...eventsQueryParams(query, search, all) });
  }, [query, search, all, router]);

  // 读取
  const path = nsDiscoverPath(query);
  const discoverRead = useApiResource<unknown>(path, () => false);
  const baseRead = useApiResource<unknown>(DEFAULT_PATH, () => false, { enabled: path !== DEFAULT_PATH });
  const upcomingRead = useApiResource<unknown>(UPCOMING_PATH, () => false);
  const pastRead = useApiResource<unknown>(PAST_PATH, () => false);
  const discover = parsed(discoverRead, eventDiscoverResponseSchema as ZodType<EventDiscoverResponse>);
  const base = path === DEFAULT_PATH ? discover : parsed(baseRead, eventDiscoverResponseSchema as ZodType<EventDiscoverResponse>);
  const upcoming = parsed(upcomingRead, myEventsResponseSchema as ZodType<MyEventsResponse>);
  const past = parsed(pastRead, myEventsResponseSchema as ZodType<MyEventsResponse>);

  // 搜索：输入停 250ms 再问；旧回答在新回答到之前保留（不闪空）。
  const journey = useJourneyApi();
  const q = search.trim();
  const [hits, setHits] = useState<{ q: string; data: EventSearchResponse | null } | null>(null);
  useEffect(() => {
    if (!q) { setHits(null); return; }
    let live = true;
    const timer = setTimeout(() => { void journey.search(q.slice(0, 100), 20).then((r) => { if (live) setHits({ q, data: r.ok ? r.data : null }); }); }, 250);
    return () => { live = false; clearTimeout(timer); };
  }, [journey, q]);

  // 絞り込み 面板：草稿 + 草稿条件的件数
  const [sheet, setSheet] = useState(false);
  const [draftAll, setDraftAll] = useState(all);
  const [draft, setDraft] = useState<EventDiscoverQuery>(query);
  const [draftCount, setDraftCount] = useState<number | null>(null);
  useEffect(() => {
    if (!sheet) return;
    let live = true;
    setDraftCount(null);
    const timer = setTimeout(() => { void journey.discover({ ...draft, sort: "date" }).then((r) => { if (live) setDraftCount(r.ok ? r.data.total + (draftAll && draft.period === "upcoming" ? r.data.pastTotal ?? r.data.past?.length ?? 0 : 0) : null); }); }, 150);
    return () => { live = false; clearTimeout(timer); };
  }, [journey, draft, draftAll, sheet]);

  // URL で評価
  const eventsApi = useEventsApi();
  const [url, setUrl] = useState("");
  const [assessing, setAssessing] = useState(false);
  const [assessNote, setAssessNote] = useState<string | null>(null);
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);
  const assess = useCallback(async () => {
    const value = url.trim();
    if (!/^https?:\/\//u.test(value)) { setAssessNote(t("events.ns.assessBadUrl")); return; }
    if (assessing) return;
    setAssessing(true);
    setAssessNote(null);
    const created = await eventsApi.create({ idempotencyKey: newIdempotencyKey(), sourceKind: "url", url: value });
    if (created.ok === false) { setAssessing(false); setAssessNote(t(created.reason === "rate_limited" ? "eventsV2.rateLimited" : "eventsV2.genericError")); return; }
    const started = Date.now();
    let status = created.data.status;
    while (status === "reading" && alive.current && Date.now() - started < POLL_LIMIT_MS) {
      await new Promise((resolve) => setTimeout(resolve, POLL_MS));
      const detail = await eventsApi.detail(created.data.id);
      if (detail.ok) status = detail.data.status;
    }
    if (!alive.current) return;
    setAssessing(false);
    setUrl("");
    router.push(`/events/assessments/${encodeURIComponent(created.data.id)}` as Href);
  }, [assessing, eventsApi, router, t, url]);

  const data = useMemo(() => nsEventsData({
    query, all, discover, base, upcoming, past, nowMs,
    search: { q, data: q ? (hits?.q === q ? hits.data : undefined) : undefined },
  }, { language, t: tt, cover: (u) => coverUri(u, server.baseUrl) }), [query, all, discover, base, upcoming, past, nowMs, q, hits, language, tt, server.baseUrl]);
  const followHref = useMemo(() => new Map(data.follows.map((f) => [f.key, f.href] as const)), [data.follows]);

  const inboxCount = useRelationshipInboxBadgeCount(scopeKey);
  const meName = auth.user?.name?.trim() || auth.user?.email?.trim() || "";
  const loading = discoverRead.kind === "loading" && !discover;
  const refresh = () => { discoverRead.refresh(); upcomingRead.refresh(); pastRead.refresh(); if (path !== DEFAULT_PATH) baseRead.refresh(); };
  const empty: NsEventsViewProps["empty"] = loading || !data.empty ? null : { ...data.empty, widen: data.empty.widen.map((w) => ({ ...w, onPress: () => { if (w.patch.period) setAll(false); setQuery({ ...query, ...w.patch }); } })) };
  // D4 画板 39：0 件时整页换成空状态（无期间页签、无列表标题；下面是参加予定的准备清单）。
  const preparation = useNsEventsEmptyPreparation({ enabled: Boolean(empty) && !q, going: data.going, upcoming,
    onEdit: (field) => router.push((field === "intro" ? "/profile/edit?focus=intro" : "/profile/tags?kind=seeking") as Href) });

  // 搜索词打到 0 件时仍留在原页（换整页会重挂输入框、键盘收起），只有条件 0 件才换空状态页。
  const emptyPage = Boolean(empty) && !q;
  const Screen = emptyPage ? NsEventsEmptyState : NsEventsView;

  return (
    <Screen
      {...(emptyPage ? { preparation } : {})}
      shell={{ searchLabel: t("network.ns.shellSearch"), onSearch: () => router.push((q ? `/search?q=${encodeURIComponent(q)}` : "/search") as Href), inboxLabel: t("network.ns.shellInbox"), inboxUnread: inboxCount !== undefined,
        onInbox: () => router.push("/inbox" as Href), meLabel: t("network.ns.shellMe"), meInitial: Array.from(meName)[0]?.toUpperCase() ?? "", meSeed: auth.actorId ? `user:${auth.actorId}` : null, meChoice: selfAvatar, onMe: () => router.push("/profile" as Href) }}
      going={data.going}
      search={search}
      onSearch={setSearch}
      filterCount={conditionCount(query, all)}
      filterOpen={sheet}
      onFilter={() => { setDraft(query); setDraftAll(all); setSheet(true); }}
      listTitle={data.listTitle}
      period={all ? "all" : query.period === "past" ? "past" : "upcoming"}
      onPeriod={value => { setAll(value === "all"); setQuery({ ...query, period: value === "past" ? "past" : "upcoming" }); }}
      // 读取中：列表先空（骨架属 NSW4 全局状态稿，接入前不画近似骨架，同 Web）。
      cards={loading ? [] : data.cards}
      empty={empty}
      assess={{ url, onUrl: (text) => { setUrl(text); setAssessNote(null); }, onSubmit: () => void assess(), busy: assessing, note: assessNote }}
      follows={data.follows}
      // 关注列表页还没有（NSA-2）：不画「すべて見る」；一行 = 该主办方的下一场。
      onFollow={(key) => { const href = followHref.get(key); if (href) router.push(href as Href); }}
      onEvent={(id) => router.push((data.hrefs[id] ?? `/events/${encodeURIComponent(id)}`) as Href)}
      onMyEvents={() => openMainTab(router, "/events?tab=going")}
      onRefresh={refresh}
      sheet={<NsEventsFilterSheet visible={sheet} onClose={() => setSheet(false)} draft={draft} all={draftAll} onChange={setDraft} onPeriod={() => setDraftAll(false)} count={draftCount ?? data.total}
        onClear={() => { setDraftAll(true); setDraft({ ...NS_EVENTS_DEFAULT_QUERY, areas: [], themes: [], formats: [] }); }} onApply={() => { setAll(draftAll); setQuery(draft); setSheet(false); }} />}
    />
  );
}
