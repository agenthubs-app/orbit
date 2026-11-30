/**
 * 設定 › プラン（b12 W-PLAN-* / A-PLAN-*，2026-11-27 分档）的文案。数字一律来自 features/ai-quota/tiers.ts
 * （经 GET /api/account/usage 的 `tiers`），这里只有单位和句式。
 */
import type { OrbitLanguage } from "../../../../../shared/contract/language";
import type { TierFeature, TierLimit } from "../../../../../features/ai-quota/tiers";
import type { OrbitCopyTable } from "../copy/types";

export const planCopy = {
  current: { ja: "現在のプラン · {tier}", zh: "当前套餐 · {tier}", en: "Current plan · {tier}", kind: "label" },
  usageTitle: { ja: "今月の利用", zh: "本月用量", en: "This month", kind: "title" },
  resetsOn: { ja: "{date}にリセット", zh: "{date}重置", en: "Resets on {date}", kind: "label" },
  resetsMonthly: { ja: "毎月1日にリセット", zh: "每月 1 日重置", en: "Resets on the 1st", kind: "label" },
  compareTitle: { ja: "Free と Pro", zh: "Free 与 Pro", en: "Free and Pro", kind: "title" },
  item: { ja: "項目", zh: "项目", en: "Item", kind: "label" },
  preparing: { ja: "準備中", zh: "准备中", en: "Coming soon", kind: "chip" },
  contact: { ja: "お問い合わせ", zh: "联系我们", en: "Contact us", kind: "button" },
  note: {
    ja: "イベントの AI（申込の質問 · 自己紹介 · 会後まとめ · 席決め）は回数に数えません。連絡先 · 手入力 · 検索 · イベントへの参加は制限なし。",
    zh: "活动里的 AI（报名提问 · 自我介绍 · 会后总结 · 编组）不计次数。联系人 · 手动记录 · 搜索 · 参加活动不限。",
    en: "Event AI (registration questions · introductions · post-event summaries · seating) does not count. Contacts, manual notes, search and joining events are unlimited.",
    kind: "sentence",
  },
} satisfies OrbitCopyTable;

/** 对照表的 11 项，按设计稿的顺序；label 三语。 */
export const PLAN_COMPARE_ROWS: readonly { feature: TierFeature; label: Record<OrbitLanguage, string> }[] = [
  { feature: "agent_chat", label: { en: "iOrbit conversations", ja: "iOrbit との会話", zh: "iOrbit 对话" } },
  { feature: "card_scan", label: { en: "Business card scans", ja: "名刺のスキャン", zh: "扫名片" } },
  { feature: "plan_new_goal", label: { en: "New plans", ja: "新しい計画", zh: "新建计划" } },
  { feature: "plan_revise", label: { en: "Plan edits", ja: "計画の修正", zh: "计划修改" } },
  { feature: "plan_review", label: { en: "Plan reviews", ja: "計画の見直し", zh: "计划复盘" } },
  { feature: "event_assessment", label: { en: "Event assessments", ja: "イベントの見極め", zh: "活动评估" } },
  { feature: "manual_reanalysis", label: { en: "Network re-analysis", ja: "人脈の見直し", zh: "人脉重新分析" } },
  { feature: "instant_insight", label: { en: "Contact insights (right after adding)", ja: "連絡先の見立て（追加直後）", zh: "联系人洞察（添加后当场）" } },
  { feature: "background_insight", label: { en: "Contact insights (background)", ja: "連絡先の見立て（自動更新）", zh: "联系人洞察（后台更新）" } },
  { feature: "memo_extraction", label: { en: "Reading notes", ja: "メモの読み取り", zh: "笔记提取" } },
  { feature: "draft_assist", label: { en: "Drafts (intro · looking for · email)", ja: "下書き（自己紹介 · 探していること · メール）", zh: "草稿（简介 · 我在寻找 · 邮件）" } },
];

/** 界面上计数的三项。 */
export const PLAN_USAGE_ROWS: readonly TierFeature[] = ["agent_chat", "card_scan", "plan_new_goal"];

const UNITS: Record<OrbitLanguage, Partial<Record<TierFeature, string>> & { default: string }> = {
  en: { default: "" },
  ja: { card_scan: "枚", default: "回", plan_new_goal: "件" },
  zh: { card_scan: "张", default: "次", plan_new_goal: "份" },
};

export function planUnit(feature: TierFeature, language: OrbitLanguage): string {
  return UNITS[language][feature] ?? UNITS[language].default;
}

const number = (value: number, language: OrbitLanguage) => new Intl.NumberFormat(language === "ja" ? "ja-JP" : language === "zh" ? "zh-CN" : "en-US").format(value);

/**
 * 一格上限：「月100回」「1日5回」，两段时用 ` · ` 连（对话先月后日，其余先日后月，照设计稿）；草稿类前面加「合計」。
 * 返回各段，调用方决定一行（桌面）还是分行（窄屏）。
 */
const PER_MONTH = { ja: "月{n}{u}", zh: "每月 {n} {u}", en: "{n} a month" };
const PER_DAY = { ja: "1日{n}{u}", zh: "每天 {n} {u}", en: "{n} a day" };
const TOTAL = { ja: "合計 ", zh: "合计 ", en: "Total " };
const fill = (template: string, n: string, u: string) => template.replace("{n}", n).replace("{u}", u);

export function planLimitParts(feature: TierFeature, limit: TierLimit, language: OrbitLanguage): string[] {
  const u = planUnit(feature, language);
  const month = limit.month === undefined ? null : fill(PER_MONTH[language], number(limit.month, language), u);
  const day = limit.day === undefined ? null : fill(PER_DAY[language], number(limit.day, language), u);
  const parts = (feature === "agent_chat" ? [month, day] : [day, month]).filter((part): part is string => Boolean(part));
  if (feature === "draft_assist" && parts.length) parts[0] = `${TOTAL[language]}${parts[0]}`;
  return parts;
}

export function planNumber(value: number, language: OrbitLanguage): string {
  return number(value, language);
}
