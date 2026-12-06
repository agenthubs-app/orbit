// ホーム（NS）的取数规则：把原来首页用的数据（人脈汇总 / 参加予定 / 探す / 今日やること / 秘书提醒 / 资料卡 / 引导进度）
// 折成 NsHomeView 要画的东西。规则与 Web 新首页 orbits/app/(app)/app/orbit-ns/home/home-live.ts 一致（两端同一份设计稿）。
// 纯函数，单元测试见 tests/ns-home-model.test.ts。
import { monthlyAddedFromCounts, monthlyAddedFromDates } from "../../../api/compute/network-list-derivations";
import type { ContactCardSummaryDTO } from "../../../api/contract/contact-card-page";
import type { EventDiscoverResponse, EventDiscoverRow } from "../../../api/contract/event-discover";
import type { MyEventItem, MyEventsResponse } from "../../../api/contract/events-mine";
import type { SecretaryPreviewDTO } from "../../../api/contract/secretary-preview";
import type { TodoPageContract } from "../../../api/contract/todo-page";
import type { NsEventCardData, NsMiniStat, NsNudgeData } from "../../home-components";
import type { NsHomeTodoItem } from "./NsHomeView";

type Lang = "ja" | "zh" | "en";
export type HomeT = (key: string, values?: Record<string, string | number>) => string;

/** 加人入口（名刺をスキャン；App 的 /contacts/new 也重定向到这里）。 */
export const HOME_SCAN_HREF = "/contacts/new/scan";

/** はじめの 2 ステップ 横条：人脈 一步没做完 → 加人（名刺をスキャン）；做完 → プラン。与 Web home-live.ts 同一规则。 */
export function homeGuideHref(steps: { contacts: boolean } | null): string {
  return steps?.contacts ? "/task?seg=plan" : HOME_SCAN_HREF;
}

const DAY = 86_400_000;
const LOCALE = { ja: "ja-JP", zh: "zh-CN", en: "en-US" } as const;

/** 日期各部分按用户时区取（Hermes 的 zh-CN 日期拼法不可靠，同 shell-date：只取数字）。 */
export function zonedParts(ms: number, timeZone: string): { ms: number; tz: string; y: number; m: number; d: number; h: number; min: number } {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", hourCycle: "h23" }).formatToParts(new Date(ms));
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? "";
  return { ms, tz: timeZone, y: Number(get("year")), m: Number(get("month")), d: Number(get("day")), h: Number(get("hour")), min: Number(get("minute")) };
}
const dayKey = (p: { y: number; m: number; d: number }) => p.y * 10_000 + p.m * 100 + p.d;
const dayNumber = (p: { y: number; m: number; d: number }) => Date.UTC(p.y, p.m - 1, p.d) / DAY;
const hm = (p: { h: number; min: number }) => `${String(p.h).padStart(2, "0")}:${String(p.min).padStart(2, "0")}`;
const md = (p: { m: number; d: number }) => `${p.m}/${p.d}`;
/** 「（土）」/「（周六）」/「 (Sat)」：星期名按语言由 Intl 给，括号写法在文案里（home.ns.weekday）。 */
const wdOf = (p: { ms: number; tz: string }, lang: Lang, t: HomeT) => t("home.ns.weekday", { w: new Intl.DateTimeFormat(LOCALE[lang], { weekday: "short", timeZone: p.tz }).format(new Date(p.ms)) });

/** 「12/6（土）18:30 · 勝どき」 */
export function eventWhen(startsAt: string, venue: string | null | undefined, timeZone: string, lang: Lang, t: HomeT): string {
  const p = zonedParts(Date.parse(startsAt), timeZone);
  return `${md(p)}${wdOf(p, lang, t)}${hm(p)}${venue ? ` · ${venue}` : ""}`;
}

/** 小数字卡的柱高（按最大值折成 0–100）。 */
export function barHeights(counts: readonly number[]): number[] {
  const max = Math.max(0, ...counts);
  return counts.map((c) => (max ? Math.round((c / max) * 100) : 0));
}

/** 人脈：总人数 · 12 个月新增 · 本月新增（↑ n 今月）；没有人 =「まだいません」。 */
export function networkStat(summary: Pick<ContactCardSummaryDTO, "total" | "addedThisMonth" | "addedByMonth">, cardsAddedAt: readonly string[], nowMs: number, t: HomeT): NsMiniStat {
  const months = summary.addedByMonth ? monthlyAddedFromCounts(summary.addedByMonth, nowMs) : monthlyAddedFromDates(cardsAddedAt, nowMs);
  const added = summary.addedThisMonth ?? 0;
  return {
    key: "network", label: t("home.ns.kpiNetwork"), value: summary.total, unit: t("home.ns.unitPeople"), bars: barHeights(months.map((m) => m.count)),
    sub: added > 0 ? { kind: "up", n: added, tail: t("home.ns.thisMonth") } : { kind: "text", text: summary.total === 0 ? t("home.ns.noneYet") : "—" },
  };
}

const attended = (item: MyEventItem) => item.status === "attended" || Boolean(item.selfAttendance);

/** 参加イベント：去过的活动数 · 12 个月 · 「最後 6/21」。 */
export function eventsStat(past: MyEventsResponse, nowMs: number, timeZone: string, t: HomeT): NsMiniStat {
  const went = past.items.filter(attended).sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt));
  const bars = barHeights(monthlyAddedFromDates(went.map((e) => e.startsAt), nowMs).map((m) => m.count));
  const last = went[0];
  return {
    key: "events", label: t("home.ns.kpiEvents"), value: went.length, unit: t("home.ns.unitTimes"), bars,
    sub: { kind: "text", text: last ? t("home.ns.lastDate", { date: md(zonedParts(Date.parse(last.startsAt), timeZone)) }) : "—" },
  };
}

/** 今日やること：跟进（过期在前）→ 今日の一手，最多 3 行；「決めること」属 Task 页，不进首页（同 Web）。 */
export function homeTodo(page: TodoPageContract, nowMs: number, timeZone: string, t: HomeT): { count: number; rows: NsHomeTodoItem[] } {
  const today = dayKey(zonedParts(nowMs, timeZone));
  const follow = [...page.followups.items].sort((a, b) => Number(b.overdue) - Number(a.overdue)).map((item): NsHomeTodoItem => {
    const due = item.dueAt ? zonedParts(Date.parse(item.dueAt), timeZone) : null;
    return { key: item.key, title: item.titlePreview, tag: item.kind === "task" ? { label: t("network.ns.tagPromise"), tone: "todo" } : undefined,
      due: !due || dayKey(due) === today ? t("home.ns.today") : md(due), overdue: item.overdue };
  });
  const moves = page.nextMoves.items.map((item): NsHomeTodoItem => {
    const plan = item.source === "plan_today_chance" || item.source === "plan_pending";
    return { key: item.key, title: item.titlePreview, tag: plan ? { label: t("network.ns.tagPlan"), tone: "goal" } : undefined, memo: item.reasonPreview || undefined, due: t("home.ns.today"), overdue: false };
  });
  const rows = [...follow, ...moves].slice(0, 3);
  return { count: Math.max(rows.length, page.counts.followups + page.counts.nextMoves), rows };
}

/** 活动横滑：有「これから」就画这些（报名的标「参加予定」+ 想见的人 / 认识的人），没有就画「過去」。 */
export function homeEvents(discover: EventDiscoverResponse, upcoming: MyEventsResponse | null, timeZone: string, lang: Lang, t: HomeT): { past: boolean; total: number; items: NsEventCardData[] } {
  const mine = new Map((upcoming?.items ?? []).map((e) => [e.eventId, e]));
  const up = [...discover.all].sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  const past = up.length === 0;
  const rows: readonly EventDiscoverRow[] = past ? discover.past ?? [] : up;
  const items = rows.slice(0, 3).map((row): NsEventCardData => {
    const p = zonedParts(Date.parse(row.startsAt), timeZone);
    const my = mine.get(row.eventId);
    const registered = !past && my?.status === "registered";
    let note: string | undefined;
    if (!past) {
      if (registered) {
        const parts = [my?.meetCount ? t("home.ns.meet", { n: my.meetCount }) : null, row.knownAttendees?.length ? t("home.ns.known", { n: row.knownAttendees.length }) : null].filter((x): x is string => Boolean(x));
        note = parts.length ? parts.join(" · ") : undefined;
      } else if (row.registrationCount) note = t("home.ns.going", { n: row.registrationCount });
    }
    return { id: row.eventId, cover: row.coverUrl ?? null, month: lang === "en" ? new Intl.DateTimeFormat("en-US", { month: "short", timeZone }).format(new Date(Date.parse(row.startsAt))) : t("home.ns.month", { n: p.m }), day: String(p.d),
      title: row.title, when: eventWhen(row.startsAt, row.venue, timeZone, lang, t), status: registered ? t("home.ns.registered") : undefined, note };
  });
  return { past, total: past ? discover.pastTotal ?? rows.length : discover.total, items };
}

/** 活动当天的会場モード横条：今天报名 / 已签到、还没结束的那场（受付前 = 报名未签到）。 */
export function homeVenue(upcoming: MyEventsResponse, nowMs: number, timeZone: string, t: HomeT): { eventId: string; pre: boolean; cover: string | null; sub: string } | null {
  const today = dayKey(zonedParts(nowMs, timeZone));
  const live = upcoming.items.find((e) => (e.status === "registered" || e.status === "attended") && !e.privateEvent && !e.eventId.startsWith("assessment:")
    && dayKey(zonedParts(Date.parse(e.startsAt), timeZone)) === today && Date.parse(e.endsAt ?? e.startsAt) + (e.endsAt ? 0 : 3 * 3_600_000) > nowMs);
  if (!live) return null;
  const pre = live.status !== "attended";
  return { eventId: live.eventId, pre, cover: live.coverUrl ?? null,
    sub: pre ? t("home.ns.venueStarts", { title: live.title, time: hm(zonedParts(Date.parse(live.startsAt), timeZone)), venue: live.venue ? ` · ${live.venue}` : "" }) : live.title };
}

/** iOrbit 提醒卡：秘书提醒（活动截止 / 准备 / 推荐），顶部 = 关联活动封面 + 名称 + 「12/6（土）· あと 7 日」，中间 = 理由一句。 */
export function homeNudges(preview: SecretaryPreviewDTO | null, events: ReadonlyMap<string, { title: string; startsAt: string; coverUrl?: string | null | undefined }>,
  nowMs: number, timeZone: string, lang: Lang, t: HomeT): (NsNudgeData & { href: string | null })[] {
  if (!preview) return [];
  const today = dayNumber(zonedParts(nowMs, timeZone));
  return preview.items.map((item) => {
    const n = item.notification;
    const copy = n.copy?.[lang];
    const ev = events.get(item.eventId);
    const reason = copy?.reason ?? n.reason;
    const p = ev ? zonedParts(Date.parse(ev.startsAt), timeZone) : null;
    const left = p ? Math.round(dayNumber(p) - today) : 0;
    return {
      key: item.key, href: n.target.href ?? null,
      thumb: { kind: "cover", uri: ev?.coverUrl ?? null },
      title: ev?.title ?? n.object?.name ?? copy?.title ?? n.title,
      sub: p ? `${md(p)}${wdOf(p, lang, t)}${lang === "en" ? " " : ""}· ${left <= 0 ? t("home.ns.today") : t("home.ns.inDays", { n: left })}` : "",
      headline: copy?.title ?? n.title,
      middle: reason ? { kind: "text", parts: [{ t: reason }] } : null,
      primary: t("home.ns.makeTopic"),
    };
  });
}

const MISSING_KEYS: Record<string, string> = { companyRole: "home.ns.missingCompanyRole", offering: "home.ns.missingOffering", seeking: "home.ns.missingSeeking", intro: "home.ns.missingIntro" };

/** 紹介カード：公司 / 役職 / 名字 / できること / 联系方式（邮箱 · LINE · WeChat）+ 完成度与还差的项。 */
export function homeCard(profile: {
  displayName: string; organization: string; role: string; offering?: readonly string[] | undefined;
  handles?: { email?: string | undefined; lineId?: string | undefined; wechatId?: string | undefined } | undefined;
} | null, completeness: { score: number; items: readonly { key: string; done: boolean }[] } | null | undefined, fallbackName: string, t: HomeT) {
  const name = profile?.displayName.trim() || fallbackName;
  const h = profile?.handles ?? {};
  const contacts = [
    ...(h.email ? [{ icon: "mail" as const, text: h.email }] : []),
    ...(h.lineId ? [{ icon: "msg" as const, text: t("home.ns.handleLine", { id: h.lineId }) }] : []),
    ...(h.wechatId ? [{ icon: "msg" as const, text: t("home.ns.handleWechat", { id: h.wechatId }) }] : []),
  ];
  const missing = (completeness?.items ?? []).filter((i) => !i.done && MISSING_KEYS[i.key]).map((i) => i.key);
  return {
    score: Math.round(completeness?.score ?? 0),
    paper: { company: profile?.organization.trim() ?? "", role: profile?.role.trim() ?? "", name, line: (profile?.offering ?? []).map((x) => x.trim()).filter(Boolean).join(" · "), contacts },
    missing: missing.length ? t("home.ns.missing", { n: missing.length, items: missing.map((k) => t(MISSING_KEYS[k]!)).join(t("home.ns.missingJoin")) }) : null,
    /** 还差的是「できること / 求めていること」→ 标签编辑页；其他 → 资料编辑。 */
    missingHref: missing.some((k) => k === "offering" || k === "seeking") ? "/profile/tags" : "/profile/edit",
  };
}

/** 12-06 会后加人脈（home-mobile #7）：本人参加确定、已结束 7 天内最近的一场 → ふりかえり 横条候选（人数另读会場の記録）。同 Web home-live homeAfter。 */
export function homeAfterCandidate(past: MyEventsResponse, nowMs: number): { eventId: string; title: string; cover: string | null } | null {
  const hit = past.items
    .filter((e) => (e.status === "registered" || e.status === "attended" || Boolean(e.selfAttendance)) && !e.privateEvent && !e.eventId.startsWith("assessment:"))
    .map((e) => ({ e, end: Date.parse(e.endsAt ?? e.startsAt) + (e.endsAt ? 0 : 3 * 3_600_000) }))
    .filter((x) => Number.isFinite(x.end) && x.end <= nowMs && nowMs - x.end < 7 * 86_400_000)
    .sort((a, b) => b.end - a.end)[0]?.e;
  return hit ? { eventId: hit.eventId, title: hit.title, cover: hit.coverUrl ?? null } : null;
}
