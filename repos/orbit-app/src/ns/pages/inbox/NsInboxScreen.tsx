// 受信箱 一级页（NS）：接原来的数据（旧 RelationshipInboxScreen 的数据部分原样搬来）——
//   对话 = 本机镜像（useLocalRelationshipConversations）或网络会话摘要（每 15 秒）+ 离线发件箱（useRelationshipMessageOutbox）叠加；
//   未读数 = /api/inbox/summary（两边都在本机时在本机算）；通知 = useNotificationInbox（本机镜像 / 网络、種類、既读、采纳、稍后）；
//   確認待ち = 还在等确认的 iOrbit 卡 / 外部提议（useAgentCardStates）。
// 旧地址参数里新稿还没有画板的流程（?deliveryId 推送打开、?participantName / ?organization / ?contactId 新建会话、?open= 打开某条）交给旧页面。
import AsyncStorage from "@react-native-async-storage/async-storage";
import { type Href, useIsFocused, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { RefreshControl } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useOrbitApiBaseUrl } from "../../../api/ApiBaseUrlProvider";
import { useOrbitAuthSession } from "../../../api/AuthSessionProvider";
import type { InboxNotificationDTO } from "../../../api/contract/inbox-notifications";
import { MESSAGE_STATE_FOREGROUND_REFRESH_MS, subscribeMessageStateInvalidation } from "../../../api/message-state";
import { inboxSummarySchema } from "../../../api/schema/inbox-summary";
import { relationshipUnreadSummarySchema } from "../../../api/schema/relationship-unread-summary";
import { UnsentEndedNotice } from "../../../components/RelationshipOutboxViews";
import { openMainTab } from "../../../components/shell-navigation";
import { usePullRefresh } from "../../pull-refresh";
import { useLocalContacts } from "../../../hooks/useLocalContacts";
import { useLocalRelationshipConversations } from "../../../hooks/useLocalRelationshipMessages";
import { useOrbitApiClient } from "../../../hooks/useOrbitApiClient";
import { useRelationshipMessageOutbox } from "../../../hooks/useRelationshipMessageOutbox";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { appPerformanceInput, isAppPerformanceEnabled, markAppPerformance } from "../../../performance/app-performance";
import { useAgentCardStates, waitsForClick } from "../../../screens/inbox/AgentInboxEntries";
import { firstParam, localResourceState, useInboxIdentity, useInboxRequests, useInboxResource } from "../../../screens/inbox/inbox-requests";
import { RelationshipInboxScreen } from "../../../screens/inbox/RelationshipInboxScreen";
import { useNotificationInbox } from "../../../screens/inbox/useNotificationInbox";
import { inboxAppTargetHref } from "../../../view-models/inbox-target";
import { endedConversationMessages, overlayOutboxOnSummaryPage } from "../../../view-models/relationship-outbox";
import { localConversationSummaryPage, localRelationshipUnreadTotal } from "../../../view-models/relationship-local";
import { conversationSummaryView, decodeConversationSummaryPage } from "../../../view-models/relationship-pages";
import { nsContactAvatarChoice } from "../../avatar-model";
import { NsOfflineLine } from "../../inbox-components";
import { NsTabScreen } from "../../NsTabScreen";
import { useNsSelfAvatar } from "../../self-avatar";
import { NsToast } from "../../task-components";
import { nsSize, nsTabBarBottom } from "../../tokens";
import { NsNotificationAboutSheet, NsNotificationList, NsNotificationTools } from "./NsNotificationViews";
import { NsNotificationKindPicker } from "./NsNotificationKindPicker";
import { NsNotificationLiveStatus } from "./NsNotificationLiveStatus";
import { NsNotificationPreferences } from "./NsNotificationPreferences";
import { notificationCopies } from "./NsNotificationModel";
import { NsText } from "../../NsText";
import { NsFailureCard } from "../global-states/NsFailureCard";
import { UiPressable } from "../../../components/ui/Pressable";
import { useNsTheme } from "../../theme";
import { nsFilterLabelKey, NsInboxDetailSheet } from "./NsInboxSheets";
import { NsInboxView } from "./NsInboxView";
import { nsDecision, nsInboxKeepsOld, nsInboxTabParam, nsInitial, nsListTime, nsNotifDetail, nsNotifRow, NS_NOTIF_FILTERS, type NsInboxData, type NsInboxTab, type NsNotifFilter } from "./ns-inbox-model";

const SOURCE_KEYS = {
  task: "inbox.ns.srcTask", reminder_plan: "inbox.ns.srcTask", schedule: "inbox.ns.srcSchedule", appointment: "inbox.ns.srcAppointment", message: "inbox.ns.srcMessage",
  contact: "inbox.ns.srcContact", connection: "inbox.ns.srcContact", note: "inbox.ns.srcNote",
  event_deadline: "inbox.ns.srcEvent", event_prep: "inbox.ns.srcEvent", event_pick: "inbox.ns.srcEvent", event_host_notice: "inbox.ns.srcEvent", event_contact_request: "inbox.ns.srcEvent",
} as const;

export function NsInboxScreen() {
  const params = useLocalSearchParams<{ contactId?: string | string[]; deliveryId?: string | string[]; organization?: string | string[]; participantName?: string | string[]; tab?: string | string[]; filter?: string | string[]; open?: string | string[] }>();
  const legacy = { deliveryId: firstParam(params.deliveryId), participantName: firstParam(params.participantName), organization: firstParam(params.organization), contactId: firstParam(params.contactId) };
  const keepsOld = nsInboxKeepsOld(legacy);
  const { actorId, ready, scopeKey } = useInboxIdentity("ns");
  if (keepsOld) return <RelationshipInboxScreen />;
  if (!ready) return <NsInboxShellOnly />;
  return <ScopedNsInbox key={scopeKey} actorId={actorId} scopeKey={scopeKey} openId={firstParam(params.open) || null} requestedTab={firstParam(params.open) ? "notif" : nsInboxTabParam(firstParam(params.tab))} requestedFilter={NS_NOTIF_FILTERS.find(f => f === firstParam(params.filter)) ?? null} />;
}

/** 读取中：外壳照常，主区先空（骨架属全局状态稿，同其他新风格页）。 */
function NsInboxShellOnly() {
  const { t } = useOrbitLocale();
  const shell = useShell();
  return <NsTabScreen testID="ns-inbox" tab={null} title={t("inbox.ns.title")} shell={{ ...shell, inboxOn: true }}>{null}</NsTabScreen>;
}

function useShell() {
  const { t } = useOrbitLocale();
  const router = useRouter();
  const auth = useOrbitAuthSession();
  const selfAvatar = useNsSelfAvatar();
  const meName = auth.user?.name?.trim() || auth.user?.email?.trim() || "";
  return {
    searchLabel: t("network.ns.shellSearch"), onSearch: () => router.push("/search" as Href), inboxLabel: t("network.ns.shellInbox"), inboxUnread: false, onInbox: () => undefined,
    meLabel: t("network.ns.shellMe"), meInitial: Array.from(meName)[0]?.toUpperCase() ?? "", meSeed: auth.actorId ? `user:${auth.actorId}` : null, meChoice: selfAvatar, onMe: () => router.push("/profile" as Href),
  };
}

/** 自己人脈里的人（会话的 contactId → 名字 / 会社 · 役職 / 自选人像）。名字规则同 useConversationContactNames（QA-C3）。 */
export function useNsConversationContacts() {
  const contacts = useLocalContacts(false);
  return useMemo(() => {
    const map = new Map<string, { name: string; sub: string; choice: ReturnType<typeof nsContactAvatarChoice> }>();
    for (const row of contacts.rows) {
      const card = row.card;
      const name = card?.displayName?.trim();
      if (!card || !name) continue;
      const entry = { name, sub: [card.organization?.trim(), card.role?.trim()].filter(Boolean).join(" · "), choice: nsContactAvatarChoice(card) };
      map.set(row.id, entry);
      if (card.id) map.set(card.id, entry);
    }
    return (contactId: string) => map.get(contactId);
  }, [contacts.rows]);
}

function ScopedNsInbox({ actorId, scopeKey, openId, requestedTab, requestedFilter }: { actorId: string; scopeKey: string; openId: string | null; requestedTab: NsInboxTab | null; requestedFilter: NsNotifFilter | null }) {
  // 性能采样（同旧页）：每次提交记一条 app.react_commit / app.inbox（只在开了性能开关时）。
  const renderStartedAt = isAppPerformanceEnabled() ? globalThis.performance.now() : 0;
  useEffect(() => {
    if (!isAppPerformanceEnabled()) return;
    markAppPerformance({ ...appPerformanceInput("app.react_commit", "app.inbox"), durationMs: globalThis.performance.now() - renderStartedAt, failed: false });
  });
  const { t, language } = useOrbitLocale();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const server = useOrbitApiBaseUrl();
  const shell = useShell();
  const { c } = useNsTheme();
  const cp = notificationCopies[language];
  const [aboutOpen, setAboutOpen] = useState(false);
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const { clientGet, clientPost, isCurrent } = useInboxRequests(scopeKey);
  const typedInbox = useNotificationInbox(actorId, clientGet, clientPost, isCurrent, requestedFilter === "secretary" ? "secretary" : null);
  useEffect(() => { if (requestedFilter) typedInbox.setFilter(requestedFilter); }, [requestedFilter, typedInbox.setFilter]);
  const agentClient = useOrbitApiClient({ scopeKey });
  const focused = useIsFocused();
  const cardStates = useAgentCardStates(agentClient, typedInbox.data?.items, focused ? "focused" : "away");

  // ——— 页签（同旧页：?tab= 优先，其次记住的上次页签）———
  const [tab, setTabState] = useState<NsInboxTab>(requestedTab ?? "msg");
  const chosen = useRef(false);
  useEffect(() => { if (requestedTab) setTabState(requestedTab); }, [requestedTab]);
  const preferenceKey = JSON.stringify(["orbit.inbox.tab", server.baseUrl, actorId]);
  useEffect(() => {
    let current = true;
    void AsyncStorage.getItem(preferenceKey).then((value) => {
      if (current && !chosen.current && !requestedTab && (value === "alerts" || value === "threads")) setTabState(value === "alerts" ? "notif" : "msg");
    }).catch(() => {});
    return () => { current = false; };
  }, [preferenceKey, requestedTab]);
  const setTab = (next: NsInboxTab) => {
    if (!isCurrent()) return;
    chosen.current = true;
    setTabState(next);
    router.setParams({ tab: next === "notif" ? "notifications" : "messages" });
    void AsyncStorage.setItem(preferenceKey, next === "notif" ? "alerts" : "threads").catch(() => {});
  };

  // ——— 对话（Sprint 0119 本机镜像 / 网络；Sprint 0135 发件箱叠加）———
  const [cursor, setCursor] = useState<string | null>(null);
  const [earlier, setEarlier] = useState<{ cursor: string | null; items: unknown[] }[]>([]);
  const localThreads = useLocalRelationshipConversations();
  const threadsFromDevice = localThreads.available && localThreads.freshness.readable;
  const threadsOffline = threadsFromDevice && localThreads.freshness.offline;
  const outbox = useRelationshipMessageOutbox(localThreads);
  const localConversationIds = useMemo(() => localThreads.conversations.map((row) => row.conversationId), [localThreads.conversations]);
  const endedOutbox = threadsFromDevice && !localThreads.freshness.loading ? endedConversationMessages(outbox.messages, localConversationIds) : [];
  const localPage = useMemo(() => {
    if (!threadsFromDevice) return null;
    const page = localConversationSummaryPage(localThreads.conversations, actorId, localThreads.freshness.lastSyncedAt ?? new Date(0).toISOString());
    return page ? overlayOutboxOnSummaryPage(page, outbox.messages, actorId) : null;
  }, [threadsFromDevice, localThreads.conversations, actorId, localThreads.freshness.lastSyncedAt, outbox.messages]);
  const networkState = useInboxResource(
    `/api/relationship-communication/conversation-summaries?limit=20${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`,
    (data) => decodeConversationSummaryPage(data, actorId)?.items.length === 0,
    clientGet, isCurrent, { isValid: (data) => decodeConversationSummaryPage(data, actorId) !== null, refreshIntervalMs: MESSAGE_STATE_FOREGROUND_REFRESH_MS, enabled: !localThreads.available },
  );
  const state = localThreads.available ? localResourceState(localThreads, localPage, !localPage?.items.length, t("inbox.requestFailed")) : networkState;
  const unreadState = useInboxResource("/api/relationship-communication/unread-summary", () => false, clientGet, isCurrent, {
    isValid: (data) => { const parsed = relationshipUnreadSummarySchema.safeParse(data); return parsed.success && parsed.data.actorId === actorId; },
    refreshIntervalMs: MESSAGE_STATE_FOREGROUND_REFRESH_MS, enabled: !localThreads.available,
  });
  const unread = relationshipUnreadSummarySchema.safeParse(unreadState.kind === "success" ? unreadState.data : null);
  const unifiedState = useInboxResource("/api/inbox/summary", () => false, clientGet, isCurrent, {
    isValid: (data) => { const parsed = inboxSummarySchema.safeParse(data); return parsed.success && parsed.data.actorId === actorId; },
    refreshIntervalMs: MESSAGE_STATE_FOREGROUND_REFRESH_MS,
    enabled: !threadsOffline && !typedInbox.offline && !(threadsFromDevice && typedInbox.fromDevice),
  });
  const unified = inboxSummarySchema.safeParse(unifiedState.kind === "success" ? unifiedState.data : null);
  const countsOnDevice = threadsFromDevice && typedInbox.fromDevice;
  const messagesUnread = !threadsOffline && !countsOnDevice && unified.success ? unified.data.messagesUnread : threadsFromDevice ? localRelationshipUnreadTotal(localThreads.conversations)
    : unread.success && unread.data.actorId === actorId ? unread.data.unreadTotal : 0;
  const notificationsUnread = !typedInbox.offline && !countsOnDevice && unified.success ? unified.data.notificationsUnread : typedInbox.data?.unreadCount ?? 0;
  const localThreadsRefresh = localThreads.refresh;
  useEffect(() => {
    if (!localThreads.available || !isCurrent()) return;
    const timer = setInterval(() => { void localThreadsRefresh(); }, MESSAGE_STATE_FOREGROUND_REFRESH_MS);
    return () => clearInterval(timer);
  }, [localThreads.available, localThreadsRefresh, isCurrent]);
  useEffect(() => subscribeMessageStateInvalidation(state.refresh), [state.refresh]);
  useEffect(() => subscribeMessageStateInvalidation(unreadState.refresh), [unreadState.refresh]);
  const conversationsData = state.kind === "success" || state.kind === "empty" ? state.data : null;
  const page = decodeConversationSummaryPage(conversationsData, actorId);
  const contacts = useNsConversationContacts();
  const contactName = useCallback((id: string) => contacts(id)?.name, [contacts]);
  // 网络读的会话一次 20 条：滑到底读下一批，前面几批留在列表里（旧页是翻页）。
  const pages = useMemo(() => {
    const all = [...earlier.flatMap((e) => e.items), ...(page?.items ?? [])] as NonNullable<typeof page>["items"];
    const seen = new Set<string>();
    return all.filter((it) => (seen.has(it.conversationId) ? false : (seen.add(it.conversationId), true)));
  }, [earlier, page]);
  const view = page ? conversationSummaryView({ ...page, items: pages }, actorId, language, contactName) : null;
  const nextCursor = page?.nextCursor ?? null;
  const loadMoreThreads = () => {
    if (!nextCursor || !page || !isCurrent() || state.kind === "loading" || state.refreshing) return;
    setEarlier((list) => [...list, { cursor, items: [...page.items] }]);
    setCursor(nextCursor);
  };

  // ——— 搜索 ———
  const [search, setSearch] = useState("");
  const q = search.trim().toLocaleLowerCase();
  const threads = (view?.conversations ?? []).map((c, i) => {
    const item = pages[i]!;
    const who = contacts(c.contactId);
    return { id: c.id, initial: nsInitial(c.name), seed: c.contactId || c.id, choice: who?.choice ?? null, name: c.name, preview: c.preview,
      time: nsListTime(item.lastMessage?.sentAt ?? item.updatedAt, t), unread: c.unreadCount };
  }).filter((r) => !q || `${r.name} ${r.preview}`.toLocaleLowerCase().includes(q));

  // ——— 通知 ———
  const items = typedInbox.data?.items ?? [];
  const waiting = typedInbox.filter === "all" && cardStates ? items.filter((n) => waitsForClick(n, cardStates)) : [];
  const rest = items.filter((n) => !waiting.includes(n));
  const now = new Date();
  const data: NsInboxData = {
    unread: messagesUnread + notificationsUnread, week: null, counts: { msg: messagesUnread, notif: notificationsUnread },
    fresh: state.kind === "empty" && !earlier.length && !nextCursor && !q,
    threads, threadsMore: Boolean(nextCursor) && !q,
    notifs: rest.map((n) => nsNotifRow(n, t, now)), notifsMore: Boolean(typedInbox.data?.nextCursor),
    decisions: waiting.map((n) => nsDecision(n, t, now)),
  };

  // ——— 动作 ———
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = useCallback((text: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast(text);
    toastTimer.current = setTimeout(() => setToast(null), 5000);
  }, []);
  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);
  // 读不到（还没有数据）画在列表里；已有数据时的失败（标已读 / 动作冲突）用 Toast。
  const hasNotifData = Boolean(typedInbox.data);
  useEffect(() => { if (typedInbox.error && hasNotifData) showToast(typedInbox.error); }, [typedInbox.error, hasNotifData, showToast]);

  // 有去处的通知直接去那里（路上标记已读）；iOrbit 卡 / 外部提议 / 定期タスク的结果与没有去处的 → 旧通知详情页（同旧页 openNotification）。
  const goNotification = (item: InboxNotificationDTO) => {
    if (!isCurrent()) return;
    const href = item.target.status === "available" ? inboxAppTargetHref(item.target.href) : null;
    if (!href) { router.push(`/inbox/notifications/${encodeURIComponent(item.id)}${typedInbox.filter === "secretary" ? "?filter=secretary" : ""}` as Href); return; }
    if (!item.readAt && item.actions.includes("read") && !typedInbox.offline) void typedInbox.act(item, "read");
    router.push(href as Href);
  };
  const [detailId, setDetailId] = useState<string | null>(null);
  const detailItem = detailId ? items.find((n) => n.id === detailId) ?? null : null;
  const detailHref = detailItem && detailItem.target.status === "available" ? inboxAppTargetHref(detailItem.target.href) : null;
  const detail = detailItem ? nsNotifDetail(detailItem, detailHref, t, (kind) => { const key = SOURCE_KEYS[kind as keyof typeof SOURCE_KEYS]; return key ? t(key) : null; }) : null;
  const openNotif = (id: string) => {
    const item = items.find((n) => n.id === id);
    if (!item) return;
    if (item.kind === "suggestion" && !nsNotifDetail(item, null, t, () => null).legacy) {
      router.push(`/inbox/notifications/${encodeURIComponent(item.id)}${typedInbox.filter === "secretary" ? "?filter=secretary" : ""}` as Href); return;
    }
    // 卡类条目（iOrbit 的确认卡 / 外部提议 / 定期タスク的结果）详情在旧页面里处理。
    if (nsNotifDetail(item, null, t, () => null).legacy) { goNotification(item); return; }
    if (!item.readAt && item.actions.includes("read") && item.target.status === "available" && !typedInbox.offline) void typedInbox.act(item, "read");
    setDetailId(id);
  };
  const actDetail = (key: "open" | "accept" | "snooze" | "read") => {
    if (!detailItem) return;
    if (key === "open") { setDetailId(null); goNotification(detailItem); return; }
    void typedInbox.act(detailItem, key);
    setDetailId(null);
  };
  // AG15：?open=<来源或目标 id>（任务页「受信箱で見る」）——列表里有那一条时打开一次（同旧 NotificationInboxList）。
  const opened = useRef<string | null>(null);
  useEffect(() => {
    if (!openId || opened.current === openId) return;
    const match = items.find((n) => n.sources[0]?.sourceId === openId || n.target.id === openId);
    if (match) { opened.current = openId; openNotif(match.id); }
  }, [openId, items]); // eslint-disable-line react-hooks/exhaustive-deps
  const [kindOpen, setKindOpen] = useState(false);
  const pickKind = (f: NsNotifFilter) => { typedInbox.setFilter(f); router.setParams({ filter: f }); };
  const refreshAll = () => { if (!isCurrent()) return; state.refresh(); setCursor(null); setEarlier([]); unreadState.refresh(); typedInbox.refresh(); };
  const pull = usePullRefresh(state.refreshing || typedInbox.busy, refreshAll);
  const notif = tab === "notif";
  const notice = notif
    ? (typedInbox.offline ? <NsOfflineLine lastSyncedAt={typedInbox.lastSyncedAt} t={t as never} language={language} /> : null)
    : <>
      {threadsOffline ? <NsOfflineLine lastSyncedAt={localThreads.freshness.lastSyncedAt} queued={outbox.enabled} t={t as never} language={language} /> : null}
      <UnsentEndedNotice messages={endedOutbox} onDiscard={(ids) => { void outbox.discard(ids).catch(() => undefined); }} />
    </>;

  if (preferencesOpen) return <NsNotificationPreferences onBack={() => setPreferencesOpen(false)} />;
  const completeFew = Boolean(typedInbox.data) && !typedInbox.data?.nextCursor && !data.decisions.length && data.notifs.length <= 2 && typedInbox.filter === "all";
  const notificationFailed = !typedInbox.data && Boolean(typedInbox.error) && !typedInbox.offline;
  return (
    <NsInboxView
      notificationTools={!typedInbox.data ? undefined : completeFew && !data.notifs.length ? null : <NsNotificationTools label={t("inbox.ns.kindIs", { v: t(nsFilterLabelKey(typedInbox.filter as NsNotifFilter)) })} onKind={() => setKindOpen(true)} onMarkAll={() => void typedInbox.markRead()} disabled={typedInbox.offline || typedInbox.busy || !items.some(n => !n.readAt && n.actions.includes("read"))} markAllLabel={typedInbox.offline ? `${t("inbox.ns.markAll")} · ${t("sync.needsNetwork")}` : undefined} selected={kindOpen} />}
      notificationBody={notificationFailed ? <NsFailureCard kind="retry" onRetry={typedInbox.refresh} retrying={typedInbox.busy} />
        : completeFew ? <NsNotificationList rows={data.notifs} empty={!data.notifs.length} onOpen={openNotif} status={!data.notifs.length ? <NsNotificationLiveStatus actorId={actorId} clientGet={clientGet} clientPost={clientPost} isCurrent={isCurrent} onPreferences={() => setPreferencesOpen(true)} /> : undefined} /> : undefined}
      messageAbout={<UiPressable accessibilityRole="button" accessibilityLabel={cp.about} onPress={() => setAboutOpen(true)} style={{alignSelf:"flex-end",paddingHorizontal:14}}><NsText maxFontSizeMultiplier={1} style={{fontSize:12,lineHeight:20,color:c.ink2}}>{cp.about} ›</NsText></UiPressable>}
      shell={shell} data={data} tab={tab} onTab={setTab} search={search} onSearch={setSearch}
      kindLabel={t("inbox.ns.kindIs", { v: t(nsFilterLabelKey(typedInbox.filter as NsNotifFilter)) })} onKind={() => setKindOpen(true)}
      onMarkAll={() => void typedInbox.markRead()} markAllOffline={typedInbox.offline} markAllDisabled={typedInbox.offline || typedInbox.busy || !items.some((n) => !n.readAt && n.actions.includes("read"))}
      onOpenThread={(id) => { if (isCurrent()) router.push(`/inbox/${encodeURIComponent(id)}` as Href); }}
      onOpenNotif={openNotif}
      onReview={(id) => { const item = items.find((n) => n.id === id); if (item) goNotification(item); }}
      onSkip={() => undefined}
      onScan={() => router.push("/contacts/new/scan" as Href)} onNetwork={() => openMainTab(router, "/contacts")}
      noMatch={notif ? typedInbox.filter !== "all" : Boolean(q) && !threads.length}
      onEndReached={notif ? (typedInbox.data?.nextCursor ? () => void typedInbox.more() : undefined) : nextCursor && !q ? loadMoreThreads : undefined}
      notice={notice}
      msgState={state.kind === "loading" && !earlier.length ? { kind: "loading" } : state.kind === "failure" || state.kind === "offline" ? { kind: "error", message: state.error.message, retryLabel: t("common.retry"), onRetry: refreshAll } : undefined}
      notifState={!typedInbox.data ? typedInbox.error ? { kind: "error", message: typedInbox.error, retryLabel: t("common.retry"), onRetry: typedInbox.refresh } : { kind: "loading" } : undefined}
      refreshControl={<RefreshControl onRefresh={pull.onRefresh} refreshing={pull.refreshing} />}
      sheet={<>
        {kindOpen && notif ? <NsNotificationKindPicker actorId={actorId} visible value={typedInbox.filter as NsNotifFilter} onPick={pickKind} onClose={() => setKindOpen(false)} /> : null}
        <NsNotificationAboutSheet visible={aboutOpen} onClose={() => setAboutOpen(false)} />
        <NsInboxDetailSheet detail={notif ? detail : null} onClose={() => setDetailId(null)} onAct={actDetail} />
      </>}
      toast={toast ? <NsToast testID="ns-inbox-toast" text={toast} bottom={nsTabBarBottom(insets.bottom) + nsSize.tabHeight + 14} /> : null}
    />
  );
}
