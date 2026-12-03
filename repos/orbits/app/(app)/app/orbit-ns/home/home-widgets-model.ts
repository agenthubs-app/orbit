import { z } from "zod";
import type { ContactCardSummaryDTO } from "../../../../../shared/contract/contact-card-page";
import type { MyEventsResponse } from "../../../../../shared/contract/events-mine";
import type { TodoNextMoveItem } from "../../../../../shared/contract/todo-page";
export const homeWidgetProfileSchema = z.object({ completeness: z.object({ card: z.object({ items: z.array(z.object({ key: z.string(), done: z.boolean() })) }).optional() }).optional() });
type ProfileAnswer = z.infer<typeof homeWidgetProfileSchema>;
import type { TodoPageContract } from "../../../../../shared/contract/todo-page";
import { todoPageView } from "../../orbit-2026/todo/todo-view-model";
import type { NsDecision, NsNextMove } from "../tasks/tasks-vm";
import type { NsMsg, NsText } from "../ns-text";

export type HomeOptionalKey = "pending" | "week" | "memo" | "nextAction";
export const HOME_OPTIONAL_KEYS: readonly HomeOptionalKey[] = ["pending", "week", "memo", "nextAction"];
export const isHomeOptional = (key: string): key is HomeOptionalKey => HOME_OPTIONAL_KEYS.includes(key as HomeOptionalKey);
export const W = {
  all: { ja: "すべて {n}", zh: "全部 {n}", en: "All {n}" },
  allMobile: { ja: "すべて", zh: "全部", en: "All" },
  count: { ja: "{n} 件", zh: "{n} 条", en: "{n} items" },
  pendingEmpty: { ja: "判断待ちはありません", zh: "没有待决定的事项", en: "No decisions waiting" },
  weekEmpty: { ja: "今週の予定はありません", zh: "本周没有日程", en: "No plans this week" },
  memoEmpty: { ja: "メモはまだありません", zh: "还没有笔记", en: "No notes yet" },
  emptyMobile: { ja: "ありません", zh: "暂无", en: "None" },
  failed: { ja: "読み込めませんでした", zh: "读取失败", en: "Couldn't load" },
  retry: { ja: "再試行", zh: "重试", en: "Retry" },
  plan: { ja: "プラン", zh: "计划", en: "Plan" },
  unrelated: { ja: "関連なし", zh: "无关联", en: "No relation" },
  openDraft: { ja: "下書きを開く", zh: "打开草稿", en: "Open draft" },
  later: { ja: "あとで", zh: "稍后", en: "Later" },
  done: { ja: "完了", zh: "完成", en: "Done" },
  saved: { ja: "保存しました", zh: "已保存", en: "Saved" },
  writeFailed: { ja: "保存できませんでした", zh: "保存失败", en: "Couldn't save" },
  draftSaved: { ja: "下書きを保存しました（このページだけ）", zh: "草稿已保存（仅本页）", en: "Draft saved (this page only)" },
  copied: { ja: "コピーしました", zh: "已复制", en: "Copied" },
  today: { ja: "今日", zh: "今天", en: "Today" },
  tomorrow: { ja: "明日", zh: "明天", en: "Tomorrow" },
  allDay: { ja: "終日", zh: "全天", en: "All day" },
} satisfies Record<string, NsText>;
const SRC = {
  suggestion: { ja: "iOrbit の提案", zh: "iOrbit 的建议", en: "iOrbit suggestion" }, agent: { ja: "iOrbit の確認待ち", zh: "iOrbit 待确认", en: "iOrbit approvals" },
  plan: { ja: "プランの確認", zh: "计划确认", en: "Plan check" }, entity: { ja: "会話の下書き", zh: "会话草稿", en: "Conversation drafts" },
  contact: { ja: "連絡先の下書き", zh: "联系人草稿", en: "Contact drafts" }, question: { ja: "1日1問", zh: "每天一问", en: "One question a day" },
} satisfies Record<string, NsText>;
const ACT = {
  make: { ja: "タスクにする", zh: "设为任务", en: "Make a task" }, approve: { ja: "承認する", zh: "批准", en: "Approve" }, confirm: { ja: "確定する", zh: "确认", en: "Confirm" },
  skip: { ja: "見送る", zh: "跳过", en: "Skip" }, wrong: { ja: "違う", zh: "不对", en: "Not right" }, open: { ja: "開く", zh: "打开", en: "Open" },
} satisfies Record<string, NsText>;
export function homeDecisions(page: TodoPageContract): { total: number; items: NsDecision[]; failed: boolean } {
  const view = todoPageView(page).decisions;
  const items = view.items.slice(0, 2).map((row): NsDecision => {
    const kind = row.source === "task_suggestion" ? "suggestion" : row.source === "agent_action" ? "agent" : row.source === "plan_pending" ? "plan" : row.source === "entity_draft" ? "entity" : row.source === "contact_draft" ? "contact" : "question";
    const icon = { suggestion: "sparkle", agent: "sparkle", plan: "flag", entity: "msg", contact: "user", question: "msg" }[kind];
    const can = (action: "accept" | "dismiss") => row.actions.includes(action);
    const raw = page.decisions.items.find(item => item.key === row.key)!;
    return { key: row.key, title: row.title, sub: row.subtitle?.trim() || row.contactName?.trim() || null, icon, mobileIcon: kind === "plan" ? "target" : kind === "question" ? "card" : icon, src: SRC[kind],
      yes: kind === "question" ? null : kind === "entity" || kind === "contact" ? raw.actions.includes("open") && row.href ? { label: ACT.open, action: null, href: row.href } : null
        : can("accept") ? { label: kind === "suggestion" ? ACT.make : kind === "plan" ? ACT.confirm : ACT.approve, action: "accept", href: null } : null,
      no: can("dismiss") ? { label: kind === "plan" ? ACT.wrong : ACT.skip, action: "dismiss" } : null };
  });
  return { total: page.counts.decisions, items, failed: view.state === "failed" };
}
export const homeWeekSchema = z.object({ scheduleItems: z.array(z.object({ id: z.string(), sourceId: z.string(), title: z.string(), kind: z.enum(["personal", "meeting", "event"]), state: z.string(), startsAt: z.string(), endsAt: z.string().optional(), allDay: z.boolean().optional(), location: z.string().optional() })) });
export type HomeWeekAnswer = z.infer<typeof homeWeekSchema>;
const WEEKDAY = { ja: ["日", "月", "火", "水", "木", "金", "土"], zh: ["日", "一", "二", "三", "四", "五", "六"], en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] };
const pad = (n: number) => String(n).padStart(2, "0");
const hm = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const md = (d: Date) => `${d.getMonth() + 1}/${pad(d.getDate())}`;
const dayStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export function homeWeekWindow(now: Date) {
  const from = dayStart(now); from.setDate(from.getDate() - (from.getDay() + 6) % 7);
  const to = new Date(from); to.setDate(to.getDate() + 7);
  return { from, to };
}
export function homeWeekPath(now: Date, language: string) {
  const { from, to } = homeWeekWindow(now);
  return `/api/schedule-items?${new URLSearchParams({ scope: "calendar", from: from.toISOString(), to: to.toISOString(), language })}`;
}
export const WEEK_KIND = { meeting: { icon: "users", label: { ja: "面談", zh: "会面", en: "Meeting" } }, event: { icon: "ticket", label: { ja: "イベント", zh: "活动", en: "Event" } }, personal: { icon: "calendar", label: { ja: "個人", zh: "个人", en: "Personal" } } } satisfies Record<string, { icon: string; label: NsText }>;
export function homeWeek(answer: HomeWeekAnswer, now: Date) {
  const { from, to } = homeWeekWindow(now);
  const tomorrow = dayStart(now); tomorrow.setDate(tomorrow.getDate() + 1);
  const rows = answer.scheduleItems.filter(item => {
    const start = Date.parse(item.startsAt);
    const end = item.endsAt ? Date.parse(item.endsAt) : item.allDay ? new Date(new Date(start).getFullYear(), new Date(start).getMonth(), new Date(start).getDate() + 1).getTime() : start;
    return item.state !== "cancelled" && item.state !== "ended" && start < to.getTime() && end > from.getTime() && end > now.getTime();
  }).sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  return { total: rows.length, items: rows.slice(0, 4).map(item => {
    const date = new Date(item.startsAt);
    const day = dayStart(date).getTime();
    const dateText: NsMsg = day === dayStart(now).getTime() ? W.today : day === tomorrow.getTime() ? W.tomorrow : { ja: `${date.getMonth() + 1}/${date.getDate()}（${WEEKDAY.ja[date.getDay()]}）`, zh: `${date.getMonth() + 1}/${date.getDate()}（周${WEEKDAY.zh[date.getDay()]}）`, en: `${date.getMonth() + 1}/${date.getDate()} (${WEEKDAY.en[date.getDay()]})` };
    return { key: item.id, title: item.title, sub: item.location?.trim() || WEEK_KIND[item.kind].label, icon: WEEK_KIND[item.kind].icon, date: dateText, time: item.allDay ? W.allDay : hm(date), href: item.kind === "event" ? `/app/events/${encodeURIComponent(item.sourceId)}` : `/app/tasks?tab=calendar&mode=week&date=${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` };
  }) };
}
export const homeNotesSchema = z.object({ total: z.number(), notes: z.array(z.object({ id: z.string(), title: z.string(), body: z.string(), usedForPlan: z.boolean().optional(), updatedAt: z.string(), contactIds: z.array(z.string()), eventIds: z.array(z.string()), mentions: z.array(z.object({ contactId: z.string().optional(), eventId: z.string().optional(), displayText: z.string(), entityType: z.string().optional() })) })) });
export type HomeNotesAnswer = z.infer<typeof homeNotesSchema>;
export interface HomeMemoRow { key: string; title: string; body: string; plan: boolean; date: string; relation: { icon: string; name: NsMsg | null; id?: string; eventId?: string }; href: string }
export function homeNotes(answer: HomeNotesAnswer): { total: number; items: HomeMemoRow[] } {
  return { total: answer.total, items: answer.notes.slice(0, 3).map(row => {
    const rel = row.mentions.find(m => m.contactId) ?? row.mentions.find(m => m.eventId);
    return { key: row.id, title: row.title.trim() || row.body.split(/\r?\n/u).find(line => line.trim())?.trim() || "", body: row.body.replace(/\s+/gu, " ").trim(), plan: Boolean(row.usedForPlan), date: md(new Date(row.updatedAt)),
      relation: rel ? { icon: rel.eventId ? "ticket" : "users", name: rel.displayText.replace(/^@/u, ""), id: rel.contactId, eventId: rel.eventId } : row.contactIds[0] ? { icon: "users", id: row.contactIds[0], name: null } : row.eventIds[0] ? { icon: "ticket", eventId: row.eventIds[0], name: null } : { icon: "note", name: W.unrelated }, href: `/app/tasks?tab=memo&memo=${encodeURIComponent(row.id)}` };
  }) };
}

// Keep the Task fallback ordering and copy. Task's file is copy-only in W1.
const MISSING: Record<string, NsText> = { companyRole: { ja: "会社・役職", zh: "公司・职位", en: "Company & role" }, offering: { ja: "できること", zh: "我能提供", en: "I can help with" }, seeking: { ja: "求めていること", zh: "在寻找", en: "Looking for" }, intro: { ja: "自己紹介", zh: "自我介绍", en: "Intro" } };
const SCAN: NsText = { ja: "名刺をスキャン", zh: "扫描名片", en: "Scan cards" };
const SNAP: NsText = { ja: "撮るだけで連絡先になります", zh: "拍一下就成为联系人", en: "Snap a card, get a contact" };
const WD = { ja: ["日", "月", "火", "水", "木", "金", "土"], zh: ["日", "一", "二", "三", "四", "五", "六"], en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] } as const;

export function homeFallbackMoves(profile: ProfileAnswer | null, upcoming: MyEventsResponse | null, summary: ContactCardSummaryDTO | null, now: Date): NsNextMove[] {
  const out: NsNextMove[] = [];
  const missing = (profile?.completeness?.card?.items ?? []).filter((i) => !i.done && MISSING[i.key]).map((i) => i.key);
  if (missing.includes("seeking")) {
    out.push({ key: "fb:seeking", title: { ja: "プロフィールの「求めていること」を書く", zh: "填写个人资料中的「在找什么」", en: "Add “Looking for” to your profile" },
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
      ctx: { title: { ja: "はじめての名刺", zh: "第一张名片", en: "Your first card" }, sub: { ja: "いまの人脈 0 人", zh: "现在的人脉 0 人", en: "Network: 0" } }, fallback: true }
    : { key: "fb:scan", title: { ja: "名刺をスキャンする", zh: "扫描名片", en: "Scan a card" }, reason: SNAP, reasonIcon: "card", draft: null,
      primary: { kind: "link", href: "/app/contacts/new/scan", icon: "scan", label: SCAN }, taskId: null, ctx: null, fallback: true });
  return out;
}


export function homeNextMove(item: TodoNextMoveItem): NsNextMove {
  return { key: item.key, title: item.titlePreview, reason: item.reasonPreview?.trim() || null, reasonIcon: "msg", draft: null, primary: { kind: "draft" }, taskId: item.sample ? null : item.taskId ?? null, ctx: null, fallback: false };
}
export type HomeWidgetValue =
  | { key: "pending"; total: number; items: NsDecision[] }
  | { key: "week"; total: number; items: ReturnType<typeof homeWeek>["items"] }
  | { key: "memo"; total: number; items: ReturnType<typeof homeNotes>["items"] }
  | { key: "nextAction"; total: number; items: NsNextMove[] };
export type HomeWidgetState = { kind: "loading" } | { kind: "error" } | { kind: "ready"; value: HomeWidgetValue };
