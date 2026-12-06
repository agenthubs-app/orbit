// ホーム 一级页（NS）的数据接入：接原来首页的数据源，不改接口——
//   人脈：useLocalContacts（本机名录，同旧「人脈」卡；无本机镜像时读 /api/contacts/summary）
//   参加イベント / 会場モード：/api/events/mine（upcoming / past，同旧「次のイベント」卡与活动页）
//   活动横滑：/api/events/discover（同 探す）
//   今日やること：useTodoPage（与 Task 页共用的 /api/todo/page 副本）
//   iOrbit 提醒卡：秘书提醒 = 本机受信箱上的 buildSecretaryPreview（同旧「秘書」卡；无镜像时读 /api/inbox/secretary/preview）
//   紹介カード：/api/profile（self-profile 副本，同旧问候里的名字）
//   はじめの 2 ステップ：/api/home/guide-progress（人脈 · プラン 两项）+ /api/guide/state（× 关掉 = bannerCollapsed）
//   iOS 桌面小组件：useHomeWidgetSnapshot（与旧首页同一份发布逻辑）
//   ホームを編集（/home?edit=1，G2b）：GET/PUT /api/home/layout 的 layout.app（useNsHomeLayout）；追加ウィジェット 判断待ち / 次の一手 = 同一份 todo page，
//   今週の予定 = 日历周视图数据源，最近のメモ = メモ 本机镜像（NsHomeWidgetsLive，只在显示时读）。
// 设计稿上有、现有数据没有的（不编造，这些块不画）：今月の名刺交換 / 交流の記録 两格小数字；提醒卡里「谁在哪桌」的头像行
// （秘书提醒只有一句理由，画成一行字）；提醒卡「話題を作る」带着问题打开 iOrbit（App 的 iOrbit 页不收预填问题，现在只打开 iOrbit）。
import * as Crypto from "expo-crypto";
import { useFocusEffect, useLocalSearchParams, useRouter, type Href } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { z } from "zod";

import { useOrbitApiBaseUrl } from "../../../api/ApiBaseUrlProvider";
import { useOrbitAuthSession } from "../../../api/AuthSessionProvider";
import { buildSecretaryPreview } from "../../../api/compute/secretary-source";
import { localInboxList } from "../../../api/compute/inbox-local";
import type { ContactCardDTO, ContactCardSummaryDTO } from "../../../api/contract/contact-card-page";
import type { EventDiscoverResponse } from "../../../api/contract/event-discover";
import type { MyEventsResponse } from "../../../api/contract/events-mine";
import type { TodoDecisionItem } from "../../../api/contract/todo-page";
import type { InboxNotificationDTO } from "../../../api/contract/inbox-notifications";
import type { SecretaryPreviewDTO } from "../../../api/contract/secretary-preview";
import { contactCardSummarySchema } from "../../../api/schema/contact-card-page";
import { eventDiscoverResponseSchema } from "../../../api/schema/event-discover";
import { myEventsResponseSchema } from "../../../api/schema/events-mine";
import { secretaryPreviewSchema } from "../../../api/schema/secretary-preview";
import { saveTaskPlanDemoCollapse } from "../../../api/task-plan-demo";
import { isTabPageHref, openMainTab } from "../../../components/shell-navigation";
import { shellGreeting, shellHeaderDate } from "../../../components/shell-date";
import { useToast } from "../../../components/ui/Toast";
import { pageCopyFreshness } from "../../../data/sync/page-copy-freshness";
import { useApiResource } from "../../../hooks/useApiResource";
import { useLocalContacts } from "../../../hooks/useLocalContacts";
import { useLocalInbox } from "../../../hooks/useLocalInbox";
import { useOrbitApiClient } from "../../../hooks/useOrbitApiClient";
import { usePageCopyResource } from "../../../hooks/usePageCopyResource";
import { useRelationshipInboxBadgeCount } from "../../../hooks/useRelationshipInboxBadgeCount";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { HOME_COPY_FRESH_MS } from "../../../screens/home/home-widget-model";
import { homeAppTargetHref } from "../../../screens/home/home-target";
import { useHomeWidgetSnapshot } from "../../../screens/home/use-home-widget-snapshot";
import { accountProfilePath } from "../../../account/account-api";
import { accountScreenResponseSchema } from "../../../account/account-response";
import { tokyoMonthStart } from "../../../screens/network/network-model";
import { useTodoPage } from "../../../screens/todo/useTodoPage";
import { coverUri } from "../../../screens/events/v2/event-cover";
import { useOrbitTimeZone } from "../../../time/OrbitTimeZoneProvider";
import { localContactCardSummary } from "../../../view-models/contacts-local";
import type { NsIllKind } from "../../components";
import type { NsMiniStat, NsMiniStatSlot } from "../../home-components";
import type { NsDecisionRowData, NsMoveButton } from "../../task-components";
import { NsHomeView } from "./NsHomeView";
import { afterCopy } from "../events-after/after-copy";
import { afterAddCardShows, afterAddFromRecord } from "../events-after/after-add-model";
import { recordResponseSchema } from "../events-venue-record/ns-events-venue-record-model";
import { homeAfterCandidate } from "./ns-home-model";
import { HOME_SCAN_HREF, eventWhen, eventsStat, homeCard, homeEvents, homeGuideHref, homeNudges, homeTodo, homeVenue, networkStat, zonedParts, type HomeT } from "./ns-home-model";
import { nsAiMoves, nsDecisions, nsFallbackMoves, type NsMoveData, type TaskT } from "../task/ns-task-model";
import { NsHomeEditView, NsWidgetLibraryView } from "../home-edit/NsHomeEditView";
import { NsHomeWidget, type HeMoveView, type NsHomeWidgetData } from "../home-edit/NsHomeWidgets";
import { NsHomeMemoLive, NsHomeWeekLive } from "../home-edit/NsHomeWidgetsLive";
import { heCopy, heText, nsAdd, nsHide, nsMoveVisible, nsVisibleKeys, sameSlots, type NsHomeKey, type NsHomeOptionalKey, type NsHomeSlot } from "../home-edit/ns-home-edit-model";
import { useNsHomeLayout } from "../home-edit/useNsHomeLayout";
import { acceptHomeDecision } from "../home-edit/home-decide";
import { useNsSelfAvatar } from "../../self-avatar";

const guideSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("hidden"), reason: z.string() }), z.object({ kind: z.literal("unavailable") }),
  z.object({ kind: z.literal("progress"), steps: z.object({ contacts: z.boolean(), goal: z.boolean(), plan: z.boolean() }) }).passthrough(),
]);
const guideStateSchema = z.object({ bannerCollapsed: z.boolean().catch(false), dismissedAfterEvents: z.array(z.string()).catch([]).optional() }).passthrough();
const UPCOMING_PATH = "/api/events/mine?range=upcoming";
const PAST_PATH = "/api/events/mine?range=past&limit=50";
const DISCOVER_PATH = "/api/events/discover?period=upcoming&sort=date";
const ADD_HREF: Record<NsIllKind, string> = { meishi: HOME_SCAN_HREF, memo: "/contacts/new/manual", qr: "/contacts/new/invite", stack: "/contacts/new/invite" };

function parsed<T>(state: { kind: string; data?: unknown }, schema: z.ZodType<T>): T | null {
  if (state.kind !== "success" && state.kind !== "empty") return null;
  const result = schema.safeParse(state.data);
  return result.success ? result.data : null;
}

export function NsHomeScreen() {
  const auth = useOrbitAuthSession();
  const selfAvatar = useNsSelfAvatar();
  const server = useOrbitApiBaseUrl();
  const actorId = auth.actorId ?? "";
  const client = useOrbitApiClient({ scopeKey: JSON.stringify([auth.actorId, server.baseUrl, auth.cookieHeader]) });
  const router = useRouter();
  const { t, language } = useOrbitLocale();
  const tt = t as unknown as HomeT;
  const { timeZone, canSave: timeZoneConfirmed } = useOrbitTimeZone();
  const [nowMs, setNowMs] = useState(() => Date.now());
  // 跨天 / 回到首页：问候、「今日」、会場モード按新时间算。
  useFocusEffect(useCallback(() => { setNowMs(Date.now()); const id = setInterval(() => setNowMs(Date.now()), 60_000); return () => clearInterval(id); }, []));
  const today = zonedParts(nowMs, timeZone);
  const todayKey = `${today.y}-${String(today.m).padStart(2, "0")}-${String(today.d).padStart(2, "0")}`;

  // iOS 桌面小组件的快照：与旧首页同一份发布逻辑（首页在前台时最多 15 分钟读一次）。
  const [refreshRevision, setRefreshRevision] = useState(0);
  useHomeWidgetSnapshot({ actorId, baseUrl: server.baseUrl, client, timeZone, layoutRevision: 0, layoutReady: auth.ready && auth.signedIn && server.ready && Boolean(actorId),
    offline: auth.offline || auth.deletionPending || !timeZoneConfirmed, refreshRevision });

  // 人脈
  const local = useLocalContacts();
  const summaryRead = useApiResource<unknown>("/api/contacts/summary", () => false, { enabled: !local.available });
  const summary = useMemo((): ContactCardSummaryDTO | null => {
    if (local.available) return local.freshness.readable ? localContactCardSummary(local.rows, { monthStart: tokyoMonthStart(nowMs) }, local.freshness.lastSyncedAt ?? new Date(nowMs).toISOString()) : null;
    return parsed(summaryRead, contactCardSummarySchema) as ContactCardSummaryDTO | null;
  }, [local.available, local.freshness.readable, local.freshness.lastSyncedAt, local.rows, nowMs, summaryRead]);
  const addedAt = useMemo(() => (local.available ? local.rows.flatMap((row) => ((row.card as ContactCardDTO | undefined)?.addedAt ? [(row.card as ContactCardDTO).addedAt as string] : [])) : []), [local.available, local.rows]);

  // 活动
  const upcomingRead = useApiResource<unknown>(UPCOMING_PATH, () => false);
  const pastRead = useApiResource<unknown>(PAST_PATH, () => false);
  const discoverRead = useApiResource<unknown>(DISCOVER_PATH, () => false);
  const upcoming = parsed(upcomingRead, myEventsResponseSchema) as MyEventsResponse | null;
  const past = parsed(pastRead, myEventsResponseSchema) as MyEventsResponse | null;
  const discover = parsed(discoverRead, eventDiscoverResponseSchema) as EventDiscoverResponse | null;

  // 今日やること
  const todo = useTodoPage(timeZone, todayKey);

  // iOrbit 提醒卡（秘书提醒）
  const inbox = useLocalInbox(false);
  const secretaryRead = useApiResource<unknown>("/api/inbox/secretary/preview", () => false, { enabled: !inbox.available });
  const secretary = useMemo((): SecretaryPreviewDTO | null => {
    if (!inbox.available) {
      const data = parsed(secretaryRead, secretaryPreviewSchema) as SecretaryPreviewDTO | null;
      return data && data.actorId === actorId ? data : null;
    }
    if (!inbox.freshness.readable) return null;
    const rows = localInboxList(inbox.rows, { filter: "all", language, nowMs });
    return buildSecretaryPreview(actorId, rows.map((row) => ({ notification: { ...row, actorId } as InboxNotificationDTO, sourceState: row.sourceState })), new Date(nowMs).toISOString());
  }, [actorId, inbox.available, inbox.freshness.readable, inbox.rows, language, nowMs, secretaryRead]);
  const [nudgeAt, setNudgeAt] = useState(0);

  // 紹介カード / 问候里的名字（同旧首页：只取资料卡上的名字；资料读不到时才用登录账号名）
  const profileCopy = usePageCopyResource<unknown>(accountProfilePath(undefined, false), () => false, { copy: { id: "self-profile" },
    scopeKey: JSON.stringify([actorId, auth.cookieHeader, server.baseUrl]), freshForMs: HOME_COPY_FRESH_MS, accept: (value) => accountScreenResponseSchema.safeParse(value).success });
  const profile = parsed(profileCopy, accountScreenResponseSchema);
  const displayName = profile ? profile.profile?.displayName.trim() ?? "" : profileCopy.kind === "failure" || profileCopy.kind === "offline" ? auth.user?.name?.trim() ?? "" : "";
  // 引导 / 资料编辑写过资料后回到首页：重读一次（同旧首页 2026-11-27 走查）。
  const profileReadAt = useRef<string | null>(null);
  useEffect(() => { if (profile) profileReadAt.current = new Date().toISOString(); }, [profile?.profile?.displayName]); // eslint-disable-line react-hooks/exhaustive-deps
  const refreshProfile = profileCopy.refresh;
  useFocusEffect(useCallback(() => {
    const readAt = profileReadAt.current;
    if (!readAt || pageCopyFreshness.isFresh(readAt, Number.MAX_SAFE_INTEGER)) return;
    profileReadAt.current = new Date().toISOString();
    refreshProfile?.();
  }, [refreshProfile]));

  // はじめの 2 ステップ
  const guideCopy = usePageCopyResource<unknown>("/api/home/guide-progress", () => false, { copy: { id: "home-guide-progress" }, freshForMs: HOME_COPY_FRESH_MS,
    accept: (value) => guideSchema.safeParse(value).success });
  const guideProgress = parsed(guideCopy, guideSchema);
  const guideStateRead = useApiResource<unknown>("/api/guide/state", () => false, { cachePolicy: "network-only" });
  const guideState = parsed(guideStateRead, guideStateSchema);
  const [guideClosed, setGuideClosed] = useState(false);
  const steps = guideProgress?.kind === "progress" ? guideProgress.steps : null;
  const guideDone = steps ? Number(steps.contacts) + Number(steps.plan) : 2;
  const showGuide = guideDone < 2 && !guideClosed && guideState?.bannerCollapsed !== true;

  // 12-06 活动结束后横条（home-mobile #7，同 Web home-after）：候选 = 已结束 7 天内最近一场；× = 用户×活动 记到服务端
  // （PATCH /api/guide/state {dismissAfterEvent}，读 dismissedAfterEvents）；人数 = 会場の記録 推荐里还不在人脈的人，加完就不画。
  const afterHit = past ? homeAfterCandidate(past, nowMs) : null;
  const [afterClosed, setAfterClosed] = useState<string | null>(null);
  const afterId = afterHit && guideState && !(guideState.dismissedAfterEvents ?? []).includes(afterHit.eventId) && afterClosed !== afterHit.eventId ? afterHit.eventId : null;
  const afterRead = useApiResource<unknown>(`/api/events/${encodeURIComponent(afterId ?? "")}/attendees/record?context=1&language=${encodeURIComponent(language)}`, () => false, { enabled: Boolean(afterId) });
  const afterRecord = afterId ? parsed(afterRead, recordResponseSchema) : null;
  const afterAdd = afterRecord ? afterAddFromRecord(afterRecord) : null;
  const after = afterId && afterHit && afterAdd && afterAddCardShows(afterAdd) ? (() => {
    const n = afterAdd.list.filter((p) => !p.known).length;
    return { cover: coverUri(afterHit.cover, server.baseUrl), title: afterCopy(language, "addTitle"),
      sub: afterAdd.list.length ? `${afterHit.title} · ${afterCopy(language, afterAdd.source === "recs" ? "recsN" : "sameN", { n })}` : afterHit.title };
  })() : null;
  const closeAfter = () => {
    if (!afterId) return;
    setAfterClosed(afterId);
    void client.patch<unknown>("/api/guide/state", { body: { dismissAfterEvent: afterId } }).catch(() => undefined);
  };

  const inboxCount = useRelationshipInboxBadgeCount(actorId);

  const go = (target: string | null) => {
    const href = target ? homeAppTargetHref(target) ?? target : null;
    if (!href) return;
    if (isTabPageHref(href)) openMainTab(router, href); else router.push(href as Href);
  };

  const contactsLoading = local.available ? local.freshness.loading : summaryRead.kind === "loading";
  const kpiSlots: NsMiniStatSlot[] = [
    ...(summary ? [{ ...networkStat(summary, addedAt, nowMs, tt), onPress: () => go("/contacts") }]
      : contactsLoading ? [{ pending: true as const, key: "network", label: t("home.ns.kpiNetwork") }] : []),
    ...(past ? [{ ...eventsStat(past, nowMs, timeZone, tt), onPress: () => go("/events") }]
      : pastRead.kind === "loading" ? [{ pending: true as const, key: "events", label: t("home.ns.kpiEvents") }] : []),
  ];
  const kpis = kpiSlots.filter((kpi): kpi is NsMiniStat => !("pending" in kpi));
  const eventIndex = useMemo(() => {
    const map = new Map<string, { title: string; startsAt: string; coverUrl?: string | null | undefined }>();
    for (const e of [...(upcoming?.items ?? []), ...(discover?.all ?? [])]) map.set(e.eventId, { ...e, coverUrl: coverUri(e.coverUrl, server.baseUrl) });
    return map;
  }, [upcoming, discover, server.baseUrl]);
  const nudges = homeNudges(secretary, eventIndex, nowMs, timeZone, language, tt);
  const nudge = nudges.length ? nudges[nudgeAt % nudges.length]! : null;
  const events = discover ? homeEvents(discover, upcoming, timeZone, language, tt) : null;
  const venue = upcoming ? homeVenue(upcoming, nowMs, timeZone, tt) : null;
  const card = profile?.profile ? homeCard(profile.profile, profile.completeness.card, displayName, tt) : null;
  const todoView = todo.page ? homeTodo(todo.page, nowMs, timeZone, tt) : null;
  const date = shellHeaderDate(new Date(nowMs), language, timeZone, t);

  const refreshAll = () => {
    todo.refresh(); upcomingRead.refresh(); pastRead.refresh(); discoverRead.refresh(); profileCopy.refresh?.(); guideCopy.refresh?.();
    if (!local.available) summaryRead.refresh();
    if (!inbox.available) secretaryRead.refresh();
    setRefreshRevision((n) => n + 1);
  };

  // ——— G2b · ホームを編集（/home?edit=1）与追加ウィジェット ———
  const params = useLocalSearchParams<{ edit?: string | string[] }>();
  const editParam = Array.isArray(params.edit) ? params.edit[0] : params.edit;
  const editing = editParam === "1";
  const toast = useToast();
  const cp = heCopy(language);
  const homeLayout = useNsHomeLayout();
  const [draft, setDraft] = useState<NsHomeSlot[] | null>(null);
  const [libraryOpen, setLibraryOpen] = useState(false);
  // 进入编辑：等布局读完（读不到 = 默认布局）再拿当前槽做草稿；离开（参数没了）= 丢草稿。
  const layoutSettled = homeLayout.state !== "loading" || !auth.signedIn;
  useEffect(() => { if (editing && !draft && layoutSettled) setDraft(homeLayout.slots); if (!editing && draft) { setDraft(null); setLibraryOpen(false); } }, [editing, layoutSettled]); // eslint-disable-line react-hooks/exhaustive-deps
  const exitEdit = () => { setDraft(null); setLibraryOpen(false); router.replace("/home" as Href); };
  const removeWidget = (key: NsHomeKey) => {
    const before = draft ?? homeLayout.slots;
    setDraft(nsHide(before, key));
    toast.success(heText(cp.removed, { name: cp[key] }), { undo: () => setDraft(before) });
  };
  const done = async () => {
    const next = draft ?? homeLayout.slots;
    if (sameSlots(next, homeLayout.slots)) { exitEdit(); return; }
    const out = await homeLayout.save(next);
    if (out.kind === "saved") exitEdit();
    else if (out.kind === "offline") { toast.success(cp.savedOffline); exitEdit(); }
    else if (out.kind === "conflict") { setDraft(out.slots); toast.error(cp.conflict); }
    else toast.error(cp.saveFailed);
  };
  const covers = (past?.items ?? []).flatMap((e) => { const uri = coverUri(e.coverUrl, server.baseUrl); return uri ? [uri] : []; }).slice(0, 3);
  const visible = nsVisibleKeys(homeLayout.slots);

  // 判断待ち（与 タスク「あなたの判断待ち」同一份数据与动作）
  const taskT = t as unknown as TaskT;
  const decisions = todo.page ? nsDecisions(todo.page, taskT) : null;
  const deciding = useRef(false);
  const decide = async (item: TodoDecisionItem) => {
    if (deciding.current || !actorId) return;
    deciding.current = true;
    try {
      const out = await acceptHomeDecision(client, item, `ios:todo-accept:${Crypto.randomUUID()}`);
      if (out !== "ok") { toast.error(t("todo.unavailable")); return; }
      toast.success(t("todo.accepted"));
      todo.refresh();
    } catch { toast.error(t("todo.unavailable")); } finally { deciding.current = false; }
  };
  const decisionRows: NsDecisionRowData[] = (decisions?.items ?? []).map((d) => ({
    key: d.key, icon: d.icon, title: d.title, sub: d.sub,
    action: d.yes ? { label: d.yes.label, onPress: () => {
      if ("href" in d.yes!) { go(d.yes.href); return; }
      const item = todo.page?.decisions.items.find((i) => i.key === d.key);
      if (item) void decide(item);
    } } : null,
  }));
  // 次の一手（与 タスク「今日の一手」同一份；首页卡只给入口：完了 / 下書きを開く 去 タスク 处理）
  const aiMoves = todo.page ? nsAiMoves(todo.page) : [];
  const moves: NsMoveData[] = aiMoves.length ? aiMoves : todo.page ? nsFallbackMoves({
    completeness: profile?.completeness.card ?? null, upcoming, contactsTotal: summary?.total ?? 1, nowMs,
    eventWhen: (startsAt) => eventWhen(startsAt, null, timeZone, language, tt),
  }, taskT) : [];
  const [moveAt, setMoveAt] = useState(0);
  const move = moves.length ? moves[moveAt % moves.length]! : null;
  const moveView = (m: NsMoveData): HeMoveView => {
    const buttons: NsMoveButton[] = [];
    if (moves.length > 1) buttons.push({ key: "later", label: taskT("tasks.ns.later"), onPress: () => setMoveAt((n) => n + 1) });
    if (!m.fallback && m.taskId) buttons.push({ key: "done", label: taskT("tasks.ns.done"), icon: "check", onPress: () => go("/task?seg=todo") });
    buttons.push(m.primary.kind === "link"
      ? { key: "primary", label: m.primary.label, icon: m.primary.icon, primary: true, onPress: () => go((m.primary as { href: string }).href) }
      : { key: "primary", label: taskT("tasks.ns.openDraft"), icon: "pen", primary: true, onPress: () => go("/task?seg=todo") });
    return { headline: m.title, ...(m.fallback ? { line: m.reason && m.reasonIcon ? { icon: m.reasonIcon, text: m.reason } : null } : { paragraph: m.reason }), buttons };
  };
  const todoFailed = !todo.page && todo.state.kind !== "loading";
  const widgetData: NsHomeWidgetData = {
    pending: decisions ? { kind: "ready", value: { total: decisions.count, rows: decisionRows } } : todoFailed ? { kind: "failed", onRetry: todo.refresh } : { kind: "loading" },
    nextAction: todo.page ? { kind: "ready", value: { total: aiMoves.length, move: move ? moveView(move) : null } } : todoFailed ? { kind: "failed", onRetry: todo.refresh } : { kind: "loading" },
    week: { kind: "loading" }, memo: { kind: "loading" },
  };
  const widgetAll = (key: NsHomeOptionalKey) => go(key === "week" ? "/task?seg=calendar" : key === "memo" ? "/task?seg=memo" : "/task?seg=todo");
  const renderWidget = (key: NsHomeOptionalKey) => key === "week"
    ? <NsHomeWeekLive language={language} timeZone={timeZone} onAll={() => widgetAll("week")} onOpen={(href) => go(href)} />
    : key === "memo"
      ? <NsHomeMemoLive language={language} timeZone={timeZone} onAll={() => widgetAll("memo")} onOpen={(href) => go(href)} />
      : <NsHomeWidget k={key} language={language} data={widgetData} actions={{ onAll: widgetAll, onOpen: (href) => go(href) }} />;

  const shell = { searchLabel: t("network.ns.shellSearch"), onSearch: () => router.push("/search" as Href), inboxLabel: t("network.ns.shellInbox"), inboxUnread: inboxCount !== undefined,
    onInbox: () => router.push("/inbox" as Href), meLabel: t("network.ns.shellMe"), meInitial: Array.from(displayName || auth.user?.name?.trim() || auth.user?.email?.trim() || "")[0]?.toUpperCase() ?? "", meSeed: auth.actorId ? `user:${auth.actorId}` : null, meChoice: selfAvatar,
    onMe: () => router.push("/profile" as Href) };

  if (editing && draft) {
    const draftVisible = nsVisibleKeys(draft);
    if (libraryOpen) {
      return <NsWidgetLibraryView language={language} hidden={draft.filter((x) => x.hidden).map((x) => x.key)} shown={draftVisible} cover={covers[0] ?? null}
        onBack={() => setLibraryOpen(false)} onAdd={(key) => { setDraft(nsAdd(draft, key)); setLibraryOpen(false); }} />;
    }
    return <NsHomeEditView language={language} shell={shell} keys={draftVisible} kpis={kpis.map(({ onPress: _onPress, ...k }) => k)} covers={covers}
      onLibrary={() => setLibraryOpen(true)} onDone={() => { void done(); }} onRemove={removeWidget}
      onMove={(key, to) => setDraft(nsMoveVisible(draft, key, to))} saving={homeLayout.saving} />;
  }

  return (
    <NsHomeView
      shell={shell}
      greeting={shellGreeting(new Date(nowMs), timeZone, null, t)}
      sub={displayName ? t("home.ns.sub", { date, name: displayName }) : date}
      venue={venue ? { pre: venue.pre, cover: coverUri(venue.cover, server.baseUrl), sub: venue.sub } : null}
      after={after} onAfter={() => afterId && go(`/events/${encodeURIComponent(afterId)}/after`)} onCloseAfter={closeAfter}
      guide={showGuide ? { done: guideDone } : null}
      kpis={kpis} kpiSlots={kpiSlots}
      // 首次读取保留三行同高骨架；读取失败仍沿用原来的隐藏处理。
      todo={todoView ?? { count: 0, rows: [] }}
      hasContacts={(summary?.total ?? 0) > 0}
      events={events ? { ...events, items: events.items.map((e) => ({ ...e, cover: coverUri(e.cover, server.baseUrl) })) } : null}
      eventsLoading={!events && discoverRead.kind === "loading"} matchSkeletonContent
      nudge={nudge}
      moreNudges={nudges.length > 1}
      card={card}
      showTodo={todoView !== null}
      todoLoading={todoView === null && todo.state.kind === "loading"}
      onVenue={() => venue && go(`/events/${encodeURIComponent(venue.eventId)}/live`)}
      onGuide={() => go(homeGuideHref(steps))}
      onCloseGuide={() => { setGuideClosed(true); void saveTaskPlanDemoCollapse(client, true); }}
      onTodo={() => go("/task?seg=todo")}
      onTodoAll={() => go("/task?seg=todo")}
      onScan={() => go("/contacts/new/scan")}
      onEvent={(id) => go(`/events/${encodeURIComponent(id)}`)}
      onEventsAll={() => go("/events")}
      onNudgeOther={() => setNudgeAt((n) => n + 1)}
      onNudgePrimary={() => go("/ai")}
      onNudgeOpen={nudge ? () => go(nudges[nudgeAt % nudges.length]!.href) : undefined}
      onCardEdit={() => go("/profile/edit")}
      onCardMissing={() => go(card?.missingHref ?? "/profile/edit")}
      onAdd={(kind) => go(ADD_HREF[kind])}
      onRefresh={() => { refreshAll(); void homeLayout.refresh(); }}
      order={visible}
      renderWidget={renderWidget}
    />
  );
}
