// Task 一级页（NS · To-do）的数据接入：接原来 Task 页 To-do 段的数据，不改接口（口径同 Web NS 同页，见 ns-task-model.ts 顶部）——
//   名单 / 页头 = 本机任务镜像（useSyncedCollection task + 离线发件箱叠加，同旧 TasksScreen 的 mirrorTaskListSource）
//   今日の一手 / あなたの判断待ち = useTodoPage（与ホーム共用的 /api/todo/page 副本）
//   今日の一手 的退回项 = 资料完成度（self-profile 副本，同ホーム）· /api/events/mine?range=upcoming · 人脈人数（本机名录 / /api/contacts/summary，同ホーム）
// 写（同旧页）：勾 = PATCH /api/tasks/:id complete（离线时个人任务进发件箱）· 元に戻す = reopen · 追加 = POST /api/tasks（同旧 TaskQuickAdd）·
//   判断待ち 主动作 = 旧 To-do 的 accept 写法（todo-actions）。
// 下書き / 送信確認 / 完了后的记录与提案接 C3；沿用原读取、写入与撤销回执。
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
import { accountProfilePath } from "../../../account/account-api";
import { accountScreenResponseSchema } from "../../../account/account-response";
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
import { taskTodoCopy, todoListState } from "../task-todo/ns-task-todo-model";
import { useNsSelfAvatar } from "../../self-avatar";
import { useNsTaskFollowups } from "../task-todo/useNsTaskFollowups";
import { useContactLabels } from "../../../hooks/useContactLabels";
import { loadInitialProposalAvailability } from "../../../screens/calendar/meeting-proposal-flow";
import { NsTaskDraftScreen, type TodoDraftSession } from "../task-todo/NsTaskDraftScreen";
import { NsTaskNoteScreen } from "../task-todo/NsTaskNoteScreen";
import { NsTaskProposalScreen } from "../task-todo/NsTaskProposalScreen";
import { NsTaskFollowScreen } from "../task-todo/NsTaskFollowScreen";
import { todoHandoffStorage } from "../../../screens/todo/todo-handoff-storage";
import { pendingTodoHandoff, retryTodoHandoffItem, type TodoHandoffRecord } from "../../../screens/todo/todo-handoff-state";
import { todoText, type TodoPerson } from "../task-todo/ns-task-todo-model";
import { usePullRefresh } from "../../pull-refresh";

const UPCOMING_PATH = "/api/events/mine?range=upcoming";
const TOAST_MS = 5_000;

type Entry = TaskItemContract & { baseRevision: string | null };

function parsed<T>(state: { kind: string; data?: unknown }, schema: ZodType<T>): T | null {
  if (state.kind !== "success" && state.kind !== "empty") return null;
  const result = schema.safeParse(state.data);
  return result.success ? result.data : null;
}

export function NsTaskScreen({ scopeKey = "default", entry }: { scopeKey?: string; entry?: string } = {}) {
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
    if (source.loading || !ready || (source.failure && source.canonical === null)) return null;
    const server = readTaskListItems({ tasks: mirror.records.filter((r) => r.deletedAt === null).map((r) => r.payload) }, actorId);
    const overlaid = server ? overlayQueuedTasks(server, outbox.queuedMutations, actorId) : null;
    const revisions = new Map(mirror.records.map((r) => [r.id, r.revision]));
    return overlaid?.map((task) => ({ ...task, baseRevision: task.id.startsWith("local:") ? null : revisions.get(task.id) ?? null })) ?? null;
  }, [actorId, mirror.records, outbox.queuedMutations, ready, source.loading, source.failure, source.canonical]);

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

  const followups = useNsTaskFollowups(scopeKey, ready);
  const [openedDraft, setOpenedDraft] = useState<string | null>(entry ?? null);
  useEffect(() => { if (entry) setOpenedDraft(entry); }, [entry]);
  const draftSession = useRef<TodoDraftSession>({ scopeKey: JSON.stringify([auth.actorId, auth.cookieHeader, server.baseUrl]), drafts: new Map() });
  const [handoffs, setHandoffs] = useState<TodoHandoffRecord[]>([]);
  const [handoffRevision, setHandoffRevision] = useState(0);
  const alive = useRef(true);
  const dispatching = useRef(false);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => {
    let active = true;
    if (ready && auth.actorId) void todoHandoffStorage.load({ actorId: auth.actorId, serverUrl: server.baseUrl })
      .then(rows => { if (active) setHandoffs(rows); }).catch(() => { if (active) toastApi.error(t("todo.sentFailed")); });
    return () => { active = false; };
  }, [ready, actorId, server.baseUrl, handoffRevision]);
  const [note, setNote] = useState<{ id: string; person: TodoPerson; drop: () => void } | null>(null);
  const [proposal, setProposal] = useState<TodoPerson | null>(null);
  const [follow, setFollow] = useState<{ connectionId: string; taskId: string; contactId: string } | null>(null);
  const refreshAll = () => { source.refresh(); todo.refresh(); followups.refresh(); };
  // 进页时的后台同步不画下拉圈（12-06 TAB-NOANIM：切到タスク时整页被拉开再收回）；只有自己下拉才转。
  const pull = usePullRefresh(source.refreshing, () => { refreshAll(); upcomingRead.refresh(); profileCopy.refresh?.(); });
  const closeDraft = () => { setOpenedDraft(null); if (entry) router.setParams({ entry: undefined }); };

  // 条件（種類 / 検索）与名单窗口
  const [scope, setScope] = useState<NsTaskScope>("all");
  const [search, setSearch] = useState("");
  const [shown, setShown] = useState(NS_TASK_PAGE_SIZE);
  useEffect(() => { setShown(NS_TASK_PAGE_SIZE); }, [scope, search]);
  const selected = useMemo(() => (tasks ? nsTaskSelect(tasks, scope, search, timeZone) : null), [tasks, scope, search, timeZone]);

  const lifecycleRows = useMemo(() => (followups.items ?? []).filter(item =>
    !(tasks ?? []).some(task => task.id === item.taskId) && scope !== "personal" &&
    (!search.trim() || `${item.titlePreview} ${item.contactNamePreview}`.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()))
  ).map(item => ({
    id: `lifecycle:${item.taskId}`, title: item.titlePreview, kind: tt("tasks.ns.kindFollow"),
    due: item.dueAt ? new Intl.DateTimeFormat(language, { timeZone, month: "numeric", day: "numeric" }).format(new Date(item.dueAt)) : "—",
    overdue: Boolean(item.dueAt && nsTaskClock(Date.parse(item.dueAt), timeZone).today < clock.today), relationship: true,
    day: item.dueAt ? nsTaskClock(Date.parse(item.dueAt), timeZone).today : "9999-99-99",
  })), [followups.items, tasks, scope, search, tt, language, timeZone, clock.today]);
  const panelContactId = note?.person.id ?? proposal?.id;
  const labels = useContactLabels(panelContactId ? [panelContactId] : [], scopeKey, ready);
  const personFor = (id: string): TodoPerson => {
    const label = labels.items.find(label => label.id === id);
    const card = local.rows.find(row => row.card?.id === id || row.id === id)?.card;
    const name = label?.name ?? card?.displayName ?? "";
    return { id, name, initial: Array.from(name)[0] ?? "", sub: label?.organization ?? card?.organization ?? "", seed: id };
  };

  // 勾了的行：Toast 期间留在原位（勾 + 划线），之后从名单消失（画板 5）。
  const [doneRows, setDoneRows] = useState<ReadonlyMap<string, { row: NsTaskRowData; index: number }>>(new Map());
  const [toast, setToast] = useState<{ text: string; undo?: () => void; note?: boolean } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);
  const showToast = useCallback((next: { text: string; undo?: () => void; note?: boolean }, after?: () => void) => {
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
    const live = [
      ...(selected ?? []).map(task => ({ ...nsTaskRow(task, clock, tt), day: task.dueAt ? nsTaskClock(Date.parse(task.dueAt), timeZone).today : task.plannedDate ?? "9999-99-99" })),
      ...lifecycleRows,
    ].sort((a, b) => a.day.localeCompare(b.day)).slice(0, shown);
    const out: (NsTaskRowData & { done?: boolean })[] = live.filter((r) => !doneRows.has(r.id));
    // 勾了的行插回原来的位置（镜像已经把它算作完了）。
    [...doneRows.values()].sort((a, b) => a.index - b.index).forEach(({ row, index }) => out.splice(Math.min(index, out.length), 0, { ...row, done: true }));
    return out;
  }, [selected, shown, clock, tt, doneRows, lifecycleRows, timeZone]);

  const showCompleted = (id: string, drop: () => void, text = t("tasks.ns.completed"), noteToast = false) => {
    showToast({ text, note: noteToast, undo: () => {
      setToast(null);
      void setCompleted(id, "reopen").then(back => { if (back && alive.current) { drop(); showToast({ text: t("tasks.ns.reopened") }); } });
    } }, drop);
  };
  const finishNote = (recorded: boolean) => {
    if (!note) return;
    const current = note;
    setNote(null);
    showCompleted(current.id, current.drop, recorded ? todoText(taskTodoCopy[language].toastNote, { name: current.person.id ? personFor(current.person.id).name : current.person.name }) : t("tasks.ns.completed"), true);
  };
  const check = async (id: string) => {
    if (doneRows.has(id) || dispatching.current || busy.current) return;
    const lifecycle = followups.items?.find(item => id === `lifecycle:${item.taskId}` || id === item.taskId);
    if (lifecycle) { setFollow({ connectionId: lifecycle.connectionId, taskId: lifecycle.taskId, contactId: lifecycle.contactId }); return; }
    const task = tasks?.find(task => task.id === id);
    const position = rows.findIndex(row => row.id === id);
    const index = position < 0 ? rows.length : position;
    const row = rows[index] ?? (task ? nsTaskRow(task, clock, tt) : null);
    if (!task || !row) return;
    dispatching.current = true;
    try {
      const person = task.relatedContactId ? personFor(task.relatedContactId) : null;
      if (task.category === "meeting" && person?.id) {
        if (auth.offline || source.offline) { toastApi.error(t("sync.needsNetwork")); return; }
        const allowed = await loadInitialProposalAvailability(client, person.id);
        if (!alive.current) return;
        if (allowed === null) { toastApi.error(taskTodoCopy[language].unavailable); return; }
        if (allowed) { setProposal(person); return; }
      }
      setDoneRows(m => new Map(m).set(id, { row, index }));
      const drop = () => setDoneRows(m => { const next = new Map(m); next.delete(id); return next; });
      const ok = await setCompleted(id, "complete");
      if (!alive.current) return;
      if (!ok) { drop(); return; }
      if (person && !auth.offline && !source.offline) setNote({ id, person, drop });
      else showCompleted(id, drop);
    } finally { dispatching.current = false; }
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
    done: move.taskId ? () => { void check(move.taskId!); } : null,
    primary: () => {
      if (move.primary.kind === "link") router.push(move.primary.href as Href);
      else setOpenedDraft(move.key);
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
  for (const item of followups.items ?? []) { if (!item.dueAt || tasks?.some(task => task.id === item.taskId)) continue; const day = nsTaskClock(Date.parse(item.dueAt), timeZone).today; if (day <= clock.today) head.today++; if (day < clock.today) head.overdue++; }
  const inboxCount = useRelationshipInboxBadgeCount(scopeKey);
  const meName = auth.user?.name?.trim() || auth.user?.email?.trim() || "";
  const filtered = scope !== "all" || Boolean(search.trim());
  const listState = todoListState({ loading: source.loading, failed: Boolean(source.failure && source.canonical === null), count: tasks && (tasks.length || followups.items) ? tasks.length + lifecycleRows.length : null, filtered });
  const moveFailed = !todo.page && todo.state.kind !== "loading";
  const total = (selected?.length ?? 0) + lifecycleRows.length;
  const pickedLabel = picked ? `${Number(picked.slice(5, 7))}/${Number(picked.slice(8, 10))}` : null;

  if (openedDraft) return <NsTaskDraftScreen entry={openedDraft} session={draftSession.current} onClose={closeDraft} onHandedOff={() => { setMoveAt(Math.max(0, moves.findIndex(move => move.key === openedDraft))); closeDraft(); setHandoffRevision(n => n + 1); }} onResolved={completed => { const item = todo.page?.nextMoves.items.find(item => item.key === openedDraft) ?? handoffs.map(retryTodoHandoffItem).find(item => item?.key === openedDraft); closeDraft(); setHandoffRevision(n => n + 1); refreshAll(); if (completed) { if (item?.taskId) showCompleted(item.taskId, () => undefined); else showToast({ text: taskTodoCopy[language].doneIt }); } }} />;
  if (proposal) return <NsTaskProposalScreen person={proposal.id ? personFor(proposal.id) : proposal} onClose={() => setProposal(null)} onSaved={refreshAll} />;
  if (follow) return <NsTaskFollowScreen {...follow} onClose={() => { setFollow(null); refreshAll(); }} />;
  const sentMove = (move && todo.page?.nextMoves.items.find(item => item.key === move.key && pendingTodoHandoff(handoffs, item, new Date().toISOString()))) ?? handoffs.map(retryTodoHandoffItem).find(item => item !== null);

  return (
    <>
      <NsTaskView
        shell={{ searchLabel: t("network.ns.shellSearch"), onSearch: () => router.push("/search" as Href), inboxLabel: t("network.ns.shellInbox"), inboxUnread: inboxCount !== undefined,
          onInbox: () => router.push("/inbox" as Href), meLabel: t("network.ns.shellMe"), meInitial: Array.from(meName)[0]?.toUpperCase() ?? "", meSeed: auth.actorId ? `user:${auth.actorId}` : null, meChoice: selfAvatar, onMe: () => router.push("/profile" as Href) }}
        sub={listState === "failed" || followups.hasMore ? [{ t: taskTodoCopy[language].unknownHead }] : nsTaskSub({ ...head, doneWeek: tasks ? head.doneWeek : null }, tt)}
        onTile={(segment) => openMainTab(router, `/task?seg=${segment}`)}
        listState={listState}
        onRetry={refreshAll}
        moveFailed={moveFailed}
        move={moveView}
        moveContent={sentMove ? <NsTaskDraftScreen entry={sentMove.key} session={draftSession.current} cardOnly onResolved={completed => {
          setHandoffRevision(n => n + 1); refreshAll();
          if (completed) { if (sentMove.taskId) showCompleted(sentMove.taskId, () => undefined); else showToast({ text: taskTodoCopy[language].doneIt }); }
        }} /> : undefined}
        moveDots={moves.length > 1 ? { count: moves.length, index: moveAt % moves.length } : null}
        decisions={decisions ? { count: decisions.count, rows: decisionRows } : null}
        search={search}
        onSearch={setSearch}
        filterCount={scope !== "all" ? 1 : 0}
        filterOpen={filterOpen}
        onFilter={() => { setDraftScope(scope); setFilterOpen(true); }}
        onAdd={() => setAddOpen(true)}
        rows={rows}
        onCheck={id => void check(id)}
        onOpen={id => {
          const item = followups.items?.find(item => id === `lifecycle:${item.taskId}` || id === item.taskId);
          if (item) setFollow({ connectionId: item.connectionId, taskId: item.taskId, contactId: item.contactId });
          else router.push(`/tasks/${encodeURIComponent(id)}` as Href);
        }}
        // 读取中：名单先只画「＋ タスクを追加」（骨架属全局状态稿，未接，同 Web）。
        few={Boolean(tasks) && !filtered && total <= 3}
        more={total > shown || scope !== "personal" && followups.hasMore}
        noMatch={Boolean(tasks) && filtered && total === 0}
        onEndReached={() => {
          if (total > shown) setShown(n => n + NS_TASK_PAGE_SIZE);
          else if (scope !== "personal" && followups.hasMore) void followups.loadMore().then(ok => {
            if (ok && alive.current) setShown(n => n + NS_TASK_PAGE_SIZE);
          });
        }}
        onRefresh={pull.onRefresh}
        refreshing={pull.refreshing}
        todoToast={toast?.note}
        toast={toast ? { text: toast.text, ...(toast.undo ? { actionLabel: t("tasks.ns.undo"), onAction: toast.undo } : {}) } : null}
        sheet={<>
          {note ? <NsTaskNoteScreen person={note.person.id ? personFor(note.person.id) : note.person} onSkip={() => finishNote(false)} onRecorded={() => finishNote(true)} /> : null}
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
