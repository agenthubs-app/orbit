// 主催（H1）的日期文字：会場时间（Asia/Tokyo，同 host-model.tokyoParts）。三处（主催 / 作成 / 主催者ページ）共用。
import type { NsMsg, NsText } from "../../ns-text";
import { tokyoParts } from "../../../orbit-2026/host/host-model";

const WD: readonly NsText[] = [
  { ja: "日", zh: "周日", en: "Sun" }, { ja: "月", zh: "周一", en: "Mon" }, { ja: "火", zh: "周二", en: "Tue" }, { ja: "水", zh: "周三", en: "Wed" },
  { ja: "木", zh: "周四", en: "Thu" }, { ja: "金", zh: "周五", en: "Fri" }, { ja: "土", zh: "周六", en: "Sat" },
];
export const HD = {
  /** 「12/6（土）」 */
  day: { ja: "{m}/{d}（{w}）", zh: "{m}/{d}（{w}）", en: "{m}/{d} ({w})" },
  /** 「12/6（土）18:30」 */
  dayTime: { ja: "{m}/{d}（{w}）{time}", zh: "{m}/{d}（{w}）{time}", en: "{m}/{d} ({w}) {time}" },
  /** 「2026/12/6（土）」 */
  full: { ja: "{y}/{m}/{d}（{w}）", zh: "{y}/{m}/{d}（{w}）", en: "{m}/{d}/{y} ({w})" },
  /** 「12/6（土）18:30–21:30」 */
  range: { ja: "{m}/{d}（{w}）{a}–{b}", zh: "{m}/{d}（{w}）{a}–{b}", en: "{m}/{d} ({w}) {a}–{b}" },
  /** 「本日 19:00」 */
  today: { ja: "本日 {time}", zh: "今天 {time}", en: "Today {time}" },
  /** 「12月」（预览卡日期块） */
  month: { ja: "{m}月", zh: "{m}月", en: "{mn}" },
  /** 「a · b」 */
  dot: { ja: "{a} · {b}", zh: "{a} · {b}", en: "{a} · {b}" },
} satisfies Record<string, NsText>;
const EN_MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const hm = (iso: string | null | undefined): string => { const p = tokyoParts(iso); return p ? `${p.hour}:${String(p.minute).padStart(2, "0")}` : ""; };
export const md = (iso: string | null | undefined): string => { const p = tokyoParts(iso); return p ? `${p.month}/${p.day}` : ""; };
/** 「12/6（土）」 */
export function hDay(iso: string | null | undefined): NsMsg {
  const p = tokyoParts(iso);
  return p ? { t: HD.day, p: { m: p.month, d: p.day, w: WD[p.wd]! } } : "";
}
/** 「12/6（土）18:30」 */
export function hDayTime(iso: string | null | undefined): NsMsg {
  const p = tokyoParts(iso);
  return p ? { t: HD.dayTime, p: { m: p.month, d: p.day, w: WD[p.wd]!, time: hm(iso) } } : "";
}
export function hFull(iso: string | null | undefined): NsMsg {
  const p = tokyoParts(iso);
  return p ? { t: HD.full, p: { y: p.year, m: p.month, d: p.day, w: WD[p.wd]! } } : "";
}
export function hRange(start: string | null | undefined, end: string | null | undefined): NsMsg {
  const p = tokyoParts(start);
  return p ? { t: HD.range, p: { m: p.month, d: p.day, w: WD[p.wd]!, a: hm(start), b: hm(end) } } : "";
}
export function hMonth(iso: string | null | undefined): NsMsg {
  const p = tokyoParts(iso);
  return p ? { t: HD.month, p: { m: p.month, mn: EN_MON[p.month - 1]! } } : "";
}
export const dayOf = (iso: string | null | undefined): number | null => tokyoParts(iso)?.day ?? null;

const tokyoDayKey = (ms: number) => Math.floor((ms + 9 * 3_600_000) / 86_400_000);
/** 会場の暦日で何日後か（同日 = 0）。 */
export function daysUntil(iso: string | null | undefined, nowMs: number): number | null {
  const ms = iso ? Date.parse(iso) : NaN;
  return Number.isFinite(ms) ? tokyoDayKey(ms) - tokyoDayKey(nowMs) : null;
}
/** 「12/6（土）18:30 · 勝どき」/ 当日「本日 19:00 · 渋谷」（地点没有就只有日时）。 */
export function hWhen(iso: string | null | undefined, venue: string | null | undefined, nowMs: number): NsMsg {
  const head: NsMsg = daysUntil(iso, nowMs) === 0 ? { t: HD.today, p: { time: hm(iso) } } : hDayTime(iso);
  return venue ? { j: [head, venue] } : head;
}
/** グループ公開（開始 − 1h，11-29 活动流程决定）：「12/6 17:30」。 */
export function hPublishAt(iso: string | null | undefined): string {
  const ms = iso ? Date.parse(iso) : NaN;
  if (!Number.isFinite(ms)) return "";
  const at = new Date(ms - 3_600_000).toISOString();
  return `${md(at)} ${hm(at)}`;
}
