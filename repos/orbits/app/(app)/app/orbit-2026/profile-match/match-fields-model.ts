/**
 * 匹配资料五项（docs/designs/redesign-2026-10/match-fields-proposal.html，11-28 定稿）的纯模型：
 * 草稿、按身份决定出现哪几项、缺项、客户行业的虚线候选、细类搜索（带命中关键词）、保存体。无 React、无 fetch。
 * 引导第①步、登录后确认弹窗、设置 › 个人资料 三处共用。
 */
import type {
  ProfileIdentityCode,
  ProfileInvestStageCode,
  ProfileMatchFieldCode,
  ProfileMatchFieldsContract,
  ProfileSellsToCode,
} from "../../../../../shared/contract/profile";
import type { ProfileMatchFieldsUpdate } from "../../../../../features/profile/contract";
import {
  BUSINESS_CATEGORIES,
  businessCategory,
  categoryIndustry,
  searchBusinessCategories,
  type BusinessCategory,
} from "../../../../../shared/domain/business-categories";
import { INDUSTRY_CATALOG, SECONDARY_INDUSTRY_CATALOG, industryLabel, secondaryIndustryLabel } from "../../../../../shared/domain/industries";
import type { IndustryIdCode, SecondaryIndustryIdCode } from "../../../../../shared/contract/industries";
import {
  MAX_BUSINESS_CATEGORIES,
  MAX_CUSTOMER_INDUSTRIES,
  PROFILE_IDENTITY_CODES,
  PROFILE_IDENTITY_LABELS,
  PROFILE_INVEST_STAGE_CODES,
  PROFILE_INVEST_STAGE_LABELS,
  PROFILE_SELLS_TO_CODES,
  PROFILE_SELLS_TO_LABELS,
} from "../../../../../features/profile/match-fields";

export type MatchLang = "zh" | "ja" | "en";
export { MAX_BUSINESS_CATEGORIES, MAX_CUSTOMER_INDUSTRIES, PROFILE_IDENTITY_CODES, PROFILE_INVEST_STAGE_CODES, PROFILE_SELLS_TO_CODES };

/** 编辑中的五项（空串 / 空数组 = 未填）。 */
export interface MatchDraft {
  identity: ProfileIdentityCode | "";
  businessCategoryIds: string[];
  sellsTo: ProfileSellsToCode | "";
  /** 投资人：投哪些行业；其余：客户在哪些行业。 */
  customerIndustryIds: string[];
  investStages: ProfileInvestStageCode[];
}

/** 还是「推断」的项：值 = 依据（本人原话）；没有依据时为空串。用户一改就去掉。 */
export type MatchInferred = Partial<Record<ProfileMatchFieldCode, string>>;

export const EMPTY_MATCH_DRAFT: MatchDraft = { businessCategoryIds: [], customerIndustryIds: [], identity: "", investStages: [], sellsTo: "" };

export function matchDraftOf(fields: ProfileMatchFieldsContract | null | undefined): MatchDraft {
  return {
    businessCategoryIds: [...(fields?.businessCategoryIds ?? [])],
    customerIndustryIds: [...(fields?.customerIndustryIds ?? [])],
    identity: fields?.identity ?? "",
    investStages: [...(fields?.investStages ?? [])],
    sellsTo: fields?.sellsTo ?? "",
  };
}

/** 存着的值里还没确认、且确实有值的项 → 「推断」+ 依据。 */
export function inferredOf(fields: ProfileMatchFieldsContract | null | undefined): MatchInferred {
  const out: MatchInferred = {};
  const draft = matchDraftOf(fields);
  for (const field of ["identity", "businessCategoryIds", "sellsTo", "customerIndustryIds", "investStages"] as const) {
    if (fields?.sources?.[field] !== "inferred") continue;
    const value = draft[field];
    if (Array.isArray(value) ? value.length : value) out[field] = fields.evidence?.[field] ?? "";
  }
  return out;
}

/** 编辑一项：合并草稿，并把被改的项从「推断」里去掉。 */
export function editMatch(draft: MatchDraft, inferred: MatchInferred, patch: Partial<MatchDraft>): { draft: MatchDraft; inferred: MatchInferred } {
  const kept = { ...inferred };
  for (const key of Object.keys(patch)) delete kept[key as ProfileMatchFieldCode];
  return { draft: { ...draft, ...patch }, inferred: kept };
}

export type MatchFieldKey = "identity" | "business" | "sellsTo" | "customers" | "investIndustries" | "investStages";

/** 按身份出现哪几项（字段表「什么时候出现」）。身份还没选时按一般人给（身份、公司做什么、卖给谁）。 */
export function visibleMatchFields(draft: Pick<MatchDraft, "identity" | "sellsTo">): MatchFieldKey[] {
  if (draft.identity === "student") return ["identity"];
  if (draft.identity === "investor") return ["identity", "investIndustries", "investStages"];
  return ["identity", "business", "sellsTo", ...(draft.sellsTo === "business" || draft.sellsTo === "both" ? ["customers" as const] : [])];
}

/** 必填里还空着的（客户在哪些行业选填）。顺序 = 画面顺序。 */
export function missingMatchFields(draft: MatchDraft): MatchFieldKey[] {
  const out: MatchFieldKey[] = [];
  for (const key of visibleMatchFields(draft)) {
    if (key === "identity" && !draft.identity) out.push(key);
    if (key === "business" && !draft.businessCategoryIds.length) out.push(key);
    if (key === "sellsTo" && !draft.sellsTo) out.push(key);
    if (key === "investIndustries" && !draft.customerIndustryIds.length) out.push(key);
    if (key === "investStages" && !draft.investStages.length) out.push(key);
  }
  return out;
}

/** 保存体：只发这个身份看得到的项（保存 = 本人确认，这些项全部变「已确认」）。 */
export function matchUpdateOf(draft: MatchDraft): ProfileMatchFieldsUpdate {
  const visible = visibleMatchFields(draft);
  const update: ProfileMatchFieldsUpdate = { identity: draft.identity || null };
  if (visible.includes("business")) update.businessCategoryIds = draft.businessCategoryIds.slice(0, MAX_BUSINESS_CATEGORIES);
  if (visible.includes("sellsTo")) {
    update.sellsTo = draft.sellsTo || null;
    // 卖给个人：没有客户行业（空列表也是一个回答）。
    update.customerIndustryIds = visible.includes("customers") ? draft.customerIndustryIds.slice(0, MAX_CUSTOMER_INDUSTRIES) : [];
  }
  if (visible.includes("investIndustries")) {
    update.customerIndustryIds = draft.customerIndustryIds.slice(0, MAX_CUSTOMER_INDUSTRIES);
    update.investStages = [...draft.investStages];
  }
  return update;
}

// ── 标签 ──
export const identityLabel = (code: ProfileIdentityCode, lang: MatchLang) => PROFILE_IDENTITY_LABELS[code][lang];
export const sellsToLabel = (code: ProfileSellsToCode, lang: MatchLang) => PROFILE_SELLS_TO_LABELS[code][lang];
export const stageLabel = (code: ProfileInvestStageCode, lang: MatchLang) => PROFILE_INVEST_STAGE_LABELS[code][lang];
export const categoryLabel = (id: string, lang: MatchLang) => businessCategory(id)?.labels[lang] ?? "";

const PRIMARY_IDS = new Set<string>(INDUSTRY_CATALOG.map((industry) => industry.id));
const SECONDARY_BY_ID = new Map<string, (typeof SECONDARY_INDUSTRY_CATALOG)[number]>(SECONDARY_INDUSTRY_CATALOG.map((industry) => [industry.id, industry]));

/** 行业 id（一级或二级）→ 名称。 */
export function anyIndustryLabel(id: string, lang: MatchLang): string {
  if (PRIMARY_IDS.has(id)) return industryLabel(id as IndustryIdCode, lang);
  return SECONDARY_BY_ID.has(id) ? secondaryIndustryLabel(id as SecondaryIndustryIdCode, lang) : "";
}

/** 由主营细类带出的行业（只读一行，同时也是右栏预览的行业 chip）。 */
export function derivedIndustryLabel(businessCategoryIds: readonly string[], lang: MatchLang): string {
  const main = businessCategoryIds[0] ? businessCategory(businessCategoryIds[0]) : undefined;
  return main ? industryLabel(categoryIndustry(main) as IndustryIdCode, lang) : "";
}

/** 一行汇总（确认页 / 设置页的只读值）。 */
export function fieldValueText(key: MatchFieldKey, draft: MatchDraft, lang: MatchLang): string {
  const join = (values: string[]) => values.filter(Boolean).join(lang === "en" ? ", " : "、");
  switch (key) {
    case "identity": return draft.identity ? identityLabel(draft.identity, lang) : "";
    case "business": return join(draft.businessCategoryIds.map((id) => categoryLabel(id, lang)));
    case "sellsTo": return draft.sellsTo ? sellsToLabel(draft.sellsTo, lang) : "";
    case "customers":
    case "investIndustries": return join(draft.customerIndustryIds.map((id) => anyIndustryLabel(id, lang)));
    case "investStages": return join(draft.investStages.map((code) => stageLabel(code, lang)));
  }
}

/** 五项字段 → 存储字段名（「推断」与依据按存储字段记）。 */
export const STORED_FIELD: Record<MatchFieldKey, ProfileMatchFieldCode> = {
  business: "businessCategoryIds",
  customers: "customerIndustryIds",
  identity: "identity",
  investIndustries: "customerIndustryIds",
  investStages: "investStages",
  sellsTo: "sellsTo",
};

// ── 客户在哪些行业：按主营细类给的虚线候选（不预选，点了才加入）──
/** 细类的常见客户 → 行业 id（二级优先；细类 id 换成它的二级行业；「个人」「各行各业」不算）。 */
export function customerCandidates(businessCategoryIds: readonly string[], chosen: readonly string[], limit = 3): string[] {
  const out: string[] = [];
  for (const id of businessCategoryIds) {
    const category = businessCategory(id);
    for (const customer of category?.customers ?? []) {
      const industry = customer === "*" || customer === "consumer" ? "" : PRIMARY_IDS.has(customer) || SECONDARY_BY_ID.has(customer) ? customer : businessCategory(customer)?.parent ?? "";
      if (!industry || out.includes(industry) || chosen.includes(industry)) continue;
      // 已经选了一级行业，就不再给它下面的二级。
      if (chosen.some((picked) => industry.startsWith(`${picked}.`))) continue;
      out.push(industry);
    }
  }
  return out.slice(0, limit);
}

// ── 行业搜索（「其他行业」「投哪些行业」用）──
export interface IndustryHit { id: string; label: string; parent: string }
const fold = (text: string) => text.normalize("NFKC").toLocaleLowerCase("en-US");

/** 一级（整个大类）+ 二级行业；空查询给全部，按目录顺序。「本类其他」不单独给。 */
export function searchIndustries(query: string, lang: MatchLang): IndustryHit[] {
  const q = fold(query.trim());
  const rows: IndustryHit[] = [];
  for (const primary of INDUSTRY_CATALOG) {
    if (primary.id === "other") continue;
    rows.push({ id: primary.id, label: primary.labels[lang], parent: "" });
    for (const secondary of SECONDARY_INDUSTRY_CATALOG) {
      if (secondary.parentId !== primary.id || secondary.id.endsWith(".other")) continue;
      rows.push({ id: secondary.id, label: secondary.labels[lang], parent: primary.labels[lang] });
    }
  }
  if (!q) return rows;
  const ids = (id: string) => [...(PRIMARY_IDS.has(id) ? [INDUSTRY_CATALOG.find((p) => p.id === id)!.labels] : [SECONDARY_BY_ID.get(id)!.labels])];
  return rows.filter((row) => ids(row.id).some((labels) => [labels.zh, labels.ja, labels.en].some((label) => fold(label).includes(q))));
}

// ── 公司做什么：搜索（命中名称排前；靠关键词命中的写出命中的关键词）──
export interface CategoryHit {
  category: BusinessCategory;
  /** 名称（当前语言）。 */
  label: string;
  /** 一级行业名。 */
  industry: string;
  /** 不是名称命中时：命中的关键词（原样，用来写「关键词 …」）。 */
  keyword?: string;
}

export function searchCategories(query: string, lang: MatchLang, limit = 8): CategoryHit[] {
  const q = fold(query.trim());
  if (!q) return [];
  return searchBusinessCategories(query, limit).map((category) => {
    const labels = [category.labels[lang], category.labels.zh, category.labels.ja, category.labels.en];
    const labelHit = labels.some((label) => fold(label).includes(q));
    const keyword = labelHit ? undefined : category.keywords.find((word) => word.includes(q)) ?? category.keywords.find((word) => q.includes(word));
    return { category, industry: industryLabel(categoryIndustry(category) as IndustryIdCode, lang), keyword, label: category.labels[lang] };
  });
}

/** 名称不含查询、但其它语言的名称含：第二行写出那个名称（日文搜「キッチン」也能看懂为什么出现）。 */
export function otherLanguageLabel(hit: CategoryHit, query: string, lang: MatchLang): string | undefined {
  const q = fold(query.trim());
  if (!q || hit.keyword !== undefined || fold(hit.label).includes(q)) return undefined;
  return (["zh", "ja", "en"] as const).filter((code) => code !== lang).map((code) => hit.category.labels[code]).find((label) => fold(label).includes(q));
}

/** 把文本按查询切成 [前, 命中, 后]（命中字高亮）；没命中返回 null。 */
export function splitHit(text: string, query: string): [string, string, string] | null {
  const q = fold(query.trim());
  if (!q) return null;
  const at = fold(text).indexOf(q);
  if (at < 0) return null;
  return [text.slice(0, at), text.slice(at, at + q.length), text.slice(at + q.length)];
}

/** 按行业浏览：一级行业 → 该行业的细类。 */
export function categoriesByIndustry(lang: MatchLang): { id: string; label: string; categories: BusinessCategory[] }[] {
  return INDUSTRY_CATALOG.map((industry) => ({
    categories: BUSINESS_CATEGORIES.filter((category) => categoryIndustry(category) === industry.id),
    id: industry.id,
    label: industry.labels[lang],
  })).filter((group) => group.categories.length);
}

export const CATEGORY_COUNT = BUSINESS_CATEGORIES.length;
