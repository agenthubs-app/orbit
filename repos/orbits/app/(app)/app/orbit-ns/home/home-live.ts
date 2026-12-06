"use client";

// ホーム新风格页 ← 现有接口（WEB-1TO1-PLAN §10 P2「接现有数据」）。只读现有接口，不另起数据；读取都走旧首页同一个
// useHomeResource（按路径共享、SWR、写后刷新），所以和旧首页 / 其他页读的是同一份缓存：
//   /api/contacts/summary · /api/events/mine（upcoming / past）· /api/events/discover · /api/todo/page ·
//   /api/profile · /api/inbox/secretary/preview · /api/home/guide-progress · /api/guide/state
// 设计稿上有、现有接口没有的（今月の名刺交換、交流の記録、提案卡里的「谁在哪桌」…）不显示，见 §10 P2「缺」。
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { z } from "zod";

import { contactCardSummarySchema } from "../../../../../shared/api-schema/contact-card-page";
import { eventDiscoverResponseSchema } from "../../../../../shared/api-schema/event-discover";
import { myEventsResponseSchema } from "../../../../../shared/api-schema/events-mine";
import { todoPageSchema } from "../../../../../shared/api-schema/todo-page";
import { monthlyAddedFromCounts, monthlyAddedFromDates } from "../../../../../shared/compute/network-list-derivations";
import type { ContactCardSummaryDTO } from "../../../../../shared/contract/contact-card-page";
import type { EventDiscoverResponse, EventDiscoverRow } from "../../../../../shared/contract/event-discover";
import type { MyEventItem, MyEventsResponse } from "../../../../../shared/contract/events-mine";
import type { OrbitLanguage } from "../../../../../shared/contract/language";
import type { SecretaryPreviewDTO } from "../../../../../shared/contract/secretary-preview";
import type { TodoPageContract } from "../../../../../shared/contract/todo-page";
import { useOrbitLanguage } from "../../orbit-language-context";
import { ADD_SCAN_HREF } from "../../orbit-2026/add/AddContactDoors";
import { useGuideProgress, useSecretaryPreview } from "../../orbit-2026/home/HomeCards";
import { homeTodoPagePath } from "../../orbit-2026/home/home-model";
import { visibleSecretaryItems } from "../../orbit-2026/home/secretary-model";
import { useHomeResource } from "../../orbit-2026/home/use-home-resource";
import { initials } from "../../orbit-2026/ui/Basics";
import { nsText, type NsText } from "../ns-text";
import type { NsHomeFrameVM } from "./home-loading";
import type { NsAvatarTone, NsHomeEvent, NsHomeKpi, NsHomeNudge, NsHomeTodo, NsHomeVM, NsMsg } from "./home-vm";

const TONES: NsAvatarTone[] = ["mc1", "mc2", "mc3", "mc4", "mc5"];
const toneOf = (id: string): NsAvatarTone => TONES[[...id].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7) % TONES.length]!;
const DAY = 86_400_000;
/** discover 行的 href 是 /events/<id>（两端共用）；Web 站内要加 /app（同 events-live）。 */
const appHref = (href: string) => (href.startsWith("/app/") ? href : `/app${href}`);

const profileSchema = z.object({
  profile: z.object({
    displayName: z.string().catch(""), organization: z.string().catch(""), role: z.string().catch(""),
    offering: z.array(z.string()).optional().catch(undefined), seeking: z.array(z.string()).optional().catch(undefined),
    handles: z.object({ email: z.string().optional(), lineId: z.string().optional(), wechatId: z.string().optional() }).partial().passthrough().optional().catch(undefined),
  }).passthrough(),
  completeness: z.object({
    card: z.object({ score: z.number(), items: z.array(z.object({ key: z.string(), done: z.boolean() }).passthrough()) }).passthrough().optional().catch(undefined),
  }).passthrough().optional().catch(undefined),
}).passthrough();
type ProfileAnswer = z.infer<typeof profileSchema>;
const guideStateSchema = z.object({ bannerCollapsed: z.boolean().catch(false), dismissedAfterEvents: z.array(z.string()).catch([]).optional() }).passthrough();

const PAST_PATH = "/api/events/mine?range=past&limit=50";
const UPCOMING_PATH = "/api/events/mine?range=upcoming";
const DISCOVER_PATH = "/api/events/discover?period=upcoming&sort=date";

// ——— 日期文字（三语；日文与设计稿同格式）———
const WD = { ja: ["日", "月", "火", "水", "木", "金", "土"], zh: ["周日", "周一", "周二", "周三", "周四", "周五", "周六"], en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] } as const;
const MON_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const hm = (d: Date) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
const md = (d: Date) => `${d.getMonth() + 1}/${d.getDate()}`;
const wdOf = (d: Date, lang: OrbitLanguage) => (lang === "en" ? ` (${WD.en[d.getDay()]})` : `（${WD[lang][d.getDay()]}）`);
const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

const HEAD_DATE: NsText = { ja: "{m}月{d}日{wd}", zh: "{m}月{d}日{wd}", en: "{day}, {mon} {d}" };
const TODAY: NsText = { ja: "今日", zh: "今天", en: "today" };
const DAYS_LEFT: NsText = { ja: "あと {n} 日", zh: "还有 {n} 天", en: "in {n} days" };
const VENUE_PRE: NsText = { ja: "{title} · {start} 開始{venue}", zh: "{title} · {start} 开始{venue}", en: "{title} · starts {start}{venue}" };

export function headDate(now: Date, lang: OrbitLanguage): string {
  return nsText(HEAD_DATE, lang, { m: now.getMonth() + 1, d: now.getDate(), wd: wdOf(now, lang), day: WD.en[now.getDay()]!, mon: MON_EN[now.getMonth()]! });
}
function eventWhen(startsAt: string, venue: string | null | undefined, allDay: boolean, lang: OrbitLanguage): string {
  const d = new Date(startsAt);
  return `${md(d)}${wdOf(d, lang)}${allDay ? "" : hm(d)}${venue ? ` · ${venue}` : ""}`;
}
function daysLeft(startsAt: string, now: Date, lang: OrbitLanguage): string {
  const d = new Date(startsAt);
  const n = Math.round((startOfDay(d) - startOfDay(now)) / DAY);
  const left = nsText(n <= 0 ? TODAY : DAYS_LEFT, lang, { n });
  return `${md(d)}${wdOf(d, lang)}${lang === "en" ? " " : ""}· ${left}`;
}

// ——— KPI ———
function heights(counts: number[]): number[] {
  const max = Math.max(0, ...counts);
  return counts.map((c) => (max ? Math.round((c / max) * 100) : 0));
}
const CHIP_PHRASE: Record<string, NsText> = {
  meishi: { ja: "名刺から {n} 人", zh: "名片 {n} 人", en: "{n} from cards" }, event: { ja: "イベントで {n} 人", zh: "活动 {n} 人", en: "{n} from events" }, linkedin: { ja: "LinkedIn から {n} 人", zh: "LinkedIn {n} 人", en: "{n} from LinkedIn" },
  phone: { ja: "電話帳から {n} 人", zh: "通讯录 {n} 人", en: "{n} from phone contacts" }, manual: { ja: "手入力で {n} 人", zh: "手动添加 {n} 人", en: "{n} added by hand" }, self: { ja: "招待コードで {n} 人", zh: "邀请码 {n} 人", en: "{n} via invite code" },
};
const NOTE_NETWORK_EMPTY: NsText = { ja: "名刺を撮ると、ここに数えられます", zh: "拍下名片后会计入这里", en: "Photograph a card and it's counted here" };
const THIS_MONTH: NsText = { ja: "今月", zh: "本月", en: "This month" };
const NONE_PEOPLE: NsText = { ja: "まだいません", zh: "还没有", en: "None yet" };
const NONE_YET: NsText = { ja: "まだありません", zh: "还没有", en: "None yet" };

function networkKpi(summary: ContactCardSummaryDTO, nowMs: number): NsHomeKpi {
  const counts = monthlyAddedFromCounts(summary.addedByMonth, nowMs).map((m) => m.count);
  const added = summary.addedThisMonth ?? 0;
  const chips = Object.entries(summary.sourceChips ?? {}).filter(([k, n]) => n > 0 && CHIP_PHRASE[k]).sort((a, b) => b[1] - a[1]).slice(0, 2);
  const note: NsMsg = summary.total === 0 || !chips.length ? NOTE_NETWORK_EMPTY : { j: chips.map(([k, n]) => ({ t: CHIP_PHRASE[k]!, p: { n } })) };
  const pill: NsHomeKpi["pill"] = added > 0 ? { kind: "up", n: added, tail: THIS_MONTH } : { kind: "flat", text: summary.total === 0 ? NONE_PEOPLE : { t: { ja: "今月 {n} 人", zh: "本月 {n} 人", en: "{n} this month" }, p: { n: 0 } } };
  const mobileSub: NsHomeKpi["mobileSub"] = added > 0 ? { kind: "up", n: added, tail: THIS_MONTH } : { kind: "text", text: pill.kind === "flat" ? pill.text : "" };
  const h = heights(counts);
  return { key: "network", value: summary.total, spark: h, bars: h, pill, note, mobileSub };
}

const attendedItem = (item: MyEventItem) => item.status === "attended" || Boolean(item.selfAttendance);

function eventsKpi(past: MyEventsResponse, nowMs: number): NsHomeKpi {
  const attended = past.items.filter(attendedItem).sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt));
  const h = heights(monthlyAddedFromDates(attended.map((e) => e.startsAt), nowMs).map((m) => m.count));
  const last = attended[0];
  if (!last) return { key: "events", value: 0, spark: h, bars: h, pill: { kind: "flat", text: NONE_YET }, note: { ja: "申し込んだイベントが、ここに数えられます", zh: "报名的活动会计入这里", en: "Events you sign up for are counted here" }, mobileSub: { kind: "text", text: "—" } };
  const lastText: NsMsg = { t: { ja: "最後 {date}", zh: "最近 {date}", en: "Last {date}" }, p: { date: md(new Date(last.startsAt)) } };
  return { key: "events", value: attended.length, spark: h, bars: h, pill: { kind: "flat", text: lastText }, note: last.title, mobileSub: { kind: "text", text: lastText } };
}

// ——— イベント ———
function homeEvents(discover: EventDiscoverResponse, upcoming: MyEventsResponse, past: MyEventsResponse, lang: OrbitLanguage): NsHomeVM["events"] {
  const mineUp = new Map(upcoming.items.map((e) => [e.eventId, e]));
  const attended = new Set(past.items.filter(attendedItem).map((e) => e.eventId));
  const up = [...discover.all].sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  const mode = up.length ? "upcoming" as const : "past" as const;
  const rows: readonly EventDiscoverRow[] = mode === "upcoming" ? up : (discover.past ?? []);
  const items = rows.slice(0, 3).map((row): NsHomeEvent => {
    const d = new Date(row.startsAt);
    const mine = mineUp.get(row.eventId);
    const status: NsHomeEvent["mine"] = mode === "past" ? (attended.has(row.eventId) ? "attended" : "none") : mine?.status === "registered" ? "registered" : "none";
    let note: NsMsg | null = null;
    if (mode === "upcoming") {
      if (status === "registered") {
        const parts: NsMsg[] = [];
        if (mine?.meetCount) parts.push({ t: { ja: "会いたい人 {m}", zh: "想见的人 {m}", en: "{m} to meet" }, p: { m: mine.meetCount } });
        if (row.knownAttendees?.length) parts.push({ t: { ja: "知り合い {k}", zh: "熟人 {k}", en: "{k} you know" }, p: { k: row.knownAttendees.length } });
        note = parts.length ? { j: parts } : null;
      } else if (row.registrationCount) note = { t: { ja: "{n} 人が参加予定", zh: "{n} 人报名", en: "{n} going" }, p: { n: row.registrationCount } };
    }
    return { id: row.eventId, href: appHref(row.href), cover: row.coverUrl ?? null, month: d.getMonth() + 1, day: d.getDate(), title: row.title,
      when: eventWhen(row.startsAt, row.venue, false, lang), organizer: row.organizerName ?? null, mine: status, note };
  });
  return { mode, total: mode === "upcoming" ? discover.total : discover.pastTotal ?? rows.length, href: mode === "upcoming" ? "/app/events" : "/app/events?period=past", items };
}

const TAG_PROMISE: NsText = { ja: "約束", zh: "约定", en: "Promise" };
const TAG_PLAN: NsText = { ja: "プラン", zh: "计划", en: "Plan" };
const DUE_TODAY: NsText = { ja: "今日", zh: "今天", en: "Today" };
const NEXT_MOVE: NsText = { ja: "次の一手", zh: "下一步", en: "Next step" };

// ——— 今日やること：跟进（过期在前）→ 次の一手。「決めること」属 Task 页，不进首页。———
function homeTodo(data: TodoPageContract, now: Date): { total: number; rows: NsHomeTodo[] } {
  const todo = "/app/tasks?tab=todo";
  const lead = (id: string | undefined, name: string | undefined, icon: string): NsHomeTodo["lead"] => (name ? { initial: initials(name), tone: toneOf(id ?? name), ...(id ? { seed: id } : {}) } : { icon });
  const follow = [...data.followups.items].sort((a, b) => Number(b.overdue) - Number(a.overdue)).map((item): NsHomeTodo => {
    const due = item.dueAt ? new Date(item.dueAt) : null;
    return { key: item.key, href: `${todo}&task=${encodeURIComponent(item.taskId)}`, title: item.titlePreview, tag: item.isPromise === true ? TAG_PROMISE : null, tagKind: "todo", memo: "",
      lead: lead(item.contactId, item.contactNamePreview, "task"), who: item.contactNamePreview ?? "Task", due: !due || sameDay(due, now) ? DUE_TODAY : md(due), overdue: item.overdue };
  });
  const moves = data.nextMoves.items.map((item): NsHomeTodo => {
    const plan = item.source === "plan_today_chance" || item.source === "plan_pending";
    return { key: item.key, href: item.taskId ? `${todo}&task=${encodeURIComponent(item.taskId)}` : todo, title: item.titlePreview, tag: plan ? TAG_PLAN : null, tagKind: plan ? "goal" : "plain",
      memo: item.reasonPreview ?? "", lead: lead(item.contactId, item.contactNamePreview, "sparkle"), who: item.contactNamePreview ?? NEXT_MOVE, due: DUE_TODAY, overdue: false };
  });
  const rows = [...follow, ...moves].slice(0, 3);
  return { total: Math.max(rows.length, data.counts.followups + data.counts.nextMoves), rows };
}

const MISSING: Record<string, NsText> = { companyRole: { ja: "会社・役職", zh: "公司・职位", en: "Company & role" }, offering: { ja: "できること", zh: "我能提供", en: "I can help with" }, seeking: { ja: "求めていること", zh: "在寻找", en: "Looking for" }, intro: { ja: "自己紹介", zh: "自我介绍", en: "Intro" } };
function homeMe(answer: ProfileAnswer | null, sessionName: string): NsHomeVM["me"] {
  const p = answer?.profile;
  const name = p?.displayName?.trim() || sessionName;
  const join = (v: readonly string[] | undefined) => (v ?? []).map((x) => x.trim()).filter(Boolean).join(" · ") || null;
  const items = answer?.completeness?.card?.items ?? [];
  const missingKeys = items.filter((i) => !i.done).map((i) => i.key).filter((k) => MISSING[k]);
  const handles = p?.handles ?? {};
  const contacts = [
    ...(handles.email ? [{ icon: "mail", text: handles.email }] : []),
    ...(handles.lineId ? [{ icon: "msg", text: `LINE ${handles.lineId}` }] : []),
    ...(handles.wechatId ? [{ icon: "msg", text: `WeChat ${handles.wechatId}` }] : []),
  ];
  return {
    initial: initials(name || "·"), name, orgLine: [p?.organization, p?.role].map((x) => x?.trim()).filter(Boolean).join(" · "),
    company: p?.organization?.trim() ?? "", role: p?.role?.trim() ?? "", offering: join(p?.offering), seeking: join(p?.seeking), contacts,
    score: Math.round(answer?.completeness?.card?.score ?? 0), missing: missingKeys.map((k) => MISSING[k]!),
    editHref: "/app/profile?edit=card", missingHref: missingKeys.some((k) => k === "offering" || k === "seeking") ? "/app/profile?edit=tags" : "/app/profile?edit=card",
  };
}

function homeNudges(secretary: SecretaryPreviewDTO | null, events: Map<string, { title: string; startsAt: string; coverUrl?: string | null }>, now: Date, lang: OrbitLanguage): NsHomeNudge[] {
  if (!secretary) return [];
  return visibleSecretaryItems(secretary).map((item) => {
    const n = item.notification;
    const copy = n.copy?.[lang];
    const ev = events.get(item.eventId);
    const reason = copy?.reason ?? n.reason;
    return {
      key: item.key, href: n.target.href!, headline: copy?.title ?? n.title,
      ctx: ev ? { cover: ev.coverUrl ?? null, title: ev.title, sub: daysLeft(ev.startsAt, now, lang) } : null,
      np: reason ? { avatars: [], parts: [{ t: reason }] } : null,
      prompt: { t: { ja: "「{title}」で会う人との話題を作って", zh: "帮我准备在「{title}」上和人聊的话题", en: "Help me prepare topics for the people I'll meet at \"{title}\"" }, p: { title: ev?.title ?? n.object?.name ?? n.title } },
    };
  });
}

function homeVenue(upcoming: MyEventsResponse, now: Date, lang: OrbitLanguage): NsHomeVM["venue"] {
  const today = upcoming.items.find((e) => (e.status === "registered" || e.status === "attended") && !e.privateEvent && !e.eventId.startsWith("assessment:")
    && sameDay(new Date(e.startsAt), now) && Date.parse(e.endsAt ?? e.startsAt) + (e.endsAt ? 0 : 3 * 3_600_000) > now.getTime());
  if (!today) return null;
  const pre = today.status !== "attended";
  const start = hm(new Date(today.startsAt));
  const venue = today.venue ? ` · ${today.venue}` : "";
  const sub = pre ? nsText(VENUE_PRE, lang, { title: today.title, start, venue }) : today.title;
  return { pre, cover: today.coverUrl ?? null, sub, href: `/app/events/${encodeURIComponent(today.eventId)}/live` };
}

/** 12-06：本人参加确定、已结束 7 天内最近的一场 → ふりかえり 横条候选（人数另读会場の記録）。 */
function homeAfter(past: MyEventsResponse, now: Date): NsHomeVM["after"] {
  const nowMs = now.getTime();
  const hit = past.items
    .filter((e) => (e.status === "registered" || attendedItem(e)) && !e.privateEvent && !e.eventId.startsWith("assessment:"))
    .map((e) => ({ e, end: Date.parse(e.endsAt ?? e.startsAt) + (e.endsAt ? 0 : 3 * 3_600_000) }))
    .filter((x) => Number.isFinite(x.end) && x.end <= nowMs && nowMs - x.end < 7 * 86_400_000)
    .sort((a, b) => b.end - a.end)[0]?.e;
  return hit ? { eventId: hit.eventId, title: hit.title, cover: hit.coverUrl ?? null, href: `/app/events/${encodeURIComponent(hit.eventId)}/after` } : null;
}

export interface NsHomeLive { vm: NsHomeFrameVM; closeGuide: () => void }

/** 各卡只等待自己依赖的资源；静态框架与本地日期不等待网络。 */
export function useNsHomeLive(): NsHomeLive {
  const { language } = useOrbitLanguage();
  const lang = language as OrbitLanguage;
  const session = useSession().data?.user;
  const summary = useHomeResource("/api/contacts/summary", contactCardSummarySchema);
  const past = useHomeResource(PAST_PATH, myEventsResponseSchema);
  const upcoming = useHomeResource(UPCOMING_PATH, myEventsResponseSchema);
  const discover = useHomeResource(DISCOVER_PATH, eventDiscoverResponseSchema);
  const todo = useHomeResource(homeTodoPagePath(), todoPageSchema);
  const profile = useHomeResource("/api/profile", profileSchema);
  const secretary = useSecretaryPreview();
  const guide = useGuideProgress();
  const guideState = useHomeResource("/api/guide/state", guideStateSchema);
  const [guideClosed, setGuideClosed] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  // 跨天 / 回到页面：问候与「今日」按新时间算。
  useEffect(() => { const id = window.setInterval(() => setNowMs(Date.now()), 60_000); return () => window.clearInterval(id); }, []);

  const closeGuide = useCallback(() => {
    setGuideClosed(true);
    void fetch("/api/guide/state", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ bannerCollapsed: true }) }).catch(() => undefined);
  }, []);

  const all = [summary, past, upcoming, discover, todo, profile, secretary, guide, guideState];
  const ready = <T,>(r: { kind: string; data?: T }): T | null => (r.kind === "ready" ? (r as { data: T }).data : null);

  const vm = useMemo((): NsHomeFrameVM => {
    const now = new Date(nowMs);
    const s = ready<ContactCardSummaryDTO>(summary);
    const pastData = ready<MyEventsResponse>(past);
    const upData = ready<MyEventsResponse>(upcoming);
    const disc = ready<EventDiscoverResponse>(discover);
    const todoData = ready<TodoPageContract>(todo);
    const prof = ready<ProfileAnswer>(profile);
    const me = homeMe(prof, session?.name?.trim() ?? "");
    const kpis: NsHomeFrameVM["kpis"] = [];
    if (s || summary.kind === "loading") kpis.push({ key: "network", data: s ? networkKpi(s, nowMs) : null });
    if (pastData || past.kind === "loading") kpis.push({ key: "events", data: pastData ? eventsKpi(pastData, nowMs) : null });
    const eventsPending = [discover, upcoming, past].some(r => r.kind === "loading");
    const events = eventsPending ? null : disc && upData && pastData ? homeEvents(disc, upData, pastData, lang) : { mode: "upcoming" as const, total: 0, href: "/app/events", items: [] };
    const todoView = todoData ? homeTodo(todoData, now) : null;
    const g = ready<{ kind: string; steps?: { contacts: boolean; plan: boolean } }>(guide);
    const collapsed = guideClosed || ready<{ bannerCollapsed?: boolean }>(guideState)?.bannerCollapsed === true;
    const done = g?.kind === "progress" && g.steps ? ((Number(g.steps.contacts) + Number(g.steps.plan)) as 0 | 1 | 2) : 2;
    const eventIndex = new Map<string, { title: string; startsAt: string; coverUrl?: string | null }>();
    for (const e of [...(upData?.items ?? []), ...(disc?.all ?? [])]) eventIndex.set(e.eventId, e);
    const hour = now.getHours();
    return {
      greeting: hour < 11 ? "morning" : hour < 18 ? "day" : "evening",
      surname: me.name.split(/\s+/u)[0] ?? me.name, fullName: me.name, date: headDate(now, lang),
      kpis,
      guide: guide.kind !== "loading" && guideState.kind !== "loading" && done < 2 && !collapsed ? { done, href: g?.steps?.contacts ? "/app/tasks?tab=plan" : ADD_SCAN_HREF } : null,
      events, mobileEvents: events,
      todo: todoView && todoView.rows.length ? todoView : null, mobileTodo: todoView?.rows ?? [],
      hasContacts: (s?.total ?? 0) > 0,
      me: profile.kind === "loading" ? null : me,
      todoPending: todo.kind === "loading" || (!todoView?.rows.length && summary.kind === "loading"),
      nudges: [secretary, upcoming, discover].some(r => r.kind === "loading") ? null : homeNudges(ready<SecretaryPreviewDTO>(secretary), eventIndex, now, lang),
      venue: upData ? homeVenue(upData, now, lang) : null,
      // 12-06：横条「已关」= 服务端 用户×活动（/api/guide/state dismissedAfterEvents）；读失败时 home-after 用本机记录兜底。
      after: pastData && guideState.kind !== "loading" ? (() => {
        const hit = homeAfter(pastData, now);
        const dismissed = ready<{ dismissedAfterEvents?: string[] }>(guideState)?.dismissedAfterEvents ?? [];
        return hit && !dismissed.includes(hit.eventId) ? hit : null;
      })() : null,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nowMs, lang, guideClosed, session?.name, ...all.map((r) => (r.kind === "ready" ? r.data : r.kind))]);

  return { vm, closeGuide };
}
