// 人脈（NS）的数据整理：只把共用规则的结果变成新页面要画的东西。规则本身只写一份——
//   repos/orbits/shared/compute/network-list-derivations.ts（sync:contract 拷到 src/api/compute/），Web 与 App 同一份：
//   ① 每月新增（summary.addedByMonth，旧服务端没有时用 addedAt 现算）② 要点标签 ③ 最終接点（日期 + 方式）。
//   关系强度 4 档 = 服务端档位（汇总 tierGroupCounts / 卡片 relationshipTierGroup，30fdd3065）；没有时不画，App 不在本机重算。
// 这里只负责把 kind + 数字配上三语文案（i18n network.ns.*）。
import {
  lastTouch, monthAxis, monthlyAddedFromCounts, monthlyAddedFromDates, networkPoint,
  type LastTouch, type NetworkPointKind, type NetworkRecommendationBasis,
} from "../../../api/compute/network-list-derivations";
import type { ContactCardDTO } from "../../../api/contract/contact-card-page";
import { nsContactAvatarChoice } from "../../avatar-model";
import type { NsTagTone } from "../../components";
import type { NsNetworkRow } from "./NsNetworkView";

type T = (key: string, values?: Record<string, string | number>) => string;

/** ① 主卡的 12 根柱（旧 → 新）与坐标轴两端的月份。 */
export function nsMonthly(summaryByMonth: Readonly<Record<string, number>> | undefined, cards: readonly Pick<ContactCardDTO, "addedAt">[], nowMs: number): { monthly: number[]; firstMonth: number; lastMonth: number } {
  const bars = summaryByMonth ? monthlyAddedFromCounts(summaryByMonth, nowMs) : monthlyAddedFromDates(cards.map((card) => card.addedAt), nowMs);
  const axis = monthAxis(bars);
  return { monthly: bars.map((bar) => bar.count), firstMonth: axis?.first.month ?? 1, lastMonth: axis?.last.month ?? 12 };
}

export type NsStrength = "core" | "active" | "fresh" | "dormant";
type TierGroup = "core" | "active" | "new" | "dormant";
const TIER_TO_STRENGTH: Record<TierGroup, NsStrength> = { core: "core", active: "active", new: "fresh", dormant: "dormant" };

/** ② 服务端算好的档位（卡片 relationshipTierGroup，30fdd3065）；没算出强度的人不带，返回 null。 */
export function nsStrength(card: Pick<ContactCardDTO, "relationshipTierGroup">): NsStrength | null {
  const tier = card.relationshipTierGroup;
  return tier && tier in TIER_TO_STRENGTH ? TIER_TO_STRENGTH[tier as TierGroup] : null;
}

/** 主卡 4 档人数：优先用汇总里库里按全体人脈算好的 tierGroupCounts；旧服务端没有时按卡片上的档位数；都没有返回 null（不画）。 */
export function nsStrengthCounts(summaryCounts: { core: number; active: number; new: number; dormant: number } | undefined, cards: readonly Pick<ContactCardDTO, "relationshipTierGroup">[]): Record<NsStrength, number> | null {
  if (summaryCounts) return { core: summaryCounts.core, active: summaryCounts.active, fresh: summaryCounts.new, dormant: summaryCounts.dormant };
  const counts: Record<NsStrength, number> = { core: 0, active: 0, fresh: 0, dormant: 0 };
  let any = false;
  for (const card of cards) { const tier = nsStrength(card); if (tier) { counts[tier] += 1; any = true; } }
  return any ? counts : null;
}

const POINT_COPY: Record<NetworkPointKind, string> = {
  promise: "network.ns.tagPromise", plan: "network.ns.tagPlan", seeking: "network.ns.tagSeeking", offering: "network.ns.tagOffering",
  referral: "network.ns.tagIntro", partnership: "network.ns.tagPartner", thin: "network.ns.tagMissing",
};
const POINT_TONE: Record<NetworkPointKind, NsTagTone> = { promise: "todo", plan: "goal", seeking: "goal", offering: "goal", referral: "plain", partnership: "plain", thin: "plain" };
const MISSING_COPY: Record<string, string> = { role: "network.ns.fieldRole", organization: "network.ns.fieldOrganization", seeking: "network.ns.fieldSeeking" };

export interface NsRowInput {
  /** 有未完成的跟进 / 约定（同旧页的要フォロー）。 */
  followUp: boolean;
  /** 计划关联的标签（Step / 人物类型）；关联了但没有标签 = ""。 */
  goalLabel: string | null;
  goalRelated: boolean;
  hasPlan: boolean;
  /** 設定「おすすめの基準」；App 还没有这个设置项时为 plan。 */
  basis?: NetworkRecommendationBasis;
  /** 供需匹配；App 暂时拿不到，为 null。 */
  demand?: { kind: "seeking" | "offering"; text: string } | null;
}

/** ④ 最終接点 → 右侧两行文字。 */
export function nsLastTouchText(touch: LastTouch, t: T): { when?: string; how: string } {
  const d = touch.date;
  const when = !d ? undefined : d.kind === "today" ? t("network.ns.whenToday") : d.kind === "daysAgo" ? t("network.ns.whenDays", { n: d.n })
    : d.kind === "monthDay" ? t("network.ns.whenDate", { m: d.month, d: d.day }) : t("network.ns.whenDateYear", { y: d.year, m: d.month, d: d.day });
  const how = touch.method.kind === "channel" ? t(`network.ns.channel.${touch.method.channel}`) : t(`network.ns.source.${touch.method.chip}`);
  return { ...(when ? { when } : {}), how };
}

/** 名单一行：头像首字 · 名字 + 会社 · 役職 / 要点标签 + 一句 / 最終接点。 */
export function nsNetworkRow(card: ContactCardDTO, input: NsRowInput & { nowMs: number; t: T }): NsNetworkRow {
  const org = [card.organization.trim(), card.role.trim()].filter(Boolean).join(" · ");
  const missingFields = [!card.role.trim() ? "role" : null, !card.organization.trim() ? "organization" : null].filter((field): field is string => field !== null);
  const point = networkPoint({
    openFollowUp: input.followUp ? { title: card.nextActionPreview } : null,
    basis: input.basis ?? "plan",
    hasPlan: input.hasPlan,
    planLink: input.goalLabel !== null || input.goalRelated ? { label: input.goalLabel ?? "" } : null,
    demand: input.demand ?? null,
    valueTypes: card.valueTypes ?? [],
    insightPreview: "",
    nextActionPreview: card.nextActionPreview,
    density: card.density === 2 || card.density === 3 ? card.density : 1,
    missingFields,
  });
  const memo = !point ? "" : point.kind === "thin"
    ? (point.missingFields?.length ? input.t("network.ns.missingLine", { fields: point.missingFields.map((field) => input.t(MISSING_COPY[field] ?? "network.ns.fieldRole")).join(input.t("network.ns.fieldJoin")) }) : "")
    : point.basis;
  const touch = nsLastTouchText(lastTouch(card, input.nowMs), input.t);
  const avatarChoice = nsContactAvatarChoice(card);
  return {
    id: card.id,
    initial: Array.from(card.displayName.trim())[0] ?? "?",
    avatarSeed: card.id,
    ...(avatarChoice ? { avatarChoice } : {}),
    name: card.displayName,
    ...(org ? { org } : {}),
    ...(point ? { tag: { label: input.t(POINT_COPY[point.kind]), tone: POINT_TONE[point.kind] } } : {}),
    ...(memo ? { memo } : {}),
    ...touch,
  };
}
