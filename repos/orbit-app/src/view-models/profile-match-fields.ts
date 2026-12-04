/**
 * 匹配资料五项（2026-11-28，docs/designs/redesign-2026-10/match-fields-proposal.html）：身份 / 公司做什么 / 卖给谁 /
 * 客户在哪些行业（投资人 = 投哪些行业）/ 投资阶段。引导第①步、登录后的确认面板、编辑资料三处共用这一份草稿与规则。
 *
 * 选项文字在 src/i18n/{zh,ja,en}/matchFields.ts（matchFields.id.* / sell.* / stage.*）；「还要确认哪些项」照抄 orbits/features/profile/match-fields.ts（那个文件引用服务端模块，不进 App 同步）；
 * 改了那边，这里一起改。值只有三种状态：推断（带依据）/ 已确认 / 空。保存 = 本人确认。
 */
import type {
  ProfileIdentityCode,
  ProfileInvestStageCode,
  ProfileMatchFieldCode,
  ProfileMatchFieldsContract,
  ProfileSellsToCode,
} from "../api/contract/profile";
import { BUSINESS_CATEGORIES, businessCategory, categoryIndustry, searchBusinessCategories, type BusinessCategory } from "../api/domain/business-categories";
import { INDUSTRY_CATALOG, SECONDARY_INDUSTRY_CATALOG, industryLabel, isIndustryIdCode } from "../api/domain/industries";
import type { OrbitLanguage } from "../api/contract/language";

export const IDENTITY_CODES: readonly ProfileIdentityCode[] = ["founder", "investor", "finance_advisor", "corporate", "channel", "professional", "student", "other"];
export const SELLS_TO_CODES: readonly ProfileSellsToCode[] = ["business", "consumer", "both"];
export const INVEST_STAGE_CODES: readonly ProfileInvestStageCode[] = ["seed", "angel", "series_a", "series_b_plus", "growth"];
export const MAX_BUSINESS = 2;
export const MAX_CUSTOMERS = 3;


export interface MatchDraft {
  identity: ProfileIdentityCode | "";
  businessCategoryIds: string[];
  sellsTo: ProfileSellsToCode | "";
  /** 客户行业；投资人时是「投哪些行业」（同一个字段，服务端约定）。 */
  customerIndustryIds: string[];
  investStages: ProfileInvestStageCode[];
  /** 还是「推断」的项和它的依据（本人原话）；改过的项从这里拿掉。 */
  inferred: Partial<Record<ProfileMatchFieldCode, string>>;
}

export const EMPTY_MATCH: MatchDraft = { identity: "", businessCategoryIds: [], sellsTo: "", customerIndustryIds: [], investStages: [], inferred: {} };

const isIdentity = (value: unknown): value is ProfileIdentityCode => IDENTITY_CODES.includes(value as ProfileIdentityCode);
const isSellsTo = (value: unknown): value is ProfileSellsToCode => SELLS_TO_CODES.includes(value as ProfileSellsToCode);
const isStage = (value: unknown): value is ProfileInvestStageCode => INVEST_STAGE_CODES.includes(value as ProfileInvestStageCode);
const INDUSTRY_IDS = new Set<string>([...INDUSTRY_CATALOG.map(item => item.id as string), ...SECONDARY_INDUSTRY_CATALOG.map(item => item.id as string)]);
const strings = (value: unknown): string[] => (Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : []);
const uniq = (values: readonly string[]) => values.filter((value, index) => values.indexOf(value) === index);

/** 资料里存的匹配字段（宽松读：不认识的值丢掉）→ 草稿。 */
export function matchDraftFromProfile(fields: unknown): MatchDraft {
  if (!fields || typeof fields !== "object") return EMPTY_MATCH;
  const raw = fields as Record<string, unknown>;
  const sources = (raw.sources && typeof raw.sources === "object" ? raw.sources : {}) as Record<string, unknown>;
  const evidence = (raw.evidence && typeof raw.evidence === "object" ? raw.evidence : {}) as Record<string, unknown>;
  const draft: MatchDraft = {
    identity: isIdentity(raw.identity) ? raw.identity : "",
    businessCategoryIds: uniq(strings(raw.businessCategoryIds).filter(id => businessCategory(id))).slice(0, MAX_BUSINESS),
    sellsTo: isSellsTo(raw.sellsTo) ? raw.sellsTo : "",
    customerIndustryIds: uniq(strings(raw.customerIndustryIds).filter(id => INDUSTRY_IDS.has(id))).slice(0, MAX_CUSTOMERS),
    investStages: uniq(strings(raw.investStages)).filter(isStage),
    inferred: {},
  };
  for (const field of ["identity", "businessCategoryIds", "sellsTo", "customerIndustryIds", "investStages"] as const) {
    if (sources[field] === "inferred" && hasValue(draft, field)) draft.inferred[field] = typeof evidence[field] === "string" ? evidence[field] as string : "";
  }
  return draft;
}

/** 设备草稿里读回来的（同 matchDraftFromProfile，另带 inferred）。 */
export function parseMatchDraft(value: unknown): MatchDraft | undefined {
  if (!value || typeof value !== "object") return undefined;
  const raw = value as Record<string, unknown>;
  const base = matchDraftFromProfile(raw);
  const inferred = (raw.inferred && typeof raw.inferred === "object" ? raw.inferred : {}) as Record<string, unknown>;
  for (const [field, text] of Object.entries(inferred)) {
    if (typeof text === "string" && hasValue(base, field as ProfileMatchFieldCode)) base.inferred[field as ProfileMatchFieldCode] = text;
  }
  return base;
}

function hasValue(draft: MatchDraft, field: ProfileMatchFieldCode): boolean {
  const value = draft[field];
  return Array.isArray(value) ? value.length > 0 : Boolean(value);
}

/** 现在要出现哪几项（顺序 = 画面顺序）。投资人换成「投哪些行业」+「投资阶段」；学生或求职只留身份。 */
export function visibleMatchFields(draft: Pick<MatchDraft, "identity" | "sellsTo">): ProfileMatchFieldCode[] {
  if (draft.identity === "student") return ["identity"];
  if (draft.identity === "investor") return ["identity", "customerIndustryIds", "investStages"];
  const out: ProfileMatchFieldCode[] = ["identity", "businessCategoryIds", "sellsTo"];
  if (draft.sellsTo === "business" || draft.sellsTo === "both") out.push("customerIndustryIds");
  return out;
}

/** 必填但还空着的项（客户行业是选填；投资人的「投哪些行业」必填）。 */
export function matchMissing(draft: MatchDraft): ProfileMatchFieldCode[] {
  return visibleMatchFields(draft).filter(field => {
    if (field === "customerIndustryIds" && draft.identity !== "investor") return false;
    return !hasValue(draft, field);
  });
}

/** 改一项：值换掉，这一项的「推断」和依据去掉。身份变了，看不到的项保留在草稿里，保存时清掉。 */
export function setMatchField<K extends Exclude<keyof MatchDraft, "inferred">>(draft: MatchDraft, field: K, value: MatchDraft[K]): MatchDraft {
  const inferred = { ...draft.inferred };
  delete inferred[field as ProfileMatchFieldCode];
  return { ...draft, [field]: value, inferred };
}

/** PUT /api/profile 的 matchFields：看得到的项全部送（= 本人确认，空列表也是回答），看不到的项清空。 */
export function matchFieldsUpdate(draft: MatchDraft): Record<ProfileMatchFieldCode, unknown> {
  const visible = new Set(visibleMatchFields(draft));
  return {
    identity: draft.identity || null,
    businessCategoryIds: visible.has("businessCategoryIds") ? draft.businessCategoryIds : null,
    sellsTo: visible.has("sellsTo") ? draft.sellsTo || null : null,
    customerIndustryIds: visible.has("customerIndustryIds") ? draft.customerIndustryIds : null,
    investStages: visible.has("investStages") ? draft.investStages : null,
  };
}

/** 回读的资料里是不是已经是这次保存的样子（全部已确认）。 */
export function matchFieldsHold(update: Record<string, unknown>, stored: ProfileMatchFieldsContract | undefined | null): boolean {
  const record = (stored ?? {}) as Record<string, unknown>;
  return Object.entries(update).every(([field, value]) => {
    const saved = record[field];
    if (value === null) return saved === undefined || saved === null;
    if (JSON.stringify(saved) !== JSON.stringify(value)) return false;
    return stored?.sources?.[field as ProfileMatchFieldCode] === "confirmed";
  });
}

export const categoryLabel = (id: string, language: OrbitLanguage) => businessCategory(id)?.labels[language] ?? id;

/** 一级或二级行业 id 的名称。 */
export function anyIndustryLabel(id: string, language: OrbitLanguage): string {
  if (isIndustryIdCode(id)) return industryLabel(id, language);
  return SECONDARY_INDUSTRY_CATALOG.find(item => item.id === id)?.labels[language] ?? id;
}

/** 主营细类带出的行业（只读一行）。 */
export function derivedIndustryLabel(draft: Pick<MatchDraft, "businessCategoryIds">, language: OrbitLanguage): string | null {
  const main = draft.businessCategoryIds[0] ? businessCategory(draft.businessCategoryIds[0]) : undefined;
  return main ? industryLabel(categoryIndustry(main) as never, language) : null;
}

/** 按「公司做什么」的常见客户给的虚线候选：只取行业 id，不预选，已选的不重复。 */
export function customerCandidates(draft: Pick<MatchDraft, "businessCategoryIds" | "customerIndustryIds">, limit = 3): string[] {
  const out: string[] = [];
  for (const id of draft.businessCategoryIds) {
    for (const customer of businessCategory(id)?.customers ?? []) {
      if (INDUSTRY_IDS.has(customer) && !draft.customerIndustryIds.includes(customer) && !out.includes(customer)) out.push(customer);
    }
  }
  return out.slice(0, limit);
}

/** 面板里「从你的名片」的建议：公司名、职位里能对上的细类（只是建议，点了才加入）。 */
export function suggestedCategories(text: string, exclude: readonly string[], limit = 2): BusinessCategory[] {
  const folded = text.normalize("NFKC").toLocaleLowerCase("en-US");
  if (!folded.trim()) return [];
  return BUSINESS_CATEGORIES.filter(category => !exclude.includes(category.id) && category.keywords.some(keyword => keyword.length >= 2 && folded.includes(keyword))).slice(0, limit);
}

/** 按行业浏览：一级行业 → 它下面的细类。 */
export function categoriesByIndustry(): { industry: string; categories: BusinessCategory[] }[] {
  return INDUSTRY_CATALOG.map(item => ({ industry: item.id as string, categories: BUSINESS_CATEGORIES.filter(category => categoryIndustry(category) === item.id) }))
    .filter(group => group.categories.length > 0);
}

/** 搜索结果第二行：所属行业 · 命中的那个名称或关键词（命中字高亮用 match）。 */
export function searchCategories(query: string, language: OrbitLanguage): { category: BusinessCategory; industry: string; hit: string | null }[] {
  const q = query.trim().normalize("NFKC").toLocaleLowerCase("en-US");
  return searchBusinessCategories(query).map(category => {
    const own = category.labels[language];
    const other = [category.labels.zh, category.labels.ja, category.labels.en].find(label => label !== own && label.normalize("NFKC").toLocaleLowerCase("en-US").includes(q));
    const keyword = own.normalize("NFKC").toLocaleLowerCase("en-US").includes(q) ? null : other ?? category.keywords.find(word => word.includes(q) || q.includes(word)) ?? null;
    return { category, industry: industryLabel(categoryIndustry(category) as never, language), hit: keyword };
  });
}
