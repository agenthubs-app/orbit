// Task 一级页（NS · To-do）的数据接入：接原来 Task 页 To-do 段的数据，不改接口（口径同 Web NS 同页，见 ns-task-model.ts 顶部）——
//   名单 / 页头 = 本机任务镜像（useSyncedCollection task + 离线发件箱叠加，同旧 TasksScreen 的 mirrorTaskListSource）
//   今日の一手 / あなたの判断待ち = useTodoPage（与ホーム共用的 /api/todo/page 副本）
//   今日の一手 的退回项 = 资料完成度（self-profile 副本，同ホーム）· /api/events/mine?range=upcoming · 人脈人数（本机名录 / /api/contacts/summary，同ホーム）
// 写（同旧页）：勾 = PATCH /api/tasks/:id complete（离线时个人任务进发件箱）· 元に戻す = reopen · 追加 = POST /api/tasks（同旧 TaskQuickAdd）·
//   判断待ち 主动作 = 旧 To-do 的 accept 写法（todo-actions）。
// 下書きを開く：草稿面板与「送った？」确认属 task-detail 新稿（NSA-2）；在那之前打开旧的提案页（/task?view=suggestions，含草稿 / 送信确认）。
// カレンダー / プラン / メモ：二级页新稿未做，入口块打开旧 Task 页的对应分段（/task?seg=…，同 Web nsKeepsOld）。
import * as Crypto from "expo-crypto";
import { useFocusEffect, useRouter, type Href } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Platform } from "react-native";
import type { ZodType } from "zod";

import { useOrbitApiBaseUrl } from "../../../api/ApiBaseUrlProvider";
import { useOrbitAuthSession } from "../../../api/AuthSessionProvider";
import type { ContactCardSummaryDTO } from "../../../api/contract/contact-card-page";
import type { MyEventsResponse } from "../../../api/contract/events-mine";
import type { TaskItemContract } from "../../../api/contract/tasks";
import type { TodoDecisionItem } from "../../../api/contract/todo-page";
import { ORBIT_API_ENDPOINTS, taskPath } from "../../../api/endpoints";
import { contactCardSummarySchema } from "../../../api/schema/contact-card-page";
import { myEventsResponseSchema } from "../../../api/schema/events-mine";
import { openMainTab } from "../../../components/shell-navigation";
import { useToast } from "../../../components/ui/Toast";
import { buildOfflineTaskMutation, isOfflineTaskCategory } from "../../../data/sync/task-outbox-mutation";
import { useOfflineTaskOutbox } from "../../../data/sync/useOfflineTaskOutbox";
import { useApiResource } from "../../../hooks/useApiResource";
import { useLocalContacts } from "../../../hooks/useLocalContacts";
import { useOrbitApiClient } from "../../../hooks/useOrbitApiClient";
import { usePageCopyResource } from "../../../hooks/usePageCopyResource";
import { useRelationshipInboxBadgeCount } from "../../../hooks/useRelationshipInboxBadgeCount";
import { useSyncedCollection } from "../../../hooks/useSyncedCollection";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { useStandardCopy } from "../../../i18n/standard-copy";
import { HOME_COPY_FRESH_MS } from "../../../screens/home/home-widget-model";
import { accountProfilePath } from "../../../screens/me/account-api";
import { accountScreenResponseSchema } from "../../../screens/me/account-response";
import { mirrorTaskListSource } from "../../../screens/tasks/task-list-source-mirror";
import { todoNativeDecisionReceipt, todoNativeDecisionRequest, todoSuggestionDecisionReceipt, todoSuggestionDecisionRequest } from "../../../screens/todo/todo-actions";
import { useTodoPage } from "../../../screens/todo/useTodoPage";
import { useOrbitTimeZone } from "../../../time/OrbitTimeZoneProvider";
import { readTaskListItems, taskListReceiptMatches } from "../../../view-models/task-list-scope";
import { overlayQueuedTasks } from "../../../view-models/tasks-mirror";
import { rememberTaskSegment } from "../../../view-models/shell-state";
import { eventWhen } from "../home/ns-home-model";
import type { NsDecisionRowData, NsMoveButton } from "../../task-components";
import { NsTaskAddSheet, NsTaskFilterSheet } from "./NsTaskSheets";
import { NsTaskView, type NsTaskMoveView } from "./NsTaskView";
import { NS_TASK_PAGE_SIZE, nsAiMoves, nsDecisions, nsFallbackMoves, nsTaskClock, nsTaskHead, nsTaskPlannedDate, nsTaskRow, nsTaskSelect, nsTaskSub,
  type NsMoveData, type NsTaskAddDue, type NsTaskRowData, type NsTaskScope, type TaskT } from "./ns-task-model";
import { PersonalScheduleDateTimePicker } from "../../../screens/schedule/PersonalScheduleDateTimePicker";
import { useNsSelfAvatar } from "../../self-avatar";

const UPCOMING_PATH = "/api/events/mine?range=upcoming";
const TOAST_MS = 5_000;

type Entry = TaskItemContract & { baseRevision: string | null };

function parsed<T>(state: { kind: string; data?: unknown }, schema: ZodType<T>): T | null {
  if (state.kind !== "success" && state.kind !== "empty") return null;
  const result = schema.safeParse(state.data);
  return result.success ? result.data : null;
}

export function NsTaskScreen({ scopeKey = "default" }: { scopeKey?: string } = {}) {
  const { t, language } = useOrbitLocale();
  const tt = t as unknown as TaskT;
  const copy = useStandardCopy();
  const router = useRouter();
  const toastApi = useToast();
  const auth = useOrbitAuthSession();
  const selfAvatar = useNsSelfAvatar();
  const server = useOrbitApiBaseUrl();
  const actorId = auth.actorId ?? "";
  const ready = auth.ready && auth.signedIn && server.ready && Boolean(actorId);
  const client = useOrbitApiClient({ scopeKey: JSON.stringify([actorId, auth.cookieHeader, server.baseUrl]) });
  const { timeZone, canSave } = useOrbitTimeZone();
  const [nowMs, setNowMs] = useState(() => Date.now());
  // 跨天 / 回到本页：今日 / 期限超過 按新日期算。
  useFocusEffect(useCallback(() => { setNowMs(Date.now()); const id = setInterval(() => setNowMs(Date.now()), 60_000); return () => clearInterval(id); }, []));
  const clock = useMemo(() => nsTaskClock(nowMs, timeZone), [nowMs, timeZone]);
  rememberTaskSegment("todo");

  // 任务（本机镜像 + 发件箱叠加）
  const mirror = useSyncedCollection<Record<string, unknown>>({ kind: "task" });
  const outbox = useOfflineTaskOutbox(mirror, Platform.OS !== "web");
  const source = mirrorTaskListSource(mirror, { actorId, ready, scopeKey }, outbox);
  const tasks = useMemo((): Entry[] | null => {
    if (source.loading || !ready) return null;
    const server = readTaskListItems({ tasks: mirror.records.filter((r) => r.deletedAt === null).map((r) => r.payload) }, actorId);
    const overlaid = server ? overlayQueuedTasks(server, outbox.queuedMutations, actorId) : null;
    const revisions = new Map(mirror.records.map((r) => [r.id, r.revision]));
    return overlaid?.map((task) => ({ ...task, baseRevision: task.id.startsWith("local:") ? null : revisions.get(task.id) ?? null })) ?? null;
  }, [actorId, mirror.records, outbox.queuedMutations, ready, source.loading]);

  // To-do 页（今日の一手 / 判断待ち）+ 退回项的数据（与ホーム同一份副本）
  const todo = useTodoPage(timeZone, clock.today);
  const profileCopy = usePageCopyResource<unknown>(accountProfilePath(undefined, false), () => false, { copy: { id: "self-profile" },
    scopeKey: JSON.stringify([actorId, auth.cookieHeader, server.baseUrl]), freshForMs: HOME_COPY_FRESH_MS, accept: (value) => accountScreenResponseSchema.safeParse(value).success });
  const profile = parsed(profileCopy, accountScreenResponseSchema);
  const upcomingRead = useApiResource<unknown>(UPCOMING_PATH, () => false);
  const upcoming = parsed(upcomingRead, myEventsResponseSchema as ZodType<MyEventsResponse>);
  const local = useLocalContacts();
  const summaryRead = useApiResource<unknown>("/api/contacts/summary", () => false, { enabled: !local.available });
  const contactsTotal = local.available ? (local.freshness.readable ? local.rows.length : null) : (parsed(summaryRead, contactCardSummarySchema) as ContactCardSummaryDTO | null)?.total ?? null;

  // 条件（種類 / 検索）与名单窗口
  const [scope, setScope] = useState<NsTaskScope>("all");
  const [search, setSearch] = useState("");
  const [shown, setShown] = useState(NS_TASK_PAGE_SIZE);
  useEffect(() => { setShown(NS_TASK_PAGE_SIZE); }, [scope, search]);
  const selected = useMemo(() => (tasks ? nsTaskSelect(tasks, scope, search, timeZone) : null), [tasks, scope, search, timeZone]);

  // 勾了的行：Toast 期间留在原位（勾 + 划线），之后从名单消失（画板 5）。
  const [doneRows, setDoneRows] = useState<ReadonlyMap<string, { row: NsTaskRowData; index: number }>>(new Map());
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);
  const showToast = useCallback((next: { text: string; undo?: () => void }, after?: () => void) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast(next);
    toastTimer.current = setTimeout(() => { setToast(null); after?.(); }, TOAST_MS);
  }, []);
  const busy = useRef(false);

  /** 完了 / 未完了に戻す（同旧 TasksScreen.toggleTask）。返回是否写成。 */
  const setCompleted = useCallback(async (id: string, action: "complete" | "reopen"): Promise<boolean> => {
    const baseline = tasks?.find((task) => task.id === id);
    if (!ready || !baseline || busy.current) return false;
    busy.current = true;
    try {
      const enqueue = async (idempotencyKey: string) => {
        await source.enqueueOfflineMutation(buildOfflineTaskMutation({ mutationId: idempotencyKey, entityId: baseline.id, operation: action,
          baseRevision: baseline.baseRevision, requestBody: { action, idempotencyKey }, createdAt: new Date().toISOString() }));
        return true;
      };
      if (source.offline) {
        if (!isOfflineTaskCategory(baseline.category)) { toastApi.error(t("sync.needsNetwork")); return false; }
        return await enqueue(Crypto.randomUUID());
      }
      const key = `ios:${action}:${id}:${Crypto.randomUUID()}`;
      const result = await client.patch<unknown>(taskPath(id), { body: { action, idempotencyKey: key } });
      if (!result.success && result.status === 0 && result.error.code === "ORBIT_APP_NETWORK_ERROR" && Platform.OS !== "web" && isOfflineTaskCategory(baseline.category)) return await enqueue(key);
      if (!result.success) { toastApi.error(t("tasks.operationFailed")); return false; }
      if (result.status < 200 || result.status >= 300 || !taskListReceiptMatches(result.data, actorId, baseline, action)) { toastApi.error(t("tasks.operationUnconfirmed")); return false; }
      if (!await source.confirmMutation(id, action)) { toastApi.error(t("sync.mutationPending")); return false; }
      return true;
    } catch {
      toastApi.error(t("tasks.operationFailed"));
      return false;
    } finally {
      busy.current = false;
    }
  }, [actorId, client, ready, source, t, tasks, toastApi]);

  const rows = useMemo(() => {
    const live = (selected ?? []).slice(0, shown).map((task) => nsTaskRow(task, clock, tt));
    const out: (NsTaskRowData & { done?: boolean })[] = live.filter((r) => !doneRows.has(r.id));
    // 勾了的行插回原来的位置（镜像已经把它算作完了）。
    [...doneRows.values()].sort((a, b) => a.index - b.index).forEach(({ row, index }) => out.splice(Math.min(index, out.length), 0, { ...row, done: true }));
    return out;
  }, [selected, shown, clock, tt, doneRows]);

  const check = (id: string) => {
    if (doneRows.has(id)) return;
    const index = rows.findIndex((r) => r.id === id);
    const row = rows[index];
    if (!row) return;
    setDoneRows((m) => new Map(m).set(id, { row, index }));
    void setCompleted(id, "complete").then((ok) => {
      const drop = () => setDoneRows((m) => { const next = new Map(m); next.delete(id); return next; });
      if (!ok) { drop(); return; }
      showToast({ text: t("tasks.ns.completed"), undo: () => { drop(); setToast(null); void setCompleted(id, "reopen").then((back) => { if (back) showToast({ text: t("tasks.ns.reopened") }); }); } }, drop);
    });
  };

  // 今日の一手
  const aiMoves = todo.page ? nsAiMoves(todo.page) : [];
  const moves: NsMoveData[] = aiMoves.length ? aiMoves : todo.page || todo.state.kind !== "loading" ? nsFallbackMoves({
    completeness: profile?.completeness.card ?? null, upcoming, contactsTotal: contactsTotal ?? 1, nowMs,
    eventWhen: (startsAt) => eventWhen(startsAt, null, timeZone, language, tt),
  }, tt) : [];
  const [moveAt, setMoveAt] = useState(0);
  const move = moves.length ? moves[moveAt % moves.length]! : null;
  const moveView = move ? toMoveView(move, {
    later: moves.length > 1 ? () => setMoveAt((n) => n + 1) : null,
    done: move.taskId ? () => { const id = move.taskId!; void setCompleted(id, "complete").then((ok) => { if (ok) showToast({ text: t("tasks.ns.completed"), undo: () => { setToast(null); void setCompleted(id, "reopen"); } }); }); } : null,
    primary: () => {
      if (move.primary.kind === "link") router.push(move.primary.href as Href);
      else router.push(`/task?view=suggestions&entry=${encodeURIComponent(move.key)}` as Href);
    },
  }, t) : null;

  // あなたの判断待ち
  const decisions = todo.page ? nsDecisions(todo.page, tt) : null;
  const decide = async (item: TodoDecisionItem) => {
    if (busy.current || !actorId) return;
    const idempotencyKey = `ios:todo-accept:${Crypto.randomUUID()}`;
    const request = item.source === "task_suggestion" ? todoSuggestionDecisionRequest(item, "accept", idempotencyKey) : todoNativeDecisionRequest(item, "accept", idempotencyKey);
    if (!request) { toastApi.error(t("todo.unavailable")); return; }
    busy.current = true;
    try {
      const result = await client.post<unknown>(request.path, { body: request.body });
      const ok = result.success && result.status >= 200 && result.status < 300
        && (item.source === "task_suggestion" ? todoSuggestionDecisionReceipt(result.data, item.sourceId, "accept") : todoNativeDecisionReceipt(result.data, item, "accept"));
      if (!ok) { toastApi.error(t("todo.unavailable")); return; }
      showToast({ text: t("todo.accepted") });
      todo.refresh();
      void mirror.refresh();
    } catch {
      toastApi.error(t("todo.unavailable"));
    } finally {
      busy.current = false;
    }
  };
  const decisionRows: NsDecisionRowData[] = (decisions?.items ?? []).map((d) => ({
    key: d.key, icon: d.icon, title: d.title, sub: d.sub,
    action: d.yes ? { label: d.yes.label, onPress: () => {
      if ("href" in d.yes!) { router.push(d.yes.href as Href); return; }
      const item = todo.page?.decisions.items.find((i) => i.key === d.key);
      if (item) void decide(item);
    } } : null,
  }));

  // 絞り込み 面板（草稿条件 + 实时件数）
  const [filterOpen, setFilterOpen] = useState(false);
  const [draftScope, setDraftScope] = useState<NsTaskScope>(scope);
  const draftCount = useMemo(() => (tasks ? nsTaskSelect(tasks, draftScope, search, timeZone).length : 0), [tasks, draftScope, search, timeZone]);

  // タスクを追加 面板（同旧 TaskQuickAdd 的写法：个人「その他」任务，离线进发件箱）
  const [addOpen, setAddOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [due, setDue] = useState<NsTaskAddDue>("today");
  const [picked, setPicked] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [saving, setSaving] = useState(false);
  const add = async () => {
    const text = title.trim();
    const plannedDate = nsTaskPlannedDate(due, clock, picked);
    if (!text || !plannedDate || saving) return;
    if (!canSave) { toastApi.error(t("today.timezoneUnavailable")); return; }
    setSaving(true);
    const idempotencyKey = `ios:create-task:${Crypto.randomUUID()}`;
    const body = { category: "other", idempotencyKey, plannedDate, title: text };
    const queue = async () => {
      await outbox.enqueueOfflineMutation(buildOfflineTaskMutation({ mutationId: idempotencyKey, entityId: `local:${Crypto.randomUUID()}`, operation: "create", baseRevision: null,
        requestBody: body, createdAt: new Date().toISOString() }));
      toastApi.info(copy.toast.savedOffline, { sub: copy.toast.syncLater });
    };
    try {
      const native = Platform.OS !== "web";
      if (native && source.offline) await queue();
      else {
        const result = await client.post<unknown>(ORBIT_API_ENDPOINTS.tasks, { body });
        if (result.success) showToast({ text: t("tasks.ns.added") });
        else if (result.error.code === "ORBIT_APP_NETWORK_ERROR" && native) await queue();
        else { toastApi.error(result.error.message || copy.toast.saveFailed); return; }
      }
      setTitle(""); setDue("today"); setPicked(null); setAddOpen(false);
      void mirror.refresh();
    } catch {
      toastApi.error(copy.toast.saveFailed);
    } finally {
      setSaving(false);
    }
  };

  const head = tasks ? nsTaskHead(tasks, clock) : { today: 0, overdue: 0, doneWeek: 0 };
  const inboxCount = useRelationshipInboxBadgeCount(scopeKey);
  const meName = auth.user?.name?.trim() || auth.user?.email?.trim() || "";
  const filtered = scope !== "all" || Boolean(search.trim());
  const total = selected?.length ?? 0;
  const pickedLabel = picked ? `${Number(picked.slice(5, 7))}/${Number(picked.slice(8, 10))}` : null;

  return (
    <>
      <NsTaskView
        shell={{ searchLabel: t("network.ns.shellSearch"), onSearch: () => router.push("/search" as Href), inboxLabel: t("network.ns.shellInbox"), inboxUnread: inboxCount !== undefined,
          onInbox: () => router.push("/inbox" as Href), meLabel: t("network.ns.shellMe"), meInitial: Array.from(meName)[0]?.toUpperCase() ?? "", meSeed: auth.actorId ? `user:${auth.actorId}` : null, meChoice: selfAvatar, onMe: () => router.push("/profile" as Href) }}
        sub={nsTaskSub({ ...head, doneWeek: tasks ? head.doneWeek : null }, tt)}
        onTile={(segment) => openMainTab(router, `/task?seg=${segment}`)}
        move={moveView}
        moveDots={moves.length > 1 ? { count: moves.length, index: moveAt % moves.length } : null}
        decisions={decisions ? { count: decisions.count, rows: decisionRows } : null}
        search={search}
        onSearch={setSearch}
        filterCount={scope !== "all" ? 1 : 0}
        filterOpen={filterOpen}
        onFilter={() => { setDraftScope(scope); setFilterOpen(true); }}
        onAdd={() => setAddOpen(true)}
        rows={rows}
        onCheck={check}
        onOpen={(id) => router.push(`/tasks/${encodeURIComponent(id)}` as Href)}
        // 读取中：名单先只画「＋ タスクを追加」（骨架属全局状态稿，未接，同 Web）。
        few={Boolean(tasks) && !filtered && total <= 3}
        more={total > shown}
        noMatch={Boolean(tasks) && filtered && total === 0}
        onEndReached={() => { if (total > shown) setShown((n) => n + NS_TASK_PAGE_SIZE); }}
        onRefresh={() => { source.refresh(); todo.refresh(); upcomingRead.refresh(); profileCopy.refresh?.(); }}
        refreshing={source.refreshing}
        toast={toast ? { text: toast.text, ...(toast.undo ? { actionLabel: t("tasks.ns.undo"), onAction: toast.undo } : {}) } : null}
        sheet={<>
          <NsTaskFilterSheet visible={filterOpen} onClose={() => setFilterOpen(false)} scope={draftScope} onScope={setDraftScope} count={draftCount}
            onClear={() => setDraftScope("all")} onApply={() => { setScope(draftScope); setFilterOpen(false); }} />
          <NsTaskAddSheet visible={addOpen && !picking} onClose={() => setAddOpen(false)} title={title} onTitle={setTitle} due={due}
            onDue={(next) => { setDue(next); if (next === "date") setPicking(true); }} pickedLabel={pickedLabel} onSubmit={() => void add()} busy={saving} />
        </>}
      />
      {picking ? <PersonalScheduleDateTimePicker kind="date" value={picked ?? clock.today} zone={timeZone} disabled={saving}
        onCancel={() => { setPicking(false); if (!picked) setDue("today"); }} onConfirm={(value) => { setPicked(value); setPicking(false); }} /> : null}
    </>
  );
}

function toMoveView(move: NsMoveData, on: { later: (() => void) | null; done: (() => void) | null; primary: () => void }, t: (key: never, values?: Record<string, string | number>) => string): NsTaskMoveView {
  const tr = t as unknown as TaskT;
  const buttons: NsMoveButton[] = [];
  if (on.later) buttons.push({ key: "later", label: tr("tasks.ns.later"), onPress: on.later });
  if (!move.fallback && on.done) buttons.push({ key: "done", label: tr("tasks.ns.done"), icon: "check", onPress: on.done });
  buttons.push(move.primary.kind === "link"
    ? { key: "primary", label: move.primary.label, icon: move.primary.icon, primary: true, onPress: on.primary }
    : { key: "primary", label: tr("tasks.ns.openDraft"), icon: "pen", primary: true, onPress: on.primary });
  return {
    key: move.key, ctx: move.ctx, headline: move.title, draft: move.draft,
    ...(move.fallback ? { line: move.reason && move.reasonIcon ? { icon: move.reasonIcon, text: move.reason } : null } : { paragraph: move.reason }),
    buttons,
  };
}
