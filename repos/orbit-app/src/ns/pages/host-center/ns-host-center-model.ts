import type { HostCenterEventRow, HostCenterFilter, HostCenterResponse, HostTodoItem } from "../../../api/contract/host-events";
import type { IconName } from "../../../components/ui/Icon";
import { checkInHref, consoleHref, hostTime, tokyoParts } from "../../../screens/host/host-model";
import { centerCopy, hostMessage, type HostLanguage, type HostMessage } from "./host-copy";

export const centerFilters = ["all", "upcoming", "live", "ended", "inactive"] as const;
export const parseCenterFilter = (param: string | string[] | undefined): HostCenterFilter => {
  const value = Array.isArray(param) ? param[0] : param;
  return centerFilters.find((filter) => filter === value) ?? "all";
};

export function centerPath(filter: HostCenterFilter, query: string, page: number) {
  const search = query.trim();
  return `/api/host/center?filter=${filter}${search ? `&q=${encodeURIComponent(search)}` : ""}${page > 1 ? `&page=${page}` : ""}`;
}

export function mergeCenterRows(first: readonly HostCenterEventRow[], next: readonly HostCenterEventRow[]) {
  const seen = new Set(first.map((row) => row.eventId));
  return [...first, ...next.filter(({ eventId }) => {
    if (seen.has(eventId)) return false;
    seen.add(eventId);
    return true;
  })];
}

export interface CenterRow {
  id: string;
  title: string;
  when: HostMessage;
  cover: string | null;
  tag: { k: "goal" | "offer" | "plain" | "todo"; l: HostMessage };
  applied: string;
  appliedSub: HostMessage;
  next: HostMessage;
  checkIn: boolean;
  href: string;
  checkInHref: string;
}

export interface CenterTodo {
  key: string;
  icon: IconName;
  tone: "" | "acc" | "bad";
  title: HostMessage;
  sub: HostMessage;
  btn: HostMessage;
  href: string;
}

export interface CenterData {
  state: "empty" | "list" | "loading" | "error";
  upcoming: number | null;
  appliedMonth: number | null;
  nextM: { title: string; line: HostMessage; cover: string | null; href: string } | null;
  counts: Record<HostCenterFilter, number> | null;
  rows: readonly CenterRow[];
  more: boolean;
  todo: readonly CenterTodo[];
  outreach: { eventTitle: string; href: string } | null;
  org: { name: string; events: number } | null;
  ended: { note: HostMessage; checkIn: number | null; follow: number | null } | null;
  sampleCovers: readonly (string | null)[];
}

export const centerPending: CenterData = {
  state: "loading", upcoming: null, appliedMonth: null, nextM: null, counts: null,
  rows: [], more: false, todo: [], outreach: null, org: null, ended: null, sampleCovers: [],
};

const C = centerCopy;
const weekdays = {
  ja: ["日", "月", "火", "水", "木", "金", "土"],
  zh: ["周日", "周一", "周二", "周三", "周四", "周五", "周六"],
  en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
} as const;

const nowDay = (ms: number) => Math.floor((ms + 9 * 3600000) / 86400000);
const daysUntil = (date: string, now: number) => nowDay(Date.parse(date)) - nowDay(now);
const shortDate = (date: string | null) => {
  const parts = tokyoParts(date);
  return parts ? `${parts.month}/${parts.day}` : "—";
};
const publishAt = (date: string | null) => {
  const time = date ? Date.parse(date) : NaN;
  if (!Number.isFinite(time)) return null;
  const iso = new Date(time - 3600000).toISOString();
  return `${shortDate(iso)} ${hostTime(iso)}`;
};
const withLanguages = (fn: (language: HostLanguage) => string) => ({ ja: fn("ja"), zh: fn("zh"), en: fn("en") });
const day = (parts: NonNullable<ReturnType<typeof tokyoParts>>, language: HostLanguage) => {
  const value = `${parts.month}/${parts.day}`;
  const weekday = weekdays[language][parts.wd];
  return language === "en" ? `${value} (${weekday})` : `${value}（${weekday}）`;
};

function timeAndVenue(date: string | null, venue: string | null, now: number) {
  const parts = tokyoParts(date);
  if (!date || !parts) return venue ?? "";
  return withLanguages((language) => {
    const time = hostTime(date);
    const dateTime = daysUntil(date, now) === 0
      ? hostMessage({ t: C.rowToday, p: { time } }, language)
      : `${day(parts, language)}${language === "en" ? " " : ""}${time}`;
    return venue ? `${dateTime} · ${venue}` : dateTime;
  });
}

function nextNote(row: HostCenterEventRow): HostMessage {
  const note = row.note;
  switch (note.kind) {
    case "check_in_open": return { t: C.nCheckInOpen, p: { n: note.count ?? 0 } };
    case "matching_missing": {
      const d = publishAt(row.startsAt);
      return d ? { t: C.nMatching, p: { d } } : C.nMatchingPlain;
    }
    case "review_pending": return { t: C.nReview, p: { n: note.count ?? 0 } };
    case "followup": return { t: C.nFollowup, p: { r: note.rate == null ? "—" : `${note.rate}%` } };
    case "draft": return C.nDraft;
    case "cancelled": return { t: C.nNotified, p: { n: note.count ?? row.applied } };
    case "archived": return C.nArchived;
    case "none": return "";
  }
}

function toRow(row: HostCenterEventRow, now: number): CenterRow {
  const cap = row.capacity;
  const applied = cap ? `${row.applied} / ${cap}` : String(row.applied);
  const base = {
    id: row.eventId, title: row.title, when: timeAndVenue(row.startsAt, row.venue, now), cover: null,
    href: consoleHref(row.eventId), checkInHref: checkInHref(row.eventId), checkIn: row.action === "open_check_in",
    next: nextNote(row), applied,
  };
  const checkedIn = { t: C.checkedIn, p: { n: row.checkedIn ?? "—" } };
  switch (row.status) {
    case "draft": return { ...base, tag: { k: "plain", l: C.sDraft }, applied: "—", appliedSub: cap ? { t: C.cap, p: { n: cap } } : C.capNone };
    case "upcoming": return { ...base, tag: { k: "goal", l: C.sPublished }, appliedSub: cap ? { t: C.seatsLeft, p: { n: Math.max(0, cap - row.applied) } } : C.capNone };
    case "live": return { ...base, tag: { k: "offer", l: C.sLive }, appliedSub: { t: C.arrived, p: { n: row.checkedIn ?? 0 } } };
    case "ended": return { ...base, tag: { k: "plain", l: C.sEnded }, appliedSub: checkedIn };
    case "archived": return { ...base, tag: { k: "plain", l: C.sArchived }, appliedSub: checkedIn };
    case "cancelled": return { ...base, tag: { k: "todo", l: C.sCancelled }, appliedSub: { t: C.cancelledOn, p: { d: shortDate(row.note.at ?? null) } } };
  }
}

function toTodo(item: HostTodoItem, date: string | null): CenterTodo {
  const { kind, eventId, eventTitle: title, count } = item;
  const base = { key: `${kind}-${eventId}`, sub: title, btn: C.tOpen };
  const matching = { ...base, icon: "layers", tone: "acc", href: consoleHref(eventId, "matching") } as const;
  switch (kind) {
    case "matching_missing": {
      const d = publishAt(date);
      return { ...matching, title: C.tMatching, sub: d ? { t: C.tMatchingSub, p: { title, d } } : title, btn: C.tGenerate };
    }
    case "generate_matching": return { ...matching, title: C.tMatching, btn: C.tGenerate };
    case "publish_matching": return { ...matching, title: C.tPublishMatching };
    case "profile_incomplete": return { ...base, icon: "user", tone: "", title: { t: C.tProfile, p: { n: count ?? 0 } }, sub: C.tProfileSub, btn: C.tReview, href: `${consoleHref(eventId)}?notice=profile_incomplete` };
    case "review_pending": return { ...base, icon: "users", tone: "acc", title: { t: C.tReviewPending, p: { n: count ?? 0 } }, btn: C.tReview, href: consoleHref(eventId, "people") };
    case "publish_form": return { ...base, icon: "pen", tone: "", title: C.tPublishForm, href: consoleHref(eventId, "setup") };
    case "open_check_in": return { ...base, icon: "check", tone: "acc", title: C.tOpenCheckIn, href: checkInHref(eventId) };
  }
}

export function centerViewData(data: HostCenterResponse, rows: readonly HostCenterEventRow[], org: CenterData["org"], query: string, now: number): CenterData {
  const counts = data.filterCounts;
  const total = counts.all + counts.inactive;
  const empty = data.summary.eventCount === 0 && total === 0 && !query.trim();
  const live = rows.find((row) => row.status === "live");
  const upcoming = rows.filter((row) => row.status === "upcoming" && row.startsAt)
    .sort((a, b) => Date.parse(a.startsAt!) - Date.parse(b.startsAt!))[0];
  const dates = new Map(rows.map((row) => [row.eventId, row.startsAt]));
  const kpi = data.kpi;
  let nextM: CenterData["nextM"] = null;
  if (live) {
    nextM = { title: live.title, line: { t: C.mToday, p: { time: hostTime(live.startsAt) } }, cover: null, href: checkInHref(live.eventId) };
  } else if (upcoming?.startsAt) {
    const date = upcoming.startsAt;
    const parts = tokyoParts(date);
    nextM = { title: upcoming.title, line: parts ? { t: C.mNext, p: { d: withLanguages((language) => day(parts, language)), n: daysUntil(date, now) } } : "", cover: null, href: consoleHref(upcoming.eventId) };
  }
  return {
    ...centerPending, state: empty ? "empty" : "list", counts, nextM, org,
    upcoming: kpi?.upcoming ?? data.summary.activeCount, appliedMonth: data.summary.appliedThisMonth,
    rows: rows.map((row) => toRow(row, now)), more: data.page < Math.min(100, data.pageCount),
    todo: data.todo.map((item) => toTodo(item, dates.get(item.eventId) ?? null)),
    outreach: !empty && total <= 3 && upcoming ? { eventTitle: upcoming.title, href: consoleHref(upcoming.eventId, "setup") } : null,
    ended: counts.ended > 0 && kpi && (kpi.averageCheckInRate != null || kpi.followupRate != null)
      ? { note: { t: counts.ended === 1 ? C.endedOne : C.endedAvg, p: { n: counts.ended } }, checkIn: kpi.averageCheckInRate, follow: kpi.followupRate } : null,
  };
}
