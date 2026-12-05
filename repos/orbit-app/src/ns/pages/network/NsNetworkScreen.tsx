// 人脈 一级页（NS）的数据接入：接原来的人脈数据源，不改接口——
//   useNetworkList（本机镜像 / 服务端分页，与旧页同一查询规则）、useNetworkMerge（计划 / 跟进 id）、useLocalContacts（主卡统计用全部联系人）、
//   contact-delete-queue（详情页删除后回来的「削除しました · 元に戻す」）、network-model（筛选 / 搜索 / 计数）。
// 记忆：页签（表示）、筛选、搜索按账户记在内存里，进详情再回来不丢（同旧页 A-R05-10）。
// 加人入口：名刺スキャン → /contacts/new/scan，招待コード → /contacts/new/invite；交流を記録 → /contacts/log、
// 交換用 QR → 招待コード页（自带二维码）；交流记录使用 network-detail 完整页。
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";

import type { ContactCardDTO, ContactCardSummaryDTO } from "../../../api/contract/contact-card-page";
import { useOrbitAuthSession } from "../../../api/AuthSessionProvider";
import { useToast } from "../../../components/ui";
import { TOAST_DURATION_MS } from "../../../components/ui/toast-model";
import { useLocalContacts } from "../../../hooks/useLocalContacts";
import { useOrbitApiClient } from "../../../hooks/useOrbitApiClient";
import { useRelationshipInboxBadgeCount } from "../../../hooks/useRelationshipInboxBadgeCount";
import { useSyncCoordinatorSession } from "../../../hooks/useSyncedCollection";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { NETWORK_ANALYSIS_UNLOCK_CONTACTS } from "../../../api/compute/network-analysis-page-lock";
import { hiddenDeletedContactIds, subscribeContactDeleteQueue, takeAnnouncedContactDelete, unhideDeletedContact } from "../../../screens/network/contact-delete-queue";
import {
  EMPTY_NETWORK_FILTERS, filtersFromParams, NETWORK_MET_OPTIONS, NETWORK_TOP_INDUSTRIES, industryOptionLabel, networkDirectoryQuery, networkHeaderCounts,
  networkTabCounts, toggleValue, tokyoMonthStart, topFacetOptions, type NetworkFilters, type NetworkTab,
} from "../../../screens/network/network-model";
import { useNetworkList } from "../../../screens/network/useNetworkList";
import { useNetworkMerge } from "../../../screens/network/useNetworkMerge";
import type { NsIllKind } from "../../components";
import { NsNetworkFilterSheet, type NsFilterGroup } from "./NsNetworkFilterSheet";
import { NsNetworkView } from "./NsNetworkView";
import { NsNetworkDeleteToast, NsNetworkEmptyState } from "../network-detail/NsNetworkDetailView";
import { NsNetworkLoadingState } from "../global-states/NsLoadingStates";
import { nsMonthly, nsNetworkRow, nsStrength, nsStrengthCounts, type NsStrength } from "./ns-network-model";
import { useNsSelfAvatar } from "../../self-avatar";
import { useNsNetworkScanQueue } from "./useNsNetworkScanQueue";

const PAGE = 30;
const MET_COPY = { event: "network.metEvent", referral: "network.metReferral", visit: "network.metVisit", other: "network.metOther" } as const;

interface Memory { tab: NetworkTab; filters: NetworkFilters; strengths: NsStrength[]; query: string }
const memory = new Map<string, Memory>();
export function resetNsNetworkMemory(): void { memory.clear(); }

export function NsNetworkScreen({ scopeKey, now = () => Date.now() }: { scopeKey: string; now?: () => number }) {
  const { t, language } = useOrbitLocale();
  // 动态拼出的 key（来源 chip / 要点）用宽类型的 t；key 都在 i18n 里，测试会查。
  const tt = t as unknown as (key: string, values?: Record<string, string | number>) => string;
  const router = useRouter();
  const auth = useOrbitAuthSession();
  const selfAvatar = useNsSelfAvatar();
  const nowMs = now();
  const remembered = memory.get(scopeKey);
  const [tab, setTab] = useState<NetworkTab>(remembered?.tab ?? "all");
  // 人脈分析下钻进来带 ?industry=（同旧页）：预选行业；否则用记住的筛选。
  const params = useLocalSearchParams<{ industry?: string | string[] }>();
  const [filters, setFilters] = useState<NetworkFilters>(() => {
    const fromParams = filtersFromParams(params);
    return fromParams.industries.length ? fromParams : remembered?.filters ?? EMPTY_NETWORK_FILTERS;
  });
  const [strengths, setStrengths] = useState<NsStrength[]>(remembered?.strengths ?? []);
  const [query, setQuery] = useState(remembered?.query ?? "");
  const [filterOpen, setFilterOpen] = useState(false);
  const [shown, setShown] = useState(PAGE);
  useEffect(() => { memory.set(scopeKey, { tab, filters, strengths, query }); }, [scopeKey, tab, filters, strengths, query]);

  const merge = useNetworkMerge();
  const monthStart = tokyoMonthStart(nowMs);
  const [facets, setFacets] = useState<ContactCardSummaryDTO | null>(null);
  const directoryQuery = useMemo(() => networkDirectoryQuery({ query, tab, filters, summary: facets, merge: { goalIds: merge.goalIds, followUpIds: merge.followUpIds, monthStart } }),
    [query, tab, filters, facets, merge.goalIds, merge.followUpIds, monthStart]);
  const list = useNetworkList(directoryQuery);
  const scans = useNsNetworkScanQueue(list.refresh);
  const summary = list.summary ?? facets;
  useEffect(() => { if (list.summary && JSON.stringify(list.summary) !== JSON.stringify(facets)) setFacets(list.summary); }, [list.summary]); // eslint-disable-line react-hooks/exhaustive-deps
  const deleted = useDeletedContacts();

  // 主卡统计（每月新增 / 关系强度）按全部联系人算，不受搜索、筛选影响。
  const local = useLocalContacts();
  const everyone = useMemo<ContactCardDTO[]>(() => (local.available ? local.rows.flatMap((row) => (row.card ? [row.card as ContactCardDTO] : [])) : list.items), [local.available, local.rows, list.items]);
  const goalIds = useMemo(() => new Set(merge.goalIds), [merge.goalIds]);
  const followUpIds = useMemo(() => new Set(merge.followUpIds), [merge.followUpIds]);
  const header = networkHeaderCounts(summary);
  const total = header?.total ?? everyone.length;
  const monthly = nsMonthly(summary?.addedByMonth, everyone, nowMs);
  const unlocked = total >= NETWORK_ANALYSIS_UNLOCK_CONTACTS;
  // 关系强度 = 服务端档位（汇总 tierGroupCounts / 卡片 relationshipTierGroup）；都没有时为 null，不画 4 档、筛选里也不出「関係」。
  const strengthCounts = useMemo(() => nsStrengthCounts(summary?.tierGroupCounts, everyone), [summary?.tierGroupCounts, everyone]);
  // 推荐依据：App 还没有「おすすめの基準」设置项，按默认「プランに合わせる」；有没有计划先用「有计划关联的人」近似。
  const hasPlan = goalIds.size > 0;

  // 「関係」按服务端档位在本机过滤（「要点」不筛选：11-30 设计删了这组，要点是拼出来的，接口不能按它筛）。
  const cards = useMemo(() => list.items.filter((card) => !deleted.ids.has(card.id)).filter((card) => {
    const goalRelated = goalIds.has(card.id) || card.goalRelated === true;
    if (strengths.length) { const tier = nsStrength(card); if (!tier || !strengths.includes(tier)) return false; }
    return true;
  }), [list.items, deleted.ids, strengths, goalIds]);
  const rows = useMemo(() => cards.slice(0, shown).map((card) => {
    const link = merge.links.get(card.id);
    return nsNetworkRow(card, { followUp: followUpIds.has(card.id), goalLabel: link?.label ?? null, goalRelated: goalIds.has(card.id) || card.goalRelated === true, hasPlan, nowMs, t: tt });
  }), [cards, shown, merge.links, followUpIds, goalIds, hasPlan, nowMs, tt]);
  const hasMore = shown < cards.length || list.hasMore;
  const loadMore = () => { if (shown < cards.length) setShown((n) => n + PAGE); else list.loadMore(); };

  const tabCounts = networkTabCounts(summary);
  const industries = topFacetOptions(summary?.industries, NETWORK_TOP_INDUSTRIES);
  const groups: NsFilterGroup[] = [
    { key: "show", label: t("network.ns.groupShow"), single: true, options: [
      { key: "all", label: t("network.tabAll"), count: tabCounts.all }, { key: "goal", label: t("network.tabGoal"), count: tabCounts.goal }, { key: "followUp", label: t("network.tabFollowUp"), count: tabCounts.followUp }] },
    ...(strengthCounts ? [{ key: "strength", label: t("network.ns.groupStrength"), options: [
      { key: "core", label: t("network.ns.strengthCore") }, { key: "active", label: t("network.ns.strengthActiveFilter") }, { key: "fresh", label: t("network.ns.strengthNew") }, { key: "dormant", label: t("network.ns.strengthDormant") }] }] : []),
    { key: "industry", label: t("network.groupIndustry"), options: industries.map((o) => ({ key: o.key, label: industryOptionLabel(o.key, language, t("network.facetOther")), count: o.count })) },
    { key: "met", label: t("network.groupMet"), options: NETWORK_MET_OPTIONS.map((key) => ({ key, label: t(MET_COPY[key]) })) },
  ];
  const selected: Record<string, readonly string[]> = { show: [tab], strength: strengths, industry: filters.industries, met: filters.mets };
  const onToggle = (group: string, option: string) => {
    setShown(PAGE);
    if (group === "show") setTab(option as NetworkTab);
    else if (group === "strength") setStrengths((v) => toggleValue(v, option) as NsStrength[]);
    else if (group === "industry") setFilters((f) => ({ ...f, industries: toggleValue(f.industries, option) }));
    else if (group === "met") setFilters((f) => ({ ...f, mets: toggleValue(f.mets, option) }));
  };
  const clear = () => { setTab("all"); setFilters(EMPTY_NETWORK_FILTERS); setStrengths([]); setShown(PAGE); };
  const filterCount = (tab === "all" ? 0 : 1) + filters.industries.length + filters.mets.length + strengths.length;

  const inboxCount = useRelationshipInboxBadgeCount(scopeKey);
  const meName = auth.user?.name?.trim() || auth.user?.email?.trim() || "";
  const addHref: Record<NsIllKind, string> = { meishi: "/contacts/new/scan", memo: "/contacts/log", qr: "/contacts/new/invite", stack: "/contacts/new/invite" };

  const shell = { searchLabel: t("network.ns.shellSearch"), onSearch: () => router.push((query.trim() ? `/search?q=${encodeURIComponent(query.trim())}` : "/search") as Href), inboxLabel: t("network.ns.shellInbox"), inboxUnread: inboxCount !== undefined,
          onInbox: () => router.push("/inbox" as Href), meLabel: t("network.ns.shellMe"), meInitial: Array.from(meName)[0]?.toUpperCase() ?? "", meSeed: auth.actorId ? `user:${auth.actorId}` : null, meChoice: selfAvatar, onMe: () => router.push("/profile" as Href) };
  const conditions = [
    ...(query.trim() ? [{ id: "query", label: query.trim(), onRemove: () => { setQuery(""); setShown(PAGE); } }] : []),
    ...(tab !== "all" ? [{ id: "show", label: t(tab === "goal" ? "network.tabGoal" : "network.tabFollowUp"), onRemove: () => onToggle("show", "all") }] : []),
    ...strengths.map(value => ({ id: `strength:${value}`, label: t(({ core: "network.ns.strengthCore", active: "network.ns.strengthActiveFilter", fresh: "network.ns.strengthNew", dormant: "network.ns.strengthDormant" } as const)[value]), onRemove: () => onToggle("strength", value) })),
    ...filters.industries.map(value => ({ id: `industry:${value}`, label: industryOptionLabel(value, language, t("network.facetOther")), onRemove: () => onToggle("industry", value) })),
    ...filters.mets.map(value => ({ id: `met:${value}`, label: t(MET_COPY[value as keyof typeof MET_COPY]), onRemove: () => onToggle("met", value) })),
  ];
  const emptyState = list.status === "ready" && !hasMore && !rows.length && conditions.length
    ? <NsNetworkEmptyState conditions={conditions} onClear={() => { clear(); setQuery(""); }} /> : undefined;
  return (
    <>
      {list.status === "loading" && !rows.length && !scans.hasCards ? <NsNetworkLoadingState shell={shell} onAdd={(kind) => router.push(addHref[kind] as Href)}
        query={query} onQuery={setQuery} onFilter={() => setFilterOpen(true)} onRetry={list.refresh} firstMonth={monthly.firstMonth} lastMonth={monthly.lastMonth} /> : <NsNetworkView shell={shell}
        total={total} addedThisMonth={header?.added ?? 0} monthly={monthly.monthly} firstMonth={monthly.firstMonth} lastMonth={monthly.lastMonth}
        strength={unlocked && strengthCounts ? strengthCounts : null}
        onAnalysis={unlocked ? () => router.push("/contacts/dashboard" as Href) : undefined}
        unlockRemaining={unlocked ? null : NETWORK_ANALYSIS_UNLOCK_CONTACTS - total} unlockAt={NETWORK_ANALYSIS_UNLOCK_CONTACTS}
        emptyState={emptyState} rows={rows} pendingScan={scans.pendingScan} scanFailures={scans.scanFailures}
        loadingMore={hasMore || (list.status === "loading" && rows.length === 0)} onEndReached={hasMore ? loadMore : undefined} filterCount={filterCount}
        onRefresh={list.refresh} onAdd={(kind) => router.push(addHref[kind] as Href)} query={query} onQuery={(text) => { setQuery(text); setShown(PAGE); }} onFilter={() => setFilterOpen(true)} filterOpen={filterOpen}
        onOpen={(id) => router.push(`/contacts/${encodeURIComponent(id)}` as Href)} />}
      {deleted.notice ? <NsNetworkDeleteToast name={deleted.notice.name} queued={deleted.notice.queued} onUndo={deleted.undo} /> : null}
      {scans.banner}
      {scans.sheet}
      <NsNetworkFilterSheet visible={filterOpen} onClose={() => setFilterOpen(false)} groups={groups} selected={selected} onToggle={onToggle}
        matched={cards.length} total={total} onClear={clear} onApply={() => setFilterOpen(false)} />
    </>
  );
}

/** 详情页删除后回到名单：Toast「削除しました · 元に戻す」（同旧页 SC-10 / LF12）。 */
function useDeletedContacts() {
  const auth = useOrbitAuthSession();
  const client = useOrbitApiClient();
  const session = useSyncCoordinatorSession(Boolean(auth.actorId));
  const toast = useToast();
  const { t } = useOrbitLocale();
  const [version, setVersion] = useState(0);
  useEffect(() => subscribeContactDeleteQueue(() => setVersion((value) => value + 1)), []);
  const [notice, setNotice] = useState<ReturnType<typeof takeAnnouncedContactDelete>>(null);
  const undoing = useRef(false);
  useEffect(() => {
    const announced = takeAnnouncedContactDelete();
    if (announced) setNotice(announced);
  }, [version]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), TOAST_DURATION_MS);
    return () => clearTimeout(timer);
  }, [notice]);
  const undo = () => {
    if (!notice || undoing.current) return;
    const announced = notice;
    undoing.current = true;
    setNotice(null);
    void (async () => {
      try {
        const stillQueued = announced.queued && session ? await session.cancelOfflineContactDelete(announced.contactId).catch(() => false) : false;
        const restored = stillQueued || (await client.post(`/api/contacts/${encodeURIComponent(announced.contactId)}/restore`)).success;
        if (restored) { unhideDeletedContact(announced.contactId); toast.success(t("network.delete.restored")); }
        else toast.error(t("network.delete.failed"));
      } catch { toast.error(t("network.delete.failed")); }
      finally { undoing.current = false; }
    })();
  };
  const ids = useMemo(() => new Set(hiddenDeletedContactIds()), [version]);
  return { ids, notice, undo };
}
