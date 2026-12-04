// マッチング情報の確認（overlays-settings-mobile.html 画板 82–85）的视图数据：草稿 + 状态 → 行 / 编辑区 / 一句提示。
// 规则同 Web orbit-ns/global/NsMatchFieldsConfirm：缺项 = matchMissing（顧客の業界 选填）；改过的项「推定」消失（setMatchField）。
import type { OrbitLanguage } from "../../../api/contract/language";
import type { ProfileMatchFieldCode } from "../../../api/contract/profile";
import { BUSINESS_CATEGORIES } from "../../../api/domain/business-categories";
import { INDUSTRY_CATALOG, SECONDARY_INDUSTRY_CATALOG } from "../../../api/domain/industries";
import { matchConfirmNs as en } from "../../../i18n/en/matchConfirmNs";
import { matchConfirmNs as ja } from "../../../i18n/ja/matchConfirmNs";
import { matchConfirmNs as zh } from "../../../i18n/zh/matchConfirmNs";
import {
  IDENTITY_CODES, INVEST_STAGE_CODES, MAX_BUSINESS, MAX_CUSTOMERS, SELLS_TO_CODES,
  anyIndustryLabel, categoryLabel, customerCandidates, derivedIndustryLabel, matchMissing, searchCategories, visibleMatchFields, type MatchDraft,
} from "../../../view-models/profile-match-fields";

const copy = { ja, zh, en };
type CopyKey<T> = T extends `matchConfirmNs.${infer Key}` ? Key : never;
export type McCopyKey = CopyKey<keyof typeof ja>;

export function mcCopy(language: OrbitLanguage, key: McCopyKey, params?: Record<string, string | number>): string {
  const text: string = copy[language][`matchConfirmNs.${key}`];
  return params ? text.replace(/\{(\w+)\}/gu, (all, name: string) => (name in params ? String(params[name]) : all)) : text;
}

/** 立場 / 誰に売るか / 投資ステージ 的选项文字：与 Web match-fields-model 同一份（App 的 matchFields.* 三语）。 */
type Translate = (key: string) => string;

export const MC_FIELD_LABEL = (field: ProfileMatchFieldCode, identity: MatchDraft["identity"]): McCopyKey =>
  field === "identity" ? "identity" : field === "businessCategoryIds" ? "business" : field === "sellsTo" ? "sellsTo" : field === "investStages" ? "investStages"
    : identity === "investor" ? "investIndustries" : "customers";

const MC_FIELD_ERROR = (field: ProfileMatchFieldCode): McCopyKey =>
  field === "identity" ? "errIdentity" : field === "businessCategoryIds" ? "errBusiness" : field === "sellsTo" ? "errSellsTo" : field === "investStages" ? "errInvestStages" : "errInvestIndustries";

export interface McRowVm { field: ProfileMatchFieldCode; label: string; tag: string | null; value: string | null; placeholder: string; basis: string | null; error: string | null; err: boolean; open: boolean }
export interface McChoiceVm { id: string; label: string; on: boolean }
export interface McResultRowVm { id: string; label: string; hit: string | null; sub: string | null; icon: "plus" | "check"; disabled: boolean }
export type McEditorVm =
  | { kind: "choices"; radio: boolean; label: string; items: McChoiceVm[] }
  | { kind: "search"; business: boolean; label: string; picked: { id: string; label: string }[]; full: boolean; query: string; placeholder: string;
    cap: string | null; rows: McResultRowVm[]; browse: { label: string; n: number } | null; cands: { id: string; label: string }[]; derived: string | null };
export interface McVm { title: string; sub: string; rows: McRowVm[]; editor: McEditorVm | null; notice: { text: string; err: boolean } | null; confirm: string }

export function mcValueText(draft: MatchDraft, field: ProfileMatchFieldCode, language: OrbitLanguage, t: Translate): string | null {
  const sep = mcCopy(language, "separator");
  if (field === "identity") return draft.identity ? t(`matchFields.id.${draft.identity}`) : null;
  if (field === "sellsTo") return draft.sellsTo ? t(`matchFields.sell.${draft.sellsTo}`) : null;
  if (field === "businessCategoryIds") return draft.businessCategoryIds.length ? draft.businessCategoryIds.map((id) => categoryLabel(id, language)).join(sep) : null;
  if (field === "investStages") return draft.investStages.length ? INVEST_STAGE_CODES.filter((s) => draft.investStages.includes(s)).map((s) => t(`matchFields.stage.${s}`)).join(sep) : null;
  return draft.customerIndustryIds.length ? draft.customerIndustryIds.map((id) => anyIndustryLabel(id, language)).join(sep) : null;
}

/** 行业搜索（顧客の業界 / 投資する業界）：一级 + 二级名称命中，最多 8 个。 */
export function mcSearchIndustries(query: string, language: OrbitLanguage): { id: string; label: string; parent: string | null }[] {
  const q = query.trim().normalize("NFKC").toLocaleLowerCase("en-US");
  if (!q) return [];
  const hit = (labels: { zh: string; ja: string; en: string }) => [labels.zh, labels.ja, labels.en].some((l) => l.normalize("NFKC").toLocaleLowerCase("en-US").includes(q));
  const top = INDUSTRY_CATALOG.filter((item) => hit(item.labels)).map((item) => ({ id: item.id as string, label: item.labels[language], parent: null }));
  const sub = SECONDARY_INDUSTRY_CATALOG.filter((item) => hit(item.labels)).map((item) => ({ id: item.id as string, label: item.labels[language], parent: anyIndustryLabel(item.id.split(".")[0]!, language) }));
  return [...top, ...sub].slice(0, 8);
}

export function mcVm(draft: MatchDraft, state: { language: OrbitLanguage; t: Translate; open: ProfileMatchFieldCode | null; query: string; attempted: boolean; failed: boolean }): McVm {
  const { language, t, open, query, attempted, failed } = state;
  const c = (key: McCopyKey, params?: Record<string, string | number>) => mcCopy(language, key, params);
  const missing = matchMissing(draft);
  const shown = attempted ? missing : [];
  const rows: McRowVm[] = visibleMatchFields(draft).map((field) => {
    const why = draft.inferred[field];
    const err = shown.includes(field);
    return {
      field, label: c(MC_FIELD_LABEL(field, draft.identity)), tag: why !== undefined ? c("inferred") : null, value: mcValueText(draft, field, language, t), placeholder: c("empty"),
      basis: why ? c("basis", { t: why }) : null, error: err && field !== "customerIndustryIds" ? c(MC_FIELD_ERROR(field)) : null, err, open: open === field,
    };
  });
  const notice = shown.length ? { text: c("missing", { n: shown.length, list: shown.map((f) => c(MC_FIELD_LABEL(f, draft.identity))).join(c("separator")) }), err: true }
    : failed ? { text: c("saveError"), err: false } : null;
  return { title: c("confirmTitle"), sub: c("confirmWhy"), rows, editor: open && rows.some((r) => r.field === open) ? mcEditorVm(draft, open, query, language, t) : null, notice, confirm: c("confirm") };
}

export function mcEditorVm(draft: MatchDraft, field: ProfileMatchFieldCode, query: string, language: OrbitLanguage, t: Translate): McEditorVm {
  const label = mcCopy(language, MC_FIELD_LABEL(field, draft.identity));
  if (field === "identity") return { kind: "choices", radio: true, label, items: IDENTITY_CODES.map((id) => ({ id, label: t(`matchFields.id.${id}`), on: draft.identity === id })) };
  if (field === "sellsTo") return { kind: "choices", radio: true, label, items: SELLS_TO_CODES.map((id) => ({ id, label: t(`matchFields.sell.${id}`), on: draft.sellsTo === id })) };
  if (field === "investStages") return { kind: "choices", radio: false, label, items: INVEST_STAGE_CODES.map((id) => ({ id, label: t(`matchFields.stage.${id}`), on: draft.investStages.includes(id) })) };
  const business = field === "businessCategoryIds";
  const selected = business ? draft.businessCategoryIds : draft.customerIndustryIds;
  const full = selected.length >= (business ? MAX_BUSINESS : MAX_CUSTOMERS);
  const q = query.trim();
  const rows: McResultRowVm[] = !q ? [] : business
    ? searchCategories(q, language).map((h) => ({ id: h.category.id, label: h.category.labels[language], hit: q, sub: h.hit ? `${h.industry} · ${h.hit}` : h.industry, icon: selected.includes(h.category.id) ? "check" as const : "plus" as const, disabled: selected.includes(h.category.id) }))
    : mcSearchIndustries(q, language).map((h) => ({ id: h.id, label: h.label, hit: q, sub: h.parent, icon: selected.includes(h.id) ? "check" as const : "plus" as const, disabled: false }));
  return {
    kind: "search", business, label, full, query, placeholder: mcCopy(language, "searchPlaceholder"),
    picked: selected.map((id) => ({ id, label: business ? categoryLabel(id, language) : anyIndustryLabel(id, language) })),
    cap: q ? mcCopy(language, "results", { n: rows.length }) : null, rows,
    browse: business ? { label: mcCopy(language, "browse"), n: BUSINESS_CATEGORIES.length } : null,
    cands: business || q ? [] : customerCandidates(draft).map((id) => ({ id, label: anyIndustryLabel(id, language) })),
    derived: business && selected.length ? mcCopy(language, "derived", { t: derivedIndustryLabel(draft, language) ?? "" }) : null,
  };
}
