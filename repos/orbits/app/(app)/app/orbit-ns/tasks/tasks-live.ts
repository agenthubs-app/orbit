"use client";

// Task 新风格页 ← 现有接口（WEB-1TO1-PLAN §10 P4「接现有数据」）。只读现有接口，不另起数据：
//   名单 = /api/tasks/page（旧「タスク一覧」同一接口：種類 scope、検索 query、游标翻页，顺序 = 期限超過 → 今日 → 以后 → 无期限）
//   页头 = /api/tasks/page 的 dueWindow（今日まで / 昨日まで 两个只读计数）+ status=completed（completedAt 落在本周的条数）
//   今日の一手 / あなたの判断待ち = /api/todo/page（旧 To-do 同一接口；todoPageView 整理动作与去处；与ホーム共用缓存）
//   今日の一手 没有 AI 推荐时的退回项 = /api/profile（完成度）· /api/events/mine?range=upcoming · /api/contacts/summary（人数）
// 写：完了 / 元に戻す = tasks-client setCompleted（旧タスク一覧同一写法）；追加 = tasks-client create；判断 = todo-decision-client。
// 设计稿上有、现有接口没有的（要点标签 + 备忘、草稿正文、新しい順、要点 / 関連 筛选、追加时选関連）不显示，见 §10 P4「缺」。
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { z } from "zod";

import { contactCardSummarySchema } from "../../../../../shared/api-schema/contact-card-page";
import { myEventsResponseSchema } from "../../../../../shared/api-schema/events-mine";
import { taskPageSchema } from "../../../../../shared/api-schema/task-page";
import { todoPageSchema } from "../../../../../shared/api-schema/todo-page";
import type { ContactCardSummaryDTO } from "../../../../../shared/contract/contact-card-page";
import type { MyEventsResponse } from "../../../../../shared/contract/events-mine";
import type { TodoPageContract } from "../../../../../shared/contract/todo-page";
import { localParts } from "../../../../../features/tasks/local-date-time";
import { useAreaChanges } from "../../orbit-change-watch";
import { homeTodoPagePath } from "../../orbit-2026/home/home-model";
import { useHomeResource } from "../../orbit-2026/home/use-home-resource";
import { createTodoDecisionClient } from "../../orbit-2026/todo/todo-decision-client";
import { todoPageView } from "../../orbit-2026/todo/todo-view-model";
import { initials } from "../../orbit-2026/ui/Basics";
import { createTasksClient } from "../../tasks/tasks-client";
import type { TaskRowView } from "../../tasks/tasks-view-model";
import type { NsAvatarTone } from "../home/home-vm";
import type { NsText } from "../ns-text";
import type { NsDecision, NsDecisionAction, NsMsg, NsNextMove, NsTaskRow, NsTaskScope, NsTasksVM } from "./tasks-vm";

export const NS_TASKS_PAGE_SIZE = 10;

const TONES: NsAvatarTone[] = ["mc1", "mc2", "mc3", "mc4", "mc5"];
const toneOf = (id: string): NsAvatarTone => TONES[[...id].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7) % TONES.length]!;

// ——— 文字 ———
export const NS_TASK_KIND: Record<"follow" | "task", NsText> = {
  follow: { ja: "人脈のフォロー", zh: "人脉跟进", en: "Network follow-up" },
  task: { ja: "タスク", zh: "任务", en: "Task" },
};
const DUE_TODAY: NsText = { ja: "今日", zh: "今天", en: "Today" };
/** 没有关联人时，関連 = 任务的类别（接口的 category）。 */
const CATEGORY: Record<TaskRowView["category"], { icon: string; label: NsText }> = {
  relationship: { icon: "users", label: { ja: "人脈", zh: "人脉", en: "Network" } },
  meeting: { icon: "users", label: { ja: "面談", zh: "会面", en: "Meeting" } },
  event: { icon: "ticket", label: { ja: "イベント", zh: "活动", en: "Events" } },
  work: { icon: "brief", label: { ja: "仕事", zh: "工作", en: "Work" } },
  personal: { icon: "user", label: { ja: "個人", zh: "个人", en: "Personal" } },
  other: { icon: "task", label: { ja: "その他", zh: "其他", en: "Other" } },
};

// ——— 日期（浏览器时区；与旧 To-do / タスク一覧 相同：today + timeZone 交给接口排序）———
const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export function nsTaskClock(now = new Date()) {
  let timeZone = "Asia/Tokyo";
  try { timeZone = new Intl.DateTimeFormat().resolvedOptions().timeZone || timeZone; } catch { /* keep Tokyo */ }
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const weekday = (start.getDay() + 6) % 7; // 月曜 = 0
  return {
    timeZone, today: ymd(start), yesterday: ymd(addDays(start, -1)), tomorrow: ymd(addDays(start, 1)),
    /** 今週の日曜（「今週中」の期限）。 */
    weekEnd: ymd(addDays(start, 6 - weekday)),
    todayStartIso: start.toISOString(), tomorrowStartIso: addDays(start, 1).toISOString(), weekStartMs: addDays(start, -weekday).getTime(),
  };
}
type Clock = ReturnType<typeof nsTaskClock>;

const md = (day: string) => { const [, m, d] = day.split("-"); return `${Number(m)}/${Number(d)}`; };
/** 任务的日子 = 有 dueAt 用它的本地日期，否则 plannedDate（与接口 taskDay 相同）。 */
function taskDay(row: Pick<TaskRowView, "dueAt" | "plannedDate">, clock: Clock): string | null {
  if (row.dueAt) { try { return localParts(row.dueAt, clock.timeZone).date; } catch { return null; } }
  return row.plannedDate ?? null;
}

export function nsTaskRow(row: TaskRowView, clock: Clock): NsTaskRow {
  const day = taskDay(row, clock);
  const contact = row.relatedContact;
  const cat = CATEGORY[row.category] ?? CATEGORY.other;
  return {
    id: row.id, href: `/app/tasks/${encodeURIComponent(row.id)}`, title: row.title,
    kind: row.relationship ? NS_TASK_KIND.follow : NS_TASK_KIND.task,
    point: null,
    rel: contact ? { kind: "person", initial: initials(contact.namePreview) || "·", tone: toneOf(contact.id), name: contact.namePreview, seed: contact.id } : { kind: "icon", icon: cat.icon, label: cat.label },
    due: !day ? "—" : day === clock.today ? DUE_TODAY : md(day),
    overdue: Boolean(day && day < clock.today),
    contactId: contact?.id ?? null, relationship: Boolean(row.relationship), category: row.category,
  };
}

// ——— 判断待ち（todoPageView 已按来源算好能做的动作与去处）———
const SRC = {
  suggestion: { ja: "iOrbit の提案", zh: "iOrbit 的建议", en: "iOrbit suggestion" },
  agent: { ja: "iOrbit の確認待ち", zh: "iOrbit 待确认", en: "iOrbit approvals" },
  plan: { ja: "プランの確認", zh: "计划确认", en: "Plan check" },
  question: { ja: "1日1問", zh: "每天一问", en: "One question a day" },
  entity: { ja: "会話の下書き", zh: "会话草稿", en: "Conversation drafts" },
  contact: { ja: "連絡先の下書き", zh: "联系人草稿", en: "Contact drafts" },
} satisfies Record<string, NsText>;
const ACT = {
  makeTask: { ja: "タスクにする", zh: "设为任务", en: "Make a task" },
  approve: { ja: "承認する", zh: "批准", en: "Approve" },
  confirm: { ja: "確定する", zh: "确认", en: "Confirm" },
  open: { ja: "開く", zh: "打开", en: "Open" },
  skip: { ja: "見送る", zh: "跳过", en: "Skip" },
  wrong: { ja: "違う", zh: "不对", en: "Not right" },
} satisfies Record<string, NsText>;

function decisions(page: TodoPageContract): NsTasksVM["decisions"] {
  const view = todoPageView(page);
  const items = view.decisions.items.map((row): NsDecision => {
    const can = (a: NsDecisionAction) => row.actions.includes(a);
    const base = { key: row.key, title: row.title, sub: row.subtitle ?? row.contactName ?? null };
    switch (row.source) {
      case "task_suggestion": return { ...base, icon: "sparkle", mobileIcon: "sparkle", src: SRC.suggestion, yes: can("accept") ? { label: ACT.makeTask, action: "accept", href: null } : null, no: can("dismiss") ? { label: ACT.skip, action: "dismiss" } : null };
      case "agent_action": return { ...base, icon: "sparkle", mobileIcon: "sparkle", src: SRC.agent, yes: can("accept") ? { label: ACT.approve, action: "accept", href: null } : null, no: can("dismiss") ? { label: ACT.skip, action: "dismiss" } : null };
      case "plan_pending": return { ...base, icon: "flag", mobileIcon: "target", src: SRC.plan, yes: can("accept") ? { label: ACT.confirm, action: "accept", href: null } : null, no: can("dismiss") ? { label: ACT.wrong, action: "dismiss" } : null };
      case "entity_draft": return { ...base, icon: "msg", mobileIcon: "msg", src: SRC.entity, yes: row.href ? { label: ACT.open, action: null, href: row.href } : null, no: null };
      case "contact_draft": return { ...base, icon: "user", mobileIcon: "user", src: SRC.contact, yes: row.href ? { label: ACT.open, action: null, href: row.href } : null, no: null };
      default: return { ...base, icon: "msg", mobileIcon: "card", src: SRC.question, yes: null, no: null };
    }
  });
  const count = view.decisions.count.value ?? items.length;
  return { count, items, more: count > 3 };
}

// ——— 今日の一手：AI 的一手（todo/page nextMoves）；没有时退回人人都有的下一步 ———
const profileSchema = z.object({
  completeness: z.object({
    card: z.object({ score: z.number(), items: z.array(z.object({ key: z.string(), done: z.boolean() }).passthrough()) }).passthrough().optional().catch(undefined),
  }).passthrough().optional().catch(undefined),
}).passthrough();
type ProfileAnswer = z.infer<typeof profileSchema>;
const UPCOMING_PATH = "/api/events/mine?range=upcoming";
const MISSING: Record<string, NsText> = { companyRole: { ja: "会社・役職", zh: "公司・职位", en: "Company & role" }, offering: { ja: "できること", zh: "我能提供", en: "I can help with" }, seeking: { ja: "求めていること", zh: "在寻找", en: "Looking for" }, intro: { ja: "自己紹介", zh: "自我介绍", en: "Intro" } };
const SCAN: NsText = { ja: "名刺をスキャン", zh: "扫描名片", en: "Scan cards" };
const SNAP: NsText = { ja: "撮るだけで連絡先になります", zh: "拍一下就能变成联系人", en: "Snap a card to add a contact" };
const WD = { ja: ["日", "月", "火", "水", "木", "金", "土"], zh: ["日", "一", "二", "三", "四", "五", "六"], en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] } as const;

function fallbackMoves(profile: ProfileAnswer | null, upcoming: MyEventsResponse | null, summary: ContactCardSummaryDTO | null, now: Date): NsNextMove[] {
  const out: NsNextMove[] = [];
  const missing = (profile?.completeness?.card?.items ?? []).filter((i) => !i.done && MISSING[i.key]).map((i) => i.key);
  if (missing.includes("seeking")) {
    out.push({ key: "fb:seeking", title: { ja: "プロフィールの「求めていること」を書く", zh: "填写个人资料中的「在找什么」", en: "Fill in \"What you're looking for\" on your profile" },
      reason: { ja: "イベントの席決めとおすすめに使われます", zh: "用于活动排座和推荐", en: "Used for event seating and recommendations" }, reasonIcon: "user", draft: null,
      primary: { kind: "link", href: "/app/profile?edit=tags", icon: "pen", label: { ja: "書く", zh: "去填写", en: "Write" } }, taskId: null, ctx: null, fallback: true });
  } else if (missing.length) {
    out.push({ key: "fb:profile", title: { ja: "プロフィールを仕上げる", zh: "完善个人资料", en: "Finish your profile" },
      reason: { t: { ja: "未入力：{items}", zh: "未填写：{items}", en: "Missing: {items}" }, p: { items: missing.length === 1 ? MISSING[missing[0]!]! : { ja: missing.map((k) => MISSING[k]!.ja).join("・"), zh: missing.map((k) => MISSING[k]!.zh).join("、"), en: missing.map((k) => MISSING[k]!.en).join(", ") } } },
      reasonIcon: "user", draft: null, primary: { kind: "link", href: missing.some((k) => k === "offering") ? "/app/profile?edit=tags" : "/app/profile?edit=card", icon: "pen", label: { ja: "編集", zh: "编辑", en: "Edit" } }, taskId: null, ctx: null, fallback: true });
  }
  const next = (upcoming?.items ?? []).filter((e) => e.status === "registered" && !e.privateEvent && !e.eventId.startsWith("assessment:") && Date.parse(e.startsAt) > now.getTime())
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))[0];
  if (next) {
    const d = new Date(next.startsAt);
    const days = Math.max(0, Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 86_400_000));
    out.push({ key: `fb:event:${next.eventId}`, title: { t: { ja: "「{title}」の準備をする", zh: "为「{title}」做准备", en: "Get ready for {title}" }, p: { title: next.title } },
      reason: { t: { ja: "{date}（{wd}）{time} · あと {n} 日", zh: "{date}（周{wd}）{time} · 还有 {n} 天", en: "{date} ({wd}) {time} · in {n} days" }, p: { date: `${d.getMonth() + 1}/${d.getDate()}`, time: `${pad(d.getHours())}:${pad(d.getMinutes())}`, n: days, wd: { ja: WD.ja[d.getDay()]!, zh: WD.zh[d.getDay()]!, en: WD.en[d.getDay()]! } } },
      reasonIcon: "ticket", draft: null, primary: { kind: "link", href: `/app/events/${encodeURIComponent(next.eventId)}`, icon: "ticket", label: { ja: "イベントを開く", zh: "打开活动", en: "Open event" } }, taskId: null, ctx: null, fallback: true });
  }
  const none = (summary?.total ?? 0) === 0;
  out.push(none
    ? { key: "fb:scan-first", title: { ja: "最初の名刺をスキャンする", zh: "扫描第一张名片", en: "Scan your first card" },
      reason: { ja: "まだ人脈が 0 人です。撮るだけで連絡先になります", zh: "人脉还是 0 人。拍一下就能变成联系人", en: "Your network is empty. Snap a card to add a contact" }, mobileReason: SNAP, reasonIcon: "card", draft: null,
      primary: { kind: "link", href: "/app/contacts/new/scan", icon: "scan", label: SCAN }, taskId: null,
      ctx: { title: { ja: "はじめての名刺", zh: "第一张名片", en: "Your first card" }, sub: { ja: "いまの人脈 0 人", zh: "现在人脉 0 人", en: "0 people in your network" } }, fallback: true }
    : { key: "fb:scan", title: { ja: "名刺をスキャンする", zh: "扫描名片", en: "Scan a card" }, reason: SNAP, reasonIcon: "card", draft: null,
      primary: { kind: "link", href: "/app/contacts/new/scan", icon: "scan", label: SCAN }, taskId: null, ctx: null, fallback: true });
  return out;
}

function aiMoves(page: TodoPageContract): NsNextMove[] {
  const raw = new Map(page.nextMoves.items.map((i) => [i.key, i]));
  return todoPageView(page).nextMoves.items.map((item) => ({
    key: item.key, title: item.title, reason: item.subtitle ?? null, reasonIcon: "msg", draft: null, primary: { kind: "draft" as const },
    taskId: item.sample ? null : raw.get(item.key)?.taskId ?? null, ctx: null, fallback: false,
  }));
}

// ——— 读取 ———
type TaskPage = z.output<typeof taskPageSchema>;
async function readTaskPage(params: Record<string, string>, signal?: AbortSignal): Promise<TaskPage | null> {
  try {
    const response = await fetch(`/api/tasks/page?${new URLSearchParams(params)}`, { credentials: "same-origin", cache: "no-store", signal });
    const body = await response.json().catch(() => null) as { success?: boolean; data?: unknown } | null;
    if (!response.ok || body?.success !== true) return null;
    const parsed = taskPageSchema.safeParse(body.data);
    return parsed.success ? parsed.data : null;
  } catch { return null; }
}

/** 页头三个数：今日まで（期限超過 + 今日）/ 昨日まで（期限超過）/ 本周完成数，及未完了总数。 */
async function readHead(clock: Clock, signal: AbortSignal): Promise<{ today: number; overdue: number; doneWeek: number | null; open: number } | null> {
  const base = { status: "open", scope: "all", limit: "1", today: clock.today, timeZone: clock.timeZone };
  const [upToToday, overdue] = await Promise.all([
    readTaskPage({ ...base, plannedThrough: clock.today, dueBefore: clock.tomorrowStartIso }, signal),
    readTaskPage({ ...base, plannedThrough: clock.yesterday, dueBefore: clock.todayStartIso }, signal),
  ]);
  if (!upToToday || !overdue) return null;
  // 已完了按完成（更新）时间新→旧排：数到本周以前为止（最多 4 页 × 50）。
  let doneWeek: number | null = 0;
  let cursor: string | null = null;
  for (let i = 0; i < 4; i++) {
    const page: TaskPage | null = await readTaskPage({ status: "completed", scope: "all", limit: "50", today: clock.today, timeZone: clock.timeZone, ...(cursor ? { cursor } : {}) }, signal);
    if (!page) { doneWeek = null; break; }
    const inWeek = page.items.filter((t) => t.completedAt && Date.parse(t.completedAt) >= clock.weekStartMs).length;
    doneWeek += inWeek;
    if (inWeek < page.items.length || !page.hasMore) break;
    cursor = page.nextCursor;
  }
  return { today: upToToday.total, overdue: overdue.total, doneWeek, open: upToToday.counts.open };
}

/** 当前条件下的件数（手机面板「N 件を表示」）。 */
export async function nsTasksMatchCount(scope: NsTaskScope, query: string): Promise<number | null> {
  const clock = nsTaskClock();
  const page = await readTaskPage({ status: "open", scope, query: query.trim(), limit: "1", today: clock.today, timeZone: clock.timeZone });
  return page?.total ?? null;
}

interface ListState { key: string; rows: TaskRowView[]; total: number; cursor: string | null; loading: boolean; failed: boolean; ready: boolean }

export interface NsTasksLive {
  vm: NsTasksVM | null;
  loadMore: () => void;
  refresh: () => void;
  client: ReturnType<typeof createTasksClient>;
  decide: (key: string, action: NsDecisionAction) => Promise<boolean>;
  /** 当前 todo 页（草稿抽屉用：标题 / 理由 / 是否可交接）。 */
  todoPage: TodoPageContract | null;
  clock: Clock;
}

/** 全部读取；名单与页头回答（或失败）后出视图。失败的块按「没有数据」处理。 */
export function useNsTasksLive(scope: NsTaskScope, query: string): NsTasksLive {
  const [clock, setClock] = useState(() => nsTaskClock());
  // 跨天：今日 / 期限超過 按新日期算。
  useEffect(() => { const id = window.setInterval(() => setClock((c) => { const n = nsTaskClock(); return n.today === c.today ? c : n; }), 60_000); return () => window.clearInterval(id); }, []);
  const client = useMemo(() => createTasksClient(), []);
  const decisionClient = useMemo(() => createTodoDecisionClient(), []);
  const todo = useHomeResource(homeTodoPagePath(), todoPageSchema);
  const profile = useHomeResource("/api/profile", profileSchema);
  const upcoming = useHomeResource(UPCOMING_PATH, myEventsResponseSchema);
  const summary = useHomeResource("/api/contacts/summary", contactCardSummarySchema);
  const [version, setVersion] = useState(0);
  const refresh = useCallback(() => { setVersion((v) => v + 1); todo.retry(); }, [todo.retry]); // eslint-disable-line react-hooks/exhaustive-deps
  useAreaChanges(["tasks"], () => setVersion((v) => v + 1));

  // 页头
  const [head, setHead] = useState<Awaited<ReturnType<typeof readHead>> | undefined>(undefined);
  useEffect(() => {
    const controller = new AbortController();
    void readHead(clock, controller.signal).then((h) => { if (!controller.signal.aborted) setHead(h); });
    return () => controller.abort();
  }, [clock, version]);

  // 名单（条件变了从头读；version 变了在原处重读第一批）
  const key = JSON.stringify([scope, query.trim(), clock.today]);
  const [list, setList] = useState<ListState>({ key, rows: [], total: 0, cursor: null, loading: true, failed: false, ready: false });
  const listRef = useRef(list);
  listRef.current = list;
  useEffect(() => {
    let alive = true;
    setList((l) => (l.key === key ? { ...l, loading: true } : { key, rows: [], total: 0, cursor: null, loading: true, failed: false, ready: false }));
    client.loadScopedPage("open", scope, query, null, { today: clock.today, timeZone: clock.timeZone })
      .then((page) => { if (alive) setList({ key, rows: page.items, total: page.total, cursor: page.nextCursor, loading: false, failed: false, ready: true }); })
      .catch(() => { if (alive) setList({ key, rows: [], total: 0, cursor: null, loading: false, failed: true, ready: true }); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, version]);
  const loadMore = useCallback(() => {
    const l = listRef.current;
    if (l.loading || !l.cursor) return;
    const at = l.key;
    setList({ ...l, loading: true });
    client.loadScopedPage("open", scope, query, l.cursor, { today: clock.today, timeZone: clock.timeZone })
      .then((page) => setList((cur) => {
        if (cur.key !== at) return cur;
        const seen = new Set(cur.rows.map((r) => r.id));
        return { ...cur, rows: [...cur.rows, ...page.items.filter((r) => !seen.has(r.id))], total: page.total, cursor: page.nextCursor, loading: false };
      }))
      .catch(() => setList((cur) => (cur.key === at ? { ...cur, loading: false } : cur)));
  }, [client, scope, query, clock]);

  const decide = useCallback(async (k: string, action: NsDecisionAction) => {
    const page = todo.kind === "ready" ? todo.data : null;
    const item = page?.decisions.items.find((row) => row.key === k);
    if (!page || !item || item.sample) return false;
    let nextVisibleAt: string | undefined;
    if (item.source === "task_suggestion" && action === "snooze") {
      const t = new Date(); t.setDate(t.getDate() + 1); t.setHours(9, 0, 0, 0);
      nextVisibleAt = t.toISOString();
    }
    try { await decisionClient.decide(item, action, { nextVisibleAt }); } catch { return false; }
    refresh();
    return true;
  }, [todo, decisionClient, refresh]);

  const ready = <T,>(r: { kind: string; data?: T }): T | null => (r.kind === "ready" ? (r as { data: T }).data : null);
  const todoPage = ready<TodoPageContract>(todo);
  const fallbackLoading = [profile, upcoming, summary].some((r) => r.kind === "loading");
  const loading = head === undefined || !list.ready || list.key !== key || todo.kind === "loading" || fallbackLoading;

  const vm = useMemo((): NsTasksVM | null => {
    if (loading) return null;
    const ai = todoPage ? aiMoves(todoPage) : [];
    const moves = ai.length ? ai : fallbackMoves(ready<ProfileAnswer>(profile), ready<MyEventsResponse>(upcoming), ready<ContactCardSummaryDTO>(summary), new Date());
    const filtered = scope !== "all" || Boolean(query.trim());
    return {
      head: { today: head?.today ?? 0, overdue: head?.overdue ?? 0, todayOnly: Math.max(0, (head?.today ?? 0) - (head?.overdue ?? 0)), doneWeek: head?.doneWeek ?? null },
      openTotal: head?.open ?? list.total,
      total: list.total,
      rows: list.rows.map((r) => nsTaskRow(r, clock)),
      more: Boolean(list.cursor),
      few: !filtered && list.total <= 3,
      nextMoves: moves,
      decisions: todoPage ? decisions(todoPage) : { count: 0, items: [], more: false },
      designOnly: false,
      listFailed: list.failed, nextFailed: todo.kind === "error", headUnknown: head === null,
      empty: !filtered && !list.failed && list.total === 0, moveOverdue: true,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, head, list, todoPage, clock, scope, query, profile.kind, upcoming.kind, summary.kind, todo.kind]);

  // 写后重读 / 换条件时：上一份视图留在屏上直到新回答到（不闪回空白；同 orbit-last-answer 的做法）。
  const last = useRef<NsTasksVM | null>(null);
  if (vm) last.current = vm;
  return { vm: vm ?? last.current, loadMore, refresh, client, decide, todoPage, clock };
}

export type { NsMsg };

/**
 * Task 二级页（NSW4-E：カレンダー / メモ / プラン / タスクの詳細）共用的页头与右栏：页头三个数 + To-do 数（readHead）、
 * 今日の一手（AI / 退回项）、あなたの判断待ち —— 与 To-do 一级页同一批接口、同一份整理，不读 To-do 名单。
 */
export interface NsTaskChrome {
  /** null = 还在读。 */
  side: Pick<NsTasksVM, "head" | "openTotal" | "nextMoves" | "decisions" | "designOnly"> | null;
  refresh: () => void;
  client: ReturnType<typeof createTasksClient>;
  decide: (key: string, action: NsDecisionAction) => Promise<boolean>;
  todoPage: TodoPageContract | null;
}
export function useNsTaskChrome(enabled = true): NsTaskChrome {
  const [clock] = useState(() => nsTaskClock());
  const client = useMemo(() => createTasksClient(), []);
  const decisionClient = useMemo(() => createTodoDecisionClient(), []);
  const todo = useHomeResource(homeTodoPagePath(), todoPageSchema);
  const profile = useHomeResource("/api/profile", profileSchema);
  const upcoming = useHomeResource(UPCOMING_PATH, myEventsResponseSchema);
  const summary = useHomeResource("/api/contacts/summary", contactCardSummarySchema);
  const [version, setVersion] = useState(0);
  const refresh = useCallback(() => { setVersion((v) => v + 1); todo.retry(); }, [todo.retry]); // eslint-disable-line react-hooks/exhaustive-deps
  useAreaChanges(["tasks"], () => setVersion((v) => v + 1));
  const [head, setHead] = useState<Awaited<ReturnType<typeof readHead>> | undefined>(undefined);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    void readHead(clock, controller.signal).then((h) => { if (!controller.signal.aborted) setHead(h); });
    return () => controller.abort();
  }, [clock, version, enabled]);
  const decide = useCallback(async (k: string, action: NsDecisionAction) => {
    const page = todo.kind === "ready" ? todo.data : null;
    const item = page?.decisions.items.find((row) => row.key === k);
    if (!page || !item || item.sample) return false;
    let nextVisibleAt: string | undefined;
    if (item.source === "task_suggestion" && action === "snooze") {
      const t = new Date(); t.setDate(t.getDate() + 1); t.setHours(9, 0, 0, 0);
      nextVisibleAt = t.toISOString();
    }
    try { await decisionClient.decide(item, action, { nextVisibleAt }); } catch { return false; }
    refresh();
    return true;
  }, [todo, decisionClient, refresh]);
  const ready = <T,>(r: { kind: string; data?: T }): T | null => (r.kind === "ready" ? (r as { data: T }).data : null);
  const todoPage = ready<TodoPageContract>(todo);
  const loading = head === undefined || todo.kind === "loading" || [profile, upcoming, summary].some((r) => r.kind === "loading");
  const side = useMemo((): NsTaskChrome["side"] => {
    if (loading) return null;
    const ai = todoPage ? aiMoves(todoPage) : [];
    return {
      head: { today: head?.today ?? 0, overdue: head?.overdue ?? 0, todayOnly: Math.max(0, (head?.today ?? 0) - (head?.overdue ?? 0)), doneWeek: head?.doneWeek ?? null },
      openTotal: head?.open ?? 0,
      nextMoves: ai.length ? ai : fallbackMoves(ready<ProfileAnswer>(profile), ready<MyEventsResponse>(upcoming), ready<ContactCardSummaryDTO>(summary), new Date()),
      decisions: todoPage ? decisions(todoPage) : { count: 0, items: [], more: false },
      designOnly: false,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, head, todoPage, profile.kind, upcoming.kind, summary.kind]);
  const last = useRef<NsTaskChrome["side"]>(null);
  if (side) last.current = side;
  return { side: side ?? last.current, refresh, client, decide, todoPage };
}
