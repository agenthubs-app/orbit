/**
 * 新风格人脈名单的三项推导（2026-11-30 定义，Web 与 App 必须一致；App 由 sync:contract 拷到 src/api/compute）。
 * Owner: 新风格 Web 会话。Used by: Web `app/(app)/app/orbit-ns/network/network-live.ts`，App 人脈页。
 *
 * ① 每月新增（12 根柱）：联系人 addedAt 按东京时区落在各月计数，最近 12 个月含本月（最后一个 = 本月）；
 *    坐标轴两端写首末月份（`monthAxis`）。来源可以是 addedAt 列表（App 本机名录）或 summary.addedByMonth（Web）。
 * ③ 行上的要点（每人一个，按优先级取第一个命中，`networkPoint`）：
 *    約束（有未完成的跟进 / 约定）> プラン（「おすすめの基準」= プラン 且有计划，且此人关联计划）
 *    或 求めている / 提供できる（其余情况，按供需匹配）> 紹介（valueTypes 含 referral_path）
 *    > 提携（含 commercial_opportunity / strategic_fit）> 情報不足（density 1）；`basis` = 对应依据文字。
 * ④ 最終接点（`lastTouch`）：日期 = lastInteractionAt（没有时用 addedAt），今天「今日」，30 天内「n日前」，
 *    更早 M/D，跨年 YYYY/M/D；方式 = 最近一次交流的方式（面談 / メール / 電話 / 活动…），没有交流时写来源（名刺交換 / 招待コード…）。
 * 返回的都是结构化的值（kind + 数字），文字由两端各自的三语文案表出。
 * 关系强度（②）不在这里：沿用 features/relationship-strength/rules.ts（rs-2026-10-v1）与 tierGroupOf 的显示映射。
 */
import type { ContactCardDTO, ContactCardInteractionChannel, ContactCardSourceChip } from "../contract/contact-card-page";
import { parseTimestamp } from "./compute-text";

const DAY_MS = 86_400_000;
const TOKYO_OFFSET_MS = 9 * 3_600_000;

/** 东京日历日（JST 无夏令时）。纯整数换算（Howard Hinnant civil_from_days），不依赖运行时的 Date / Intl。 */
export interface TokyoDay { year: number; month: number; day: number; dayNumber: number }
export function tokyoDay(epochMs: number): TokyoDay {
  const dayNumber = Math.floor((epochMs + TOKYO_OFFSET_MS) / DAY_MS);
  const z = dayNumber + 719_468;
  const era = Math.floor(z / 146_097);
  const doe = z - era * 146_097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36_524) - Math.floor(doe / 146_096)) / 365);
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const day = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const month = mp < 10 ? mp + 3 : mp - 9;
  const year = yoe + era * 400 + (month <= 2 ? 1 : 0);
  return { year, month, day, dayNumber };
}

const monthKey = (year: number, month: number) => `${year}-${String(month).padStart(2, "0")}`;

// ① ---------------------------------------------------------------------------------------------

export interface MonthBar { /** `YYYY-MM`（东京） */ month: string; year: number; monthOfYear: number; count: number }

/** 最近 12 个东京月（含本月），旧 → 新。 */
export function lastTwelveTokyoMonths(nowMs: number): { key: string; year: number; month: number }[] {
  const now = tokyoDay(nowMs);
  return Array.from({ length: 12 }, (_, k) => {
    const index = now.year * 12 + (now.month - 1) - 11 + k;
    const year = Math.floor(index / 12), month = (index % 12) + 1;
    return { key: monthKey(year, month), year, month };
  });
}

/** 按每月计数（summary.addedByMonth，键 `YYYY-MM`）排出 12 根柱；没有的月份 = 0。 */
export function monthlyAddedFromCounts(byMonth: Readonly<Record<string, number>> | undefined, nowMs: number): MonthBar[] {
  return lastTwelveTokyoMonths(nowMs).map((m) => ({ month: m.key, year: m.year, monthOfYear: m.month, count: Math.max(0, Math.floor(byMonth?.[m.key] ?? 0)) }));
}

/** 按联系人 addedAt 列表计数（App 本机名录用）；解析不了的时间跳过。 */
export function monthlyAddedFromDates(addedAts: readonly (string | null | undefined)[], nowMs: number): MonthBar[] {
  const counts: Record<string, number> = {};
  for (const iso of addedAts) {
    if (!iso) continue;
    const ms = parseTimestamp(iso);
    if (!Number.isFinite(ms)) continue;
    const d = tokyoDay(ms);
    const key = monthKey(d.year, d.month);
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return monthlyAddedFromCounts(counts, nowMs);
}

/** 坐标轴两端（首末月份）；跨年时两端都带年份由界面决定。 */
export function monthAxis(bars: readonly MonthBar[]): { first: { year: number; month: number }; last: { year: number; month: number } } | null {
  const first = bars[0], last = bars[bars.length - 1];
  return first && last ? { first: { year: first.year, month: first.monthOfYear }, last: { year: last.year, month: last.monthOfYear } } : null;
}

// ③ ---------------------------------------------------------------------------------------------

export type NetworkPointKind = "promise" | "plan" | "seeking" | "offering" | "referral" | "partnership" | "thin";
/** 设定「おすすめの基準」：plan = プランに合わせる；needs = 求めていることと業界。 */
export type NetworkRecommendationBasis = "plan" | "needs";

export interface NetworkPointInput {
  /** 未完成的跟进 / 约定（标题 = 依据文字）；没有 = null。 */
  openFollowUp: { title: string } | null;
  basis: NetworkRecommendationBasis;
  hasPlan: boolean;
  /** 此人关联到计划（Step / 人物类型的标签）；没有 = null。 */
  planLink: { label: string } | null;
  /** 供需匹配：seeking = 对方能给你要的（求めている）；offering = 对方在找你能给的（提供できる）。 */
  demand: { kind: "seeking" | "offering"; text: string } | null;
  valueTypes: readonly string[];
  insightPreview: string;
  nextActionPreview: string;
  density: 1 | 2 | 3;
  /** 情報不足时缺的字段（如 role / seeking）。 */
  missingFields: readonly string[];
}

export interface NetworkPoint { kind: NetworkPointKind; basis: string; missingFields?: readonly string[] }

export function networkPoint(input: NetworkPointInput): NetworkPoint | null {
  const insight = input.insightPreview.trim(), next = input.nextActionPreview.trim();
  if (input.openFollowUp) return { kind: "promise", basis: input.openFollowUp.title.trim() || next };
  if (input.basis === "plan" && input.hasPlan) {
    if (input.planLink) return { kind: "plan", basis: input.planLink.label };
  } else if (input.demand) {
    return { kind: input.demand.kind, basis: input.demand.text };
  }
  if (input.valueTypes.includes("referral_path")) return { kind: "referral", basis: insight || next };
  if (input.valueTypes.includes("commercial_opportunity") || input.valueTypes.includes("strategic_fit")) return { kind: "partnership", basis: insight || next };
  if (input.density === 1) return { kind: "thin", basis: "", missingFields: input.missingFields };
  return null;
}

// ④ ---------------------------------------------------------------------------------------------

export type LastTouchDate =
  | { kind: "today" }
  | { kind: "daysAgo"; n: number }
  | { kind: "monthDay"; month: number; day: number }
  | { kind: "yearMonthDay"; year: number; month: number; day: number };

export type LastTouchMethod =
  | { kind: "channel"; channel: ContactCardInteractionChannel }
  | { kind: "source"; chip: ContactCardSourceChip };

export interface LastTouch { date: LastTouchDate | null; method: LastTouchMethod; /** true = 有交流记录；false = 只有加入时间 */ interacted: boolean }

/** 一个时间点相对「现在」的显示：今天 今日 / 1–29 天 n日前 / 同年 M/D / 跨年 YYYY/M/D（东京日历）。 */
export function lastTouchDate(iso: string | null | undefined, nowMs: number): LastTouchDate | null {
  if (!iso) return null;
  const ms = parseTimestamp(iso);
  if (!Number.isFinite(ms)) return null;
  const then = tokyoDay(ms), now = tokyoDay(nowMs);
  const days = now.dayNumber - then.dayNumber;
  if (days <= 0) return { kind: "today" };
  if (days < 30) return { kind: "daysAgo", n: days };
  return then.year === now.year ? { kind: "monthDay", month: then.month, day: then.day } : { kind: "yearMonthDay", year: then.year, month: then.month, day: then.day };
}

export function lastTouch(card: Pick<ContactCardDTO, "lastInteractionAt" | "lastInteractionChannel" | "addedAt" | "sourceChip">, nowMs: number): LastTouch {
  const interacted = lastTouchDate(card.lastInteractionAt, nowMs);
  if (interacted) return { date: interacted, method: { kind: "channel", channel: card.lastInteractionChannel ?? "note" }, interacted: true };
  return { date: lastTouchDate(card.addedAt, nowMs), method: { kind: "source", chip: card.sourceChip ?? "manual" }, interacted: false };
}
