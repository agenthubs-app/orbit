// Task › カレンダー（新风格 · NSW4-E）的设计稿示例数据。只在本机门禁 / 预览（ORBIT_REDESIGN_MOCK=ns-taskCalendar，非生产）用。
// 设计稿：task-detail-new-style.html 的 CAL_MANY / CAL_FEW / CAL_PART / WK / 日视图，task-detail-mobile.html 的 WE / DAYCARD。
// 今天：月视图 = 2026-11-29（日）· 当前 11:20；週 / 日 = 2026-11-30（月）。右栏 今日の一手 / 判断待ち 与 To-do 示例同一份（tasks.ts）。
import type { NsCalDay, NsCalEntry, NsCalKind, NsCalendarFixtureVariant, NsCalendarVM } from "../../../app/(app)/app/orbit-ns/tasks/calendar/calendar-vm";
import { nsTasksDesignFixture } from "./tasks";

const min = (t: string) => { const [h, m] = t.split(":").map(Number); return h! * 60 + m!; };
const pad = (n: number) => String(n).padStart(2, "0");
const entry = (key: string, kind: NsCalKind, start: string, end: string | null, title: string, location: string | null = null): NsCalEntry => {
  const allDay = start === "終日";
  const s = allDay ? 0 : min(start);
  const e = allDay ? 1440 : end ? min(end) : s + 60;
  return { key, kind, title, allDay, start: s, end: e, startText: allDay ? "" : start, endText: allDay ? "" : `${pad(Math.floor(e / 60))}:${pad(e % 60)}`, location, href: null };
};
type Row = [NsCalKind, string, string] | [NsCalKind, string, string, string, string?];

// 月格（11/1 日曜 – 12/5）。11/26 的四条带结束时刻（右栏日程条 ST26）。
const MANY: Record<string, Row[]> = {
  "11-2": [["gg", "10:00", "定例 MTG"]], "11-4": [["mt", "13:00", "高橋さんと面談"]], "11-6": [["ev", "19:00", "SaaS 交流会 渋谷"]],
  "11-9": [["gg", "10:00", "定例 MTG"]], "11-10": [["pv", "12:00", "松井さんとランチ"]], "11-12": [["mt", "15:00", "伊藤さんと面談"]],
  "11-13": [["ev", "終日", "Japan SaaS Summit"], ["mt", "16:00", "石川さんと立ち話"]], "11-16": [["gg", "10:00", "定例 MTG"], ["pv", "18:00", "経理の締め"]],
  "11-18": [["mt", "11:00", "山本さんと面談"], ["ev", "19:00", "CFO 勉強会"]], "11-20": [["pv", "10:00", "資料の最終確認"]],
  "11-24": [["gg", "10:00", "定例 MTG"], ["mt", "14:00", "鈴木さんと面談"]], "11-25": [["pv", "09:00", "歯医者"]],
  "11-26": [["gg", "10:00", "定例 MTG", "10:30"], ["mt", "13:00", "高橋さんと面談", "14:00", "オンライン"], ["pv", "15:00", "経理の締め", "16:00"], ["ev", "19:00", "投資家ミートアップ", "21:00", "渋谷ストリーム"]],
  "11-27": [["ev", "18:30", "製造業 DX ナイト"]], "11-29": [["pv", "14:00", "ピッチ資料の見直し", "15:00"]],
  "11-30": [["gg", "10:00", "定例 MTG"], ["mt", "13:00", "王さんと面談"], ["pv", "13:30", "銀行の手続き"]],
  "12-2": [["mt", "16:00", "山本さんと面談"]], "12-4": [["ev", "19:00", "VC ピッチナイト"]],
};
const FEW: Record<string, Row[]> = { "11-4": [["mt", "13:00", "高橋さんと面談"]], "11-18": [["ev", "19:00", "CFO 勉強会"]], "11-26": [["mt", "13:00", "高橋さんと面談"]], "11-29": [["pv", "14:00", "ピッチ資料の見直し", "15:00"]], "12-4": [["ev", "19:00", "VC ピッチナイト"]] };
// 月格同 CAL_PART（去掉 Google）。11/26 的面談：月格写「高橋さんと面談」、右栏 / 当天卡写全名（设计稿两处写法不同 → agendaTitle）。
const PART: Record<string, Row[]> = Object.fromEntries(Object.entries(MANY).map(([k, v]) => [k, v.filter((r) => r[0] !== "gg")]).filter(([, v]) => v.length));

function monthDays(data: Record<string, Row[]>, rename: Record<string, string> = {}): NsCalDay[] {
  const out: NsCalDay[] = [];
  for (let i = 0; i < 35; i++) {
    const nov = i < 30;
    const m = nov ? 11 : 12;
    const d = nov ? i + 1 : i - 29;
    const key = `${m}-${d}`;
    out.push({
      date: `2026-${m}-${pad(d)}`, dayNumber: d, month: m, out: !nov, weekday: i % 7,
      entries: (data[key] ?? []).map((r, k) => { const e = entry(`${key}:${k}`, r[0], r[1], r[3] ?? null, r[2], r[4] ?? null); const full = rename[`${key}:${r[2]}`]; return full ? { ...e, agendaTitle: full } : e; }),
    });
  }
  return out;
}

// 週（11/30 月 – 12/6 日）。
const WEEK: Row[][] = [
  [["gg", "10:00", "定例 MTG", "10:30"], ["mt", "13:00", "王 浩然さんと面談", "14:00", "オンライン"], ["pv", "13:30", "銀行の手続き", "14:30"], ["pv", "16:00", "資料の最終確認", "17:00"], ["ev", "19:00", "VC ピッチナイト", "21:00", "渋谷"]],
  [["mt", "10:30", "高橋 美咲さんと面談", "11:30", "青葉ベンチャーズ"], ["cand", "15:00", "候補 · 王さん", "15:30"]],
  [["ev", "15:00", "Japan SaaS 勉強会", "17:00", "品川"], ["gg", "18:00", "会食", "19:00"]],
  [["cand", "14:00", "候補 · 王さん", "14:30"], ["mt", "16:00", "森 恭平さんと面談", "16:30", "オンライン"]],
  [["cand", "11:00", "候補 · 王さん", "11:30"], ["gg", "12:00", "ランチ", "13:00"]],
  [["ev", "18:30", "日中創業交流会 Vol.5", "21:30", "勝どき"]],
  [],
];
function weekDays(): NsCalDay[] {
  return WEEK.map((rows, i) => {
    const m = i === 0 ? 11 : 12;
    const d = i === 0 ? 30 : i;
    const entries = rows.map((r, k) => entry(`w${i}:${k}`, r[0], r[1], r[3] ?? null, r[2], r[4] ?? null));
    if (i === 0) entries.unshift(entry("w0:allday", "ev", "終日", null, "SaaS Summit 早割 締切"));
    return { date: `2026-${m}-${pad(d)}`, dayNumber: d, month: m, out: false, weekday: (i + 1) % 7, entries };
  });
}

export function nsCalendarDesignFixture(variant: NsCalendarFixtureVariant = "many"): NsCalendarVM {
  const todo = nsTasksDesignFixture(variant === "empty" ? "fresh" : "default");
  const side = variant === "empty"
    ? { head: { today: 0, overdue: 0, todayOnly: 0, doneWeek: 0 }, openTotal: 0, nextMoves: todo.nextMoves, decisions: { count: 0, items: [], more: false }, designOnly: true }
    : { head: todo.head, openTotal: todo.openTotal, nextMoves: todo.nextMoves, decisions: todo.decisions, designOnly: true };
  const base = { canConnect: true, nowMinute: min("11:20"), complete: true, monthEmpty: false, loading: false, side, designOnly: true };
  switch (variant) {
    case "few": return { ...base, mode: "month", date: "2026-11-29", today: "2026-11-29", days: monthDays(FEW), banner: "notConnected", complete: false };
    case "empty": return { ...base, mode: "month", date: "2026-11-29", today: "2026-11-29", days: monthDays({}), banner: "empty", complete: false, monthEmpty: true };
    case "partial": return { ...base, mode: "month", date: "2026-11-26", today: "2026-11-29", days: monthDays(PART, { "11-26:高橋さんと面談": "高橋 美咲さんと面談" }), banner: "reconnect", complete: false };
    case "week": return { ...base, mode: "week", date: "2026-11-30", today: "2026-11-30", days: weekDays(), banner: null };
    case "day": return { ...base, mode: "day", date: "2026-11-30", today: "2026-11-30", days: [weekDays()[0]!], banner: null };
    default: return { ...base, mode: "month", date: "2026-11-26", today: "2026-11-29", days: monthDays(MANY, { "11-26:高橋さんと面談": "高橋 美咲さんと面談" }), banner: null };
  }
}
