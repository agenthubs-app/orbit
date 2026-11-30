// Task 一级页（NS · To-do）的取数规则：把原来 Task 页 To-do 段用的数据（本机任务镜像 / /api/todo/page / 资料完成度 / 参加予定 / 人脈人数）
// 折成 NsTaskView 要画的东西。口径与 Web 新 Task 页 orbits/app/(app)/app/orbit-ns/tasks/tasks-live.ts 一致（两端同一份设计稿 task-mobile.html）：
//   页头 = 今日（期限超過 + 今日）件数 · 期限超過 · 今週の完了（completedAt 落在本周一以后）
//   名单 = 未完了任务，種類（すべて / 人脈のフォロー / タスク）+ 検索，按期限（期限超過 → 今日 → 以后 → 无期限）
//   今日の一手 = todo page 的 nextMoves；没有时退回人人都有的下一步（资料「求めていること」/ 资料未填项 / 下一场活动 / 扫名片）
//   あなたの判断待ち = todo page 的 decisions（来源 → 图标 / 出处 / 主动作）
// 设计稿上有、现有数据没有的（要点标签 + 备忘、草稿正文、新しい順、要点 / 関連 筛选、追加时选関連）真实页不画，只在门禁示例数据里画。
// 纯函数，单元测试见 tests/ns-task-model.test.ts。
import type { MyEventsResponse } from "../../../api/contract/events-mine";
import type { TodoDecisionItem, TodoPageContract } from "../../../api/contract/todo-page";
import type { TaskItemContract } from "../../../api/contract/tasks";
import { isRelationshipTask } from "../../../view-models/task-list-scope";
import type { NsTagTone } from "../../components";
import type { NsRichPart } from "../../home-components";

export type TaskT = (key: string, values?: Record<string, string | number>) => string;
export type NsTaskScope = "all" | "relationship" | "personal";
export type NsTaskAddDue = "today" | "tomorrow" | "week" | "date";

const DAY = 86_400_000;
/** 手机名单一次画 10 行，滑到底再加 10 行（设计稿「10 件 + さらに表示」改为滑到底自动加载）。 */
export const NS_TASK_PAGE_SIZE = 10;

type TaskLike = Pick<TaskItemContract, "id" | "title" | "status" | "category" | "relatedContactId" | "updatedAt"> &
  Partial<Pick<TaskItemContract, "dueAt" | "plannedDate" | "completedAt" | "notes">>;

/** 按用户时区取日期（yyyy-mm-dd）。 */
export function zonedDay(ms: number, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(ms));
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}
const shiftDay = (day: string, n: number) => {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d) + n * DAY).toISOString().slice(0, 10);
};
/** 星期（月曜 = 0）。 */
const weekdayIndex = (day: string) => {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
};
const md = (day: string) => { const [, m, d] = day.split("-"); return `${Number(m)}/${Number(d)}`; };

/** 日历日子：今天 / 明天 / 本周日（「今週中」）/ 本周一。 */
export function nsTaskClock(nowMs: number, timeZone: string) {
  const today = zonedDay(nowMs, timeZone);
  const wd = weekdayIndex(today);
  return { timeZone, today, tomorrow: shiftDay(today, 1), weekEnd: shiftDay(today, 6 - wd), weekStart: shiftDay(today, -wd) };
}
export type NsTaskClock = ReturnType<typeof nsTaskClock>;

/** 任务的日子 = 有 dueAt 用它的本地日期，否则 plannedDate（同接口 taskDay）。 */
export function taskDay(task: Pick<TaskLike, "dueAt" | "plannedDate">, timeZone: string): string | null {
  if (task.dueAt && Number.isFinite(Date.parse(task.dueAt))) return zonedDay(Date.parse(task.dueAt), timeZone);
  return task.plannedDate ?? null;
}

/** 页头三个数。 */
export function nsTaskHead(tasks: readonly TaskLike[], clock: NsTaskClock): { today: number; overdue: number; doneWeek: number } {
  let today = 0, overdue = 0, doneWeek = 0;
  for (const task of tasks) {
    if (task.status === "open") {
      const day = taskDay(task, clock.timeZone);
      if (day && day <= clock.today) today += 1;
      if (day && day < clock.today) overdue += 1;
    } else if (task.status === "completed" && task.completedAt && Number.isFinite(Date.parse(task.completedAt))) {
      if (zonedDay(Date.parse(task.completedAt), clock.timeZone) >= clock.weekStart) doneWeek += 1;
    }
  }
  return { today, overdue, doneWeek };
}

/** 页名下一行（.mw-sub）：有期限超過 =「今日 <b>3</b> 件 · <b>期限超過 1 件</b> · 今週の完了 5」，否则「今日 1 件 · 今週の完了 0」。 */
export function nsTaskSub(head: { today: number; overdue: number; doneWeek: number | null }, t: TaskT): NsRichPart[] {
  const parts: NsRichPart[] = head.overdue > 0
    ? [...richParts(t("tasks.ns.subToday", { n: head.today })), { t: " · " }, ...richParts(t("tasks.ns.subOverdue", { n: head.overdue }))]
    : [{ t: t("tasks.ns.subTodayPlain", { n: head.today }) }];
  if (head.doneWeek !== null) parts.push({ t: ` · ${t("tasks.ns.subDone", { n: head.doneWeek })}` });
  return merge(parts);
}

/** 文案里的 <b>…</b> 拆成粗体段。 */
export function richParts(text: string): NsRichPart[] {
  const out: NsRichPart[] = [];
  const re = /<b>(.*?)<\/b>/gu;
  let at = 0;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (m.index > at) out.push({ t: text.slice(at, m.index) });
    out.push({ b: m[1]! });
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push({ t: text.slice(at) });
  return out;
}
const merge = (parts: NsRichPart[]) => parts.reduce<NsRichPart[]>((acc, p) => {
  const last = acc[acc.length - 1];
  if (last && "t" in last && "t" in p) acc[acc.length - 1] = { t: last.t + p.t }; else acc.push(p);
  return acc;
}, []);

export interface NsTaskRowData {
  id: string;
  title: string;
  /** 要点标签 + 一句备忘（现有数据没有：真实页为空，第二行画种类）。 */
  tag?: { label: string; tone: NsTagTone } | undefined;
  memo?: string | undefined;
  /** 第二行的种类（人脈のフォロー / タスク）。 */
  kind: string;
  due: string;
  overdue: boolean;
  relationship: boolean;
}

/** 当前条件下的未完了任务（種類 + 検索），按期限排。 */
export function nsTaskSelect(tasks: readonly TaskLike[], scope: NsTaskScope, query: string, timeZone: string): TaskLike[] {
  const q = query.trim().toLowerCase();
  const keyed = tasks.filter((task) => {
    if (task.status !== "open") return false;
    const rel = isRelationshipTask(task);
    if (scope === "relationship" && !rel) return false;
    if (scope === "personal" && rel) return false;
    return !q || task.title.toLowerCase().includes(q) || (task.notes ?? "").toLowerCase().includes(q);
  }).map((task) => ({ task, day: taskDay(task, timeZone) ?? "9999-99-99", at: task.dueAt ?? "" }));
  keyed.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.at < b.at ? -1 : a.at > b.at ? 1
    : a.task.updatedAt > b.task.updatedAt ? -1 : a.task.updatedAt < b.task.updatedAt ? 1 : a.task.id < b.task.id ? -1 : 1));
  return keyed.map((k) => k.task);
}

export function nsTaskRow(task: TaskLike, clock: NsTaskClock, t: TaskT): NsTaskRowData {
  const day = taskDay(task, clock.timeZone);
  const relationship = isRelationshipTask(task);
  return {
    id: task.id, title: task.title, kind: t(relationship ? "tasks.ns.kindFollow" : "tasks.ns.kindTask"),
    due: !day ? "—" : day === clock.today ? t("tasks.ns.today") : md(day), overdue: Boolean(day && day < clock.today), relationship,
  };
}

/** 追加面板的期限 → plannedDate。 */
export function nsTaskPlannedDate(due: NsTaskAddDue, clock: NsTaskClock, picked: string | null): string | null {
  return due === "today" ? clock.today : due === "tomorrow" ? clock.tomorrow : due === "week" ? clock.weekEnd : picked;
}

// ——— あなたの判断待ち ———
export type NsDecisionIcon = "users" | "target" | "card" | "sparkle" | "msg" | "user";
export interface NsDecisionData {
  key: string;
  icon: NsDecisionIcon;
  title: string;
  /** 「出处 · 一句」。 */
  sub: string;
  /** 右侧主动作（浅主色 XS）；accept = 在这里处理，href = 打开别处；null = 这里不能处理（1日1問）。 */
  yes: { label: string; action: "accept" } | { label: string; href: string } | null;
}

export function nsDecisions(page: TodoPageContract, t: TaskT): { count: number; items: NsDecisionData[] } {
  const items = page.decisions.items.filter((item) => !item.sample).map((item) => nsDecision(item, t));
  return { count: Math.max(items.length, page.counts.decisions), items };
}

function nsDecision(item: TodoDecisionItem, t: TaskT): NsDecisionData {
  const can = item.actions.includes("accept");
  const detail = item.reasonPreview || item.contactNamePreview || "";
  const base = (icon: NsDecisionIcon, src: string) => ({ key: item.key, icon, title: item.titlePreview, sub: detail ? `${t(src)} · ${detail}` : t(src) });
  switch (item.source) {
    case "task_suggestion": return { ...base("users", "tasks.ns.srcSuggestion"), yes: can ? { label: t("tasks.ns.actMakeTask"), action: "accept" } : null };
    case "agent_action": return { ...base("sparkle", "tasks.ns.srcAgent"), yes: can ? { label: t("tasks.ns.actApprove"), action: "accept" } : null };
    case "plan_pending": return { ...base("target", "tasks.ns.srcPlan"), yes: can ? { label: t("tasks.ns.actConfirm"), action: "accept" } : null };
    // 連絡先の下書き = 名片草稿页（同旧 To-do 的「開く」）；会話の下書き 的会话 id 是提供方本地的，不当作已存的会话打开（同旧页）。
    case "contact_draft": return { ...base("user", "tasks.ns.srcContact"), yes: { label: t("tasks.ns.actOpen"), href: "/contacts/new/drafts" } };
    case "entity_draft": return { ...base("msg", "tasks.ns.srcEntity"), yes: null };
    default: return { ...base("card", "tasks.ns.srcQuestion"), yes: null };
  }
}

// ——— 今日の一手 ———
export interface NsMoveData {
  key: string;
  title: string;
  /** 依据一句：AI 的一手 = .mw-p.s（12/18 段落）；退回项 = .np（图标 + 一行）。 */
  reason: string | null;
  reasonIcon: "user" | "card" | "ticket" | null;
  /** 草稿预览（现有接口不给草稿正文 → 真实数据为 null）。 */
  draft: { subject: string; body: string } | null;
  /** draft = 下書きを開く（AI 的一手）；link = 跳转（退回项）。 */
  primary: { kind: "draft" } | { kind: "link"; href: string; icon: "pen" | "ticket" | "scan"; label: string };
  /** 完了：关联任务 id（AI 的一手带 taskId 时）。 */
  taskId: string | null;
  /** 手机缩略行（新用户「はじめての名刺 · いまの人脈 0 人」）。 */
  ctx: { title: string; sub: string } | null;
  fallback: boolean;
}

export function nsAiMoves(page: TodoPageContract): NsMoveData[] {
  return page.nextMoves.items.filter((item) => !item.sample).map((item) => ({
    key: item.key, title: item.titlePreview, reason: item.reasonPreview || null, reasonIcon: null, draft: null, primary: { kind: "draft" },
    taskId: item.taskId ?? null, ctx: null, fallback: false,
  }));
}

const MISSING_KEYS: Record<string, string> = { companyRole: "home.ns.missingCompanyRole", offering: "home.ns.missingOffering", seeking: "home.ns.missingSeeking", intro: "home.ns.missingIntro" };

/** 没有 AI 的一手时人人都有的下一步（同 Web fallbackMoves）。 */
export function nsFallbackMoves(input: {
  completeness: { items: readonly { key: string; done: boolean }[] } | null;
  upcoming: MyEventsResponse | null;
  contactsTotal: number;
  nowMs: number;
  /** 「12/6（土）18:30」 */
  eventWhen: (startsAt: string) => string;
}, t: TaskT): NsMoveData[] {
  const out: NsMoveData[] = [];
  const missing = (input.completeness?.items ?? []).filter((i) => !i.done && MISSING_KEYS[i.key]).map((i) => i.key);
  if (missing.includes("seeking")) {
    out.push({ key: "fb:seeking", title: t("tasks.ns.fbSeekingTitle"), reason: t("tasks.ns.fbSeekingReason"), reasonIcon: "user", draft: null,
      primary: { kind: "link", href: "/profile/tags", icon: "pen", label: t("tasks.ns.fbWrite") }, taskId: null, ctx: null, fallback: true });
  } else if (missing.length) {
    out.push({ key: "fb:profile", title: t("tasks.ns.fbProfileTitle"), reason: t("tasks.ns.fbProfileReason", { items: missing.map((k) => t(MISSING_KEYS[k]!)).join(t("home.ns.missingJoin")) }),
      reasonIcon: "user", draft: null, primary: { kind: "link", href: missing.includes("offering") ? "/profile/tags" : "/profile/edit", icon: "pen", label: t("tasks.ns.fbEdit") },
      taskId: null, ctx: null, fallback: true });
  }
  const next = (input.upcoming?.items ?? []).filter((e) => e.status === "registered" && !e.privateEvent && !e.eventId.startsWith("assessment:") && Date.parse(e.startsAt) > input.nowMs)
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))[0];
  if (next) {
    const days = Math.max(0, Math.round((Date.parse(next.startsAt) - input.nowMs) / DAY));
    out.push({ key: `fb:event:${next.eventId}`, title: t("tasks.ns.fbEventTitle", { title: next.title }), reason: t("tasks.ns.fbEventReason", { when: input.eventWhen(next.startsAt), n: days }),
      reasonIcon: "ticket", draft: null, primary: { kind: "link", href: `/events/${encodeURIComponent(next.eventId)}`, icon: "ticket", label: t("tasks.ns.fbOpenEvent") }, taskId: null, ctx: null, fallback: true });
  }
  const none = input.contactsTotal === 0;
  out.push({ key: none ? "fb:scan-first" : "fb:scan", title: t(none ? "tasks.ns.fbScanFirstTitle" : "tasks.ns.fbScanTitle"), reason: t("tasks.ns.fbSnap"), reasonIcon: "card", draft: null,
    primary: { kind: "link", href: "/contacts/new/scan", icon: "scan", label: t("tasks.ns.fbScan") }, taskId: null,
    ctx: none ? { title: t("tasks.ns.fbScanFirstCtx"), sub: t("tasks.ns.fbScanFirstCtxSub") } : null, fallback: true });
  return out;
}
