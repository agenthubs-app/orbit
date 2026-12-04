/**
 * 匹配资料五项的控件（docs/designs/redesign-2026-10/match-fields-proposal.html A4–A8 · C4）。引导第①步与编辑资料共用；
 * 确认面板（B）的单项面板也用这里的选择面板。尺寸照画板 CSS（.mg .mf .tagx .tagadd .seg3 .tog .basis），字号经 type()。
 */
import { useMemo, useState, type ReactNode } from "react";
import { ScrollView, StyleSheet, TextInput, View, useWindowDimensions, type LayoutChangeEvent } from "react-native";

import type { ProfileIdentityCode, ProfileInvestStageCode, ProfileMatchFieldCode, ProfileSellsToCode } from "../../../api/contract/profile";
import { INDUSTRY_CATALOG, listSecondaryIndustries } from "../../../api/domain/industries";
import type { IndustryIdCode } from "../../../api/contract/industries";
import { BottomSheet, Icon, IconButton, UiPressable, UiText } from "../../../components/ui";
import { createThemedStyles } from "../../../design/theme";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import type { MessageKey, OrbitTranslator } from "../../../i18n/messages";
import {
  IDENTITY_CODES,
  INVEST_STAGE_CODES,
  MAX_BUSINESS,
  MAX_CUSTOMERS,
  SELLS_TO_CODES,
  anyIndustryLabel,
  categoriesByIndustry,
  categoryLabel,
  customerCandidates,
  derivedIndustryLabel,
  matchDraftFromProfile,
  searchCategories,
  setMatchField,
  suggestedCategories,
  visibleMatchFields,
  type MatchDraft,
} from "../../../view-models/profile-match-fields";
import { type } from "../onboarding/OnboardingParts";

export const MATCH_FIELD_LABEL = (field: ProfileMatchFieldCode, identity: MatchDraft["identity"]) =>
  field === "identity" ? "matchFields.identity" as const
    : field === "businessCategoryIds" ? "matchFields.business" as const
      : field === "sellsTo" ? "matchFields.sellsTo" as const
        : field === "investStages" ? "matchFields.investStages" as const
          : identity === "investor" ? "matchFields.investIndustries" as const : "matchFields.customers" as const;

export const MATCH_FIELD_ERROR = (field: ProfileMatchFieldCode) =>
  field === "identity" ? "matchFields.missIdentity" as const
    : field === "businessCategoryIds" ? "matchFields.missBusiness" as const
      : field === "sellsTo" ? "matchFields.missSellsTo" as const
        : field === "investStages" ? "matchFields.missInvestStages" as const : "matchFields.missInvestIndustries" as const;

/** 一个值的文字（确认面板、查看态用）。空 = null。 */
export function matchValueText(draft: MatchDraft, field: ProfileMatchFieldCode, t: OrbitTranslator, language: "zh" | "ja" | "en", separator: string): string | null {
  if (field === "identity") return draft.identity ? t(`matchFields.id.${draft.identity}` as MessageKey) : null;
  if (field === "sellsTo") return draft.sellsTo ? t(`matchFields.sell.${draft.sellsTo}` as MessageKey) : null;
  if (field === "businessCategoryIds") return draft.businessCategoryIds.length ? draft.businessCategoryIds.map(id => categoryLabel(id, language)).join(separator) : null;
  if (field === "investStages") return draft.investStages.length ? draft.investStages.map(stage => t(`matchFields.stage.${stage}` as MessageKey)).join(separator) : null;
  return draft.customerIndustryIds.length ? draft.customerIndustryIds.map(id => anyIndustryLabel(id, language)).join(separator) : null;
}

/** 「推断」蓝色 chip */
export function InferredChip() {
  const { styles } = useMatchStyles();
  const { t } = useOrbitLocale();
  return <View style={styles.chip}><UiText style={styles.chipText}>{t("matchFields.inferred")}</UiText></View>;
}

/** 依据一行：只引用本人自己的字。 */
export function Basis({ text, style }: { text: string; style?: object }) {
  const { styles } = useMatchStyles();
  const { t } = useOrbitLocale();
  return text ? <UiText style={[styles.basis, style]}>{t("matchFields.basis", { text })}</UiText> : null;
}

function Tog({ kind, label, onPress, disabled, inCard }: { kind: "plain" | "on" | "ai" | "add"; label: string; onPress: () => void; disabled: boolean; inCard: boolean }) {
  const { colors, styles } = useMatchStyles();
  const icon = kind === "on" ? "check" : kind === "plain" ? null : "plus";
  const color = kind === "on" ? colors.ink : kind === "add" ? colors.ink3Text : colors.ink2;
  return (
    <UiPressable accessibilityLabel={label} accessibilityRole="button" accessibilityState={{ disabled, selected: kind === "on" }} {...(kind === "on" || kind === "plain" ? { "aria-selected": kind === "on" } : {})} disabled={disabled} hitSlop={{ top: 3, bottom: 3, left: 0, right: 0 }} onPress={onPress}
      style={[styles.tog, inCard && styles.togCard, kind === "on" && styles.togOn, kind === "ai" && styles.togAi, kind === "add" && styles.togAdd]}>
      {icon ? <Icon color={color} name={icon} size={16} /> : null}
      <UiText style={[styles.togText, { color }]}>{label}</UiText>
    </UiPressable>
  );
}

function Field({ children, error, field, inferred, label, onLayout, small }: { children: ReactNode; error?: string | null; field: string; inferred?: string | undefined; label: string; onLayout?: (event: LayoutChangeEvent) => void; small?: string }) {
  const { styles } = useMatchStyles();
  return (
    <View onLayout={onLayout} style={styles.mf} testID={`match-field-${field}`}>
      <View style={styles.mfl}>
        <UiText style={styles.mflText}>{label}</UiText>
        {small ? <UiText style={styles.small}>{small}</UiText> : null}
        {inferred !== undefined ? <InferredChip /> : null}
      </View>
      <View style={error ? styles.errRing : undefined}>{children}</View>
      {inferred ? <Basis text={inferred} /> : null}
      {error ? <UiText accessibilityRole="alert" style={styles.errLine}>{error}</UiText> : null}
    </View>
  );
}

export interface MatchFieldsGroupProps {
  draft: MatchDraft;
  onChange: (next: MatchDraft) => void;
  errors?: ReadonlySet<ProfileMatchFieldCode>;
  disabled?: boolean;
  /** 引导里是一组（分隔线 + 组标题 + 不公开说明）；编辑资料卡里不带组标题。 */
  variant: "group" | "card";
  /** 「从你的名片」建议用的原话（公司名、职位）。 */
  sourceText?: string;
  onFieldLayout?: (field: ProfileMatchFieldCode, event: LayoutChangeEvent) => void;
}

export function MatchFieldsGroup({ disabled = false, draft, errors, onChange, onFieldLayout, sourceText = "", variant }: MatchFieldsGroupProps) {
  const { colors, styles } = useMatchStyles();
  const { t, language } = useOrbitLocale();
  const [sheet, setSheet] = useState<"business" | "industries" | null>(null);
  const visible = visibleMatchFields(draft);
  const inCard = variant === "card";
  const error = (field: ProfileMatchFieldCode) => (errors?.has(field) ? t(MATCH_FIELD_ERROR(field)) : null);
  const set = <K extends Exclude<keyof MatchDraft, "inferred">>(field: K, value: MatchDraft[K]) => onChange(setMatchField(draft, field, value));
  const toggleIn = (values: readonly string[], value: string, limit: number): string[] => (values.includes(value) ? values.filter(item => item !== value) : values.length >= limit ? [...values] : [...values, value]);
  const investor = draft.identity === "investor";
  const derived = derivedIndustryLabel(draft, language);
  const candidates = investor ? [] : customerCandidates(draft);
  return (
    <View style={variant === "group" ? styles.mg : undefined} testID="match-fields-group">
      {variant === "group" ? <>
        <UiText accessibilityRole="header" style={styles.mgh}>{t("matchFields.title")}</UiText>
        <UiText style={[styles.basis, styles.priv]}>{t("matchFields.private")}</UiText>
      </> : null}
      <Field error={error("identity")} field="identity" inferred={draft.inferred.identity} label={t("matchFields.identity")} onLayout={event => onFieldLayout?.("identity", event)}>
        <View style={styles.togs}>
          {IDENTITY_CODES.map(code => (
            <Tog disabled={disabled} inCard={inCard} key={code} kind={draft.identity === code ? "on" : "plain"} label={t(`matchFields.id.${code}` as MessageKey)} onPress={() => { if (draft.identity !== code) set("identity", code as ProfileIdentityCode); }} />
          ))}
        </View>
      </Field>
      {visible.includes("businessCategoryIds") ? (
        <Field error={error("businessCategoryIds")} field="businessCategoryIds" inferred={draft.inferred.businessCategoryIds} label={t("matchFields.business")} onLayout={event => onFieldLayout?.("businessCategoryIds", event)} small={t("matchFields.businessSmall")}>
          <View style={styles.bzbox}>
            {draft.businessCategoryIds.map((id, index) => (
              <View key={id} style={[styles.tagx, index ? styles.tagx2 : null]}>
                {index === 0 && draft.businessCategoryIds.length > 1 ? <View style={styles.mk}><UiText style={styles.mkText}>{t("matchFields.mainMark")}</UiText></View> : null}
                <UiText style={[styles.tagxText, index ? styles.tagx2Text : null]}>{categoryLabel(id, language)}</UiText>
                <UiPressable accessibilityLabel={t("matchFields.remove", { name: categoryLabel(id, language) })} accessibilityRole="button" disabled={disabled} hitSlop={6} onPress={() => set("businessCategoryIds", draft.businessCategoryIds.filter(item => item !== id))} style={styles.tagxX}>
                  <Icon color={index ? colors.ink : colors.macLavInk} name="x" size={13} />
                </UiPressable>
              </View>
            ))}
            {draft.businessCategoryIds.length < MAX_BUSINESS ? (
              <UiPressable accessibilityLabel={t(draft.businessCategoryIds.length ? "matchFields.addAnother" : "matchFields.addSearch")} accessibilityRole="button" disabled={disabled} onPress={() => setSheet("business")} style={styles.tagadd} testID="match-business-add">
                <Icon color={colors.ink3Text} name="search" size={13} />
                <UiText style={styles.tagaddText}>{t(draft.businessCategoryIds.length ? "matchFields.addAnother" : "matchFields.addSearch")}</UiText>
              </UiPressable>
            ) : null}
          </View>
          {derived ? <UiText style={styles.basis}>{t("matchFields.derived", { industry: derived })}</UiText> : null}
        </Field>
      ) : null}
      {visible.includes("sellsTo") ? (
        <Field error={error("sellsTo")} field="sellsTo" inferred={draft.inferred.sellsTo} label={t("matchFields.sellsTo")} onLayout={event => onFieldLayout?.("sellsTo", event)}>
          <View accessibilityRole="radiogroup" style={styles.seg3}>
            {SELLS_TO_CODES.map(code => {
              const on = draft.sellsTo === code;
              return (
                <UiPressable accessibilityLabel={t(`matchFields.sell.${code}` as MessageKey)} accessibilityRole="radio" accessibilityState={{ checked: on, disabled }} disabled={disabled} key={code} onPress={() => { if (!on) set("sellsTo", code as ProfileSellsToCode); }} pressedScale={1} style={[styles.seg3Item, on && styles.seg3On]}>
                  <UiText style={[styles.seg3Text, on && styles.seg3TextOn]}>{t(`matchFields.sell.${code}` as MessageKey)}</UiText>
                </UiPressable>
              );
            })}
          </View>
        </Field>
      ) : null}
      {visible.includes("customerIndustryIds") ? (
        <Field error={error("customerIndustryIds")} field="customerIndustryIds" inferred={draft.inferred.customerIndustryIds} label={t(investor ? "matchFields.investIndustries" : "matchFields.customers")} onLayout={event => onFieldLayout?.("customerIndustryIds", event)} small={t("matchFields.customersSmall")}>
          <View style={styles.togs}>
            {draft.customerIndustryIds.map(id => <Tog disabled={disabled} inCard={inCard} key={id} kind="on" label={anyIndustryLabel(id, language)} onPress={() => set("customerIndustryIds", draft.customerIndustryIds.filter(item => item !== id))} />)}
            {draft.customerIndustryIds.length < MAX_CUSTOMERS ? candidates.map(id => <Tog disabled={disabled} inCard={inCard} key={id} kind="ai" label={anyIndustryLabel(id, language)} onPress={() => set("customerIndustryIds", toggleIn(draft.customerIndustryIds, id, MAX_CUSTOMERS))} />) : null}
            {draft.customerIndustryIds.length < MAX_CUSTOMERS ? <Tog disabled={disabled} inCard={inCard} kind="add" label={t("matchFields.otherIndustry")} onPress={() => setSheet("industries")} /> : null}
          </View>
        </Field>
      ) : null}
      {visible.includes("investStages") ? (
        <Field error={error("investStages")} field="investStages" inferred={draft.inferred.investStages} label={t("matchFields.investStages")} onLayout={event => onFieldLayout?.("investStages", event)}>
          <View style={styles.togs}>
            {INVEST_STAGE_CODES.map(code => {
              const on = draft.investStages.includes(code);
              return <Tog disabled={disabled} inCard={inCard} key={code} kind={on ? "on" : "plain"} label={t(`matchFields.stage.${code}` as MessageKey)} onPress={() => set("investStages", (on ? draft.investStages.filter(item => item !== code) : [...draft.investStages, code]) as ProfileInvestStageCode[])} />;
            })}
          </View>
        </Field>
      ) : null}
      {sheet === "business" ? <BusinessCategorySheet onChange={ids => set("businessCategoryIds", [...ids])} onClose={() => setSheet(null)} selected={draft.businessCategoryIds} sourceText={sourceText} visible /> : null}
      {sheet === "industries" ? <IndustryMultiSheet limit={MAX_CUSTOMERS} onChange={ids => set("customerIndustryIds", ids)} onClose={() => setSheet(null)} selected={draft.customerIndustryIds} title={t(investor ? "matchFields.investIndustries" : "matchFields.customers")} visible /> : null}
    </View>
  );
}

/** 命中字高亮（.hl） */
function Highlight({ query, style, text }: { query: string; style: object; text: string }) {
  const { styles } = useMatchStyles();
  const q = query.trim().normalize("NFKC").toLocaleLowerCase("en-US");
  const at = q ? text.normalize("NFKC").toLocaleLowerCase("en-US").indexOf(q) : -1;
  if (at < 0) return <UiText numberOfLines={2} style={style}>{text}</UiText>;
  return <UiText numberOfLines={2} style={style}>{text.slice(0, at)}<UiText style={styles.hl}>{text.slice(at, at + q.length)}</UiText>{text.slice(at + q.length)}</UiText>;
}

function ResultRow({ label, sub, query, picked, onPress, testID, on = false }: { label: string; sub: string; query: string; picked: boolean; onPress: () => void; testID?: string; on?: boolean }) {
  const { colors, styles } = useMatchStyles();
  return (
    <UiPressable accessibilityLabel={label} accessibilityRole="button" accessibilityState={{ selected: picked }} onPress={onPress} pressedScale={1} style={[styles.res, on && styles.resOn]} testID={testID}>
      <View style={styles.grow}>
        <Highlight query={query} style={styles.resTitle} text={label} />
        <Highlight query={query} style={styles.resSub} text={sub} />
      </View>
      <View style={[styles.resAdd, picked && styles.resAddOn]}><Icon color={picked ? colors.onAccent : colors.ink2} name={picked ? "check" : "plus"} size={13} /></View>
    </UiPressable>
  );
}

/** A7/A8 公司做什么面板：搜索框在最上；先给建议，再按行业一层层找；点一行加入，加满 2 个自动关闭。 */
export function BusinessCategorySheet({ onChange, onClose, selected, sourceText, visible }: { onChange: (ids: string[]) => void; onClose: () => void; selected: readonly string[]; sourceText: string; visible: boolean }) {
  const { colors, styles } = useMatchStyles();
  const { t, language } = useOrbitLocale();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const results = useMemo(() => (query.trim() ? searchCategories(query, language) : []), [language, query]);
  const suggestions = useMemo(() => suggestedCategories(sourceText, selected), [selected, sourceText]);
  const groups = useMemo(() => categoriesByIndustry(), []);
  const listHeight = Math.round(useWindowDimensions().height * 0.58);
  const close = () => { setQuery(""); setOpen(null); onClose(); };
  const toggle = (id: string) => {
    if (selected.includes(id)) { onChange(selected.filter(item => item !== id)); return; }
    if (selected.length >= MAX_BUSINESS) return;
    const next = [...selected, id];
    onChange(next);
    if (next.length >= MAX_BUSINESS) close();
  };
  return (
    <BottomSheet accessibilityLabel={t("matchFields.business")} onClose={close} scrollEnabled={false} visible={visible}>
      <View style={styles.sheet} testID="match-business-sheet">
        <View style={styles.sh}>
          <UiText accessibilityRole="header" style={styles.shTitle}>{t("matchFields.business")}</UiText>
          <UiText style={styles.cnt}>{t("matchFields.picked", { count: selected.length, limit: MAX_BUSINESS })}</UiText>
          <IconButton accessibilityLabel={t("matchFields.close")} icon="x" onPress={close} />
        </View>
        <View style={[styles.sin, query ? styles.sinFocus : null]}>
          <Icon color={colors.ink3Text} name="search" size={16} />
          <TextInput accessibilityLabel={t("matchFields.business")} autoCorrect={false} onChangeText={setQuery} placeholder={t("matchFields.searchPlaceholder")} placeholderTextColor={colors.ink4} style={styles.sinInput} testID="match-business-search" value={query} />
          {query.trim() ? <UiText style={styles.cnt2}>{t("matchFields.results", { count: results.length })}</UiText> : null}
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" style={[styles.sb, { height: listHeight }]}>
          {query.trim() ? (
            results.length ? results.map(({ category, industry, hit }, index) => (
              <ResultRow key={category.id} on={index === 0} label={category.labels[language]} onPress={() => toggle(category.id)} picked={selected.includes(category.id)} query={query} sub={hit ? `${industry} · ${hit}` : industry} testID={`match-business-result-${category.id}`} />
            )) : <UiText style={styles.rsec}>{t("matchFields.noResults")}</UiText>
          ) : <>
            {suggestions.length ? <>
              <UiText style={styles.rsec}>{t("matchFields.fromCard")}</UiText>
              {suggestions.map(category => (
                <ResultRow key={category.id} label={category.labels[language]} onPress={() => toggle(category.id)} picked={selected.includes(category.id)} query="" sub={`${derivedIndustryLabel({ businessCategoryIds: [category.id] }, language) ?? ""} · ${t("matchFields.basis", { text: sourceText.trim() })}`} />
              ))}
            </> : null}
            <UiText style={styles.rsec}>{t("matchFields.byIndustry")}</UiText>
            {groups.map((group, index) => (
              <View key={group.industry}>
                <UiPressable accessibilityRole="button" accessibilityState={{ expanded: open === group.industry }} onPress={() => setOpen(current => (current === group.industry ? null : group.industry))} pressedScale={1} style={[styles.browse, index === 0 && styles.browseFirst]}>
                  <UiText style={styles.browseText}>{anyIndustryLabel(group.industry, language)}</UiText>
                  <UiText style={styles.n2}>{group.categories.length}</UiText>
                  <Icon color={colors.ink3Text} name={open === group.industry ? "down" : "right"} size={13} />
                </UiPressable>
                {open === group.industry ? group.categories.map(category => (
                  <ResultRow key={category.id} label={category.labels[language]} onPress={() => toggle(category.id)} picked={selected.includes(category.id)} query="" sub={anyIndustryLabel(category.parent, language)} />
                )) : null}
              </View>
            ))}
          </>}
        </ScrollView>
      </View>
    </BottomSheet>
  );
}

/** 客户行业 / 投哪些行业：现有两级行业表，最多 3 个；点一级展开二级，一级本身也能选（= 整个大类）。 */
export function IndustryMultiSheet({ limit, onChange, onClose, selected, title, visible }: { limit: number; onChange: (ids: string[]) => void; onClose: () => void; selected: readonly string[]; title: string; visible: boolean }) {
  const { colors, styles } = useMatchStyles();
  const { t, language } = useOrbitLocale();
  const [open, setOpen] = useState<string | null>(null);
  const listHeight = Math.round(useWindowDimensions().height * 0.58);
  const toggle = (id: string) => {
    if (selected.includes(id)) onChange(selected.filter(item => item !== id));
    else if (selected.length < limit) onChange([...selected, id]);
  };
  const row = (id: string, label: string, indent: boolean) => {
    const on = selected.includes(id);
    return (
      <UiPressable accessibilityLabel={label} accessibilityRole="checkbox" accessibilityState={{ checked: on }} key={id} onPress={() => toggle(id)} pressedScale={1} style={[styles.opt, indent && styles.optIndent, on && styles.optOn]}>
        <UiText numberOfLines={1} style={styles.optText}>{label}</UiText>
        {on ? <Icon color={colors.plum700} name="check" size={16} /> : null}
      </UiPressable>
    );
  };
  return (
    <BottomSheet accessibilityLabel={title} onClose={() => { setOpen(null); onClose(); }} scrollEnabled={false} visible={visible}>
      <View style={styles.sheet} testID="match-industry-sheet">
        <View style={styles.sh}>
          <UiText accessibilityRole="header" style={styles.shTitle}>{title}</UiText>
          <UiText style={styles.cnt}>{t("matchFields.picked", { count: selected.length, limit })}</UiText>
          <IconButton accessibilityLabel={t("matchFields.close")} icon="x" onPress={() => { setOpen(null); onClose(); }} />
        </View>
        <ScrollView style={[styles.sb, { height: listHeight }]}>
          {INDUSTRY_CATALOG.map(item => (
            <View key={item.id}>
              <View style={styles.indRow}>
                <View style={styles.grow}>{row(item.id, item.labels[language], false)}</View>
                <IconButton accessibilityLabel={item.labels[language]} icon={open === item.id ? "down" : "right"} onPress={() => setOpen(current => (current === item.id ? null : item.id))} />
              </View>
              {open === item.id ? listSecondaryIndustries(item.id as IndustryIdCode).map(sub => row(sub.id, sub.labels[language], true)) : null}
            </View>
          ))}
        </ScrollView>
      </View>
    </BottomSheet>
  );
}

const LINE = 1;
export const useMatchStyles = createThemedStyles(colors => StyleSheet.create({
  grow: { flex: 1, minWidth: 0 },
  mg: { marginTop: 24, paddingTop: 20, borderTopWidth: 1, borderTopColor: colors.line },
  mgh: { color: colors.ink, ...type(16, "800") },
  priv: { marginTop: 2 },
  mf: { marginTop: 16, minWidth: 0 },
  mfl: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 8 },
  mflText: { color: colors.ink2, ...type(12, "700") },
  small: { color: colors.ink3Text, ...type(11.5, "600") },
  chip: { borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3, backgroundColor: colors.macBlue },
  chipText: { color: colors.macBlueText, ...type(11, "700") },
  basis: { color: colors.ink3Text, marginTop: 6, ...type(11.5, "600", 1.55) },
  errRing: { borderRadius: 18, borderWidth: 1.5, borderColor: colors.coral, margin: -3.5, padding: 2 },
  errLine: { color: colors.coralText, marginTop: 8, ...type(12.5, "700", 1.55) },
  togs: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  tog: { flexDirection: "row", alignItems: "center", gap: 5, paddingVertical: 8, paddingHorizontal: 13, borderRadius: 999, borderWidth: LINE, borderColor: "transparent", backgroundColor: colors.surface },
  togCard: { backgroundColor: colors.surface2 },
  togOn: { backgroundColor: colors.accentSoft, borderColor: colors.plum500 },
  togAi: { backgroundColor: "transparent", borderStyle: "dashed", borderColor: colors.plum300 },
  togAdd: { backgroundColor: "transparent", borderStyle: "dashed", borderColor: colors.ink4 },
  togText: { ...type(12.5, "700") },
  bzbox: { flexDirection: "row", flexWrap: "wrap", gap: 7, alignItems: "center" },
  tagx: { flexDirection: "row", alignItems: "center", gap: 4, height: 36, paddingLeft: 13, paddingRight: 6, borderRadius: 999, backgroundColor: colors.macLav, maxWidth: "100%" },
  tagx2: { backgroundColor: colors.surface2 },
  tagxText: { flexShrink: 1, color: colors.macLavInk, ...type(13, "700") },
  tagx2Text: { color: colors.ink },
  tagxX: { width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.6)" },
  mk: { borderRadius: 999, paddingHorizontal: 6, paddingVertical: 1, marginLeft: -4, marginRight: 2, backgroundColor: colors.surface },
  mkText: { color: colors.macLavInk, ...type(10.5, "800") },
  tagadd: { flexDirection: "row", alignItems: "center", gap: 5, height: 36, paddingHorizontal: 14, borderRadius: 999, borderWidth: LINE, borderStyle: "dashed", borderColor: colors.ink4 },
  tagaddText: { color: colors.ink3Text, ...type(13, "700") },
  seg3: { flexDirection: "row", alignSelf: "stretch", padding: 3, gap: 2, borderRadius: 999, backgroundColor: colors.surface2 },
  seg3Item: { flex: 1, height: 40, borderRadius: 999, alignItems: "center", justifyContent: "center" },
  seg3On: { backgroundColor: colors.surface, borderWidth: LINE, borderColor: colors.plum500 },
  seg3Text: { color: colors.ink2, ...type(13, "600") },
  seg3TextOn: { color: colors.ink, fontWeight: "700" },
  sheet: { gap: 6 },
  sh: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 4 },
  shTitle: { flex: 1, color: colors.ink, ...type(18, "800") },
  cnt: { color: colors.ink3Text, ...type(12, "700") },
  sin: { height: 44, borderRadius: 14, borderWidth: LINE, borderColor: "transparent", backgroundColor: colors.surface2, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 14 },
  sinFocus: { borderColor: colors.plum500, backgroundColor: colors.surface },
  sinInput: { flex: 1, minWidth: 0, alignSelf: "stretch", padding: 0, color: colors.ink, fontSize: type(14).fontSize },
  cnt2: { color: colors.ink3Text, ...type(11.5, "700") },
  sb: { marginTop: 6 },
  rsec: { color: colors.ink3Text, paddingTop: 10, paddingBottom: 4, paddingHorizontal: 12, ...type(11.5, "800") },
  res: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 9, paddingHorizontal: 12, borderRadius: 12, minHeight: 52 },
  resTitle: { color: colors.ink, ...type(14, "700") },
  resSub: { color: colors.ink3Text, marginTop: 1, ...type(11.5, "600", 1.45) },
  resOn: { backgroundColor: colors.accentSoft },
  resAdd: { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: colors.surface2 },
  resAddOn: { backgroundColor: colors.accent },
  hl: { backgroundColor: colors.macApricot, color: colors.macApricotInk },
  browse: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, height: 46, borderTopWidth: 1, borderTopColor: colors.line },
  browseFirst: { borderTopWidth: 0 },
  browseText: { flex: 1, color: colors.ink2, ...type(13.5, "700") },
  n2: { color: colors.ink3Text, ...type(12, "600") },
  indRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  opt: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 12, borderRadius: 14, marginTop: 2 },
  optIndent: { marginLeft: 16 },
  optOn: { backgroundColor: colors.accentSoft },
  optText: { flex: 1, minWidth: 0, color: colors.ink, ...type(15, "700") },
  mv: { paddingVertical: 13, gap: 4 },
  mvLine: { borderTopWidth: 1, borderTopColor: colors.line },
  mvl: { color: colors.ink3Text, ...type(12.5, "700") },
  mvRow: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  mvValue: { color: colors.ink, ...type(14.5, "700") },
  mvPh: { color: colors.ink4 },
  mvBasis: { marginTop: 3 },
}));

/** C5 个人资料页的「匹配资料」卡（只读行）：标签一行，值 + 依据，「推断」靠右；已确认的只有标签和值。 */
export function MatchFieldsView({ fields }: { fields: unknown }) {
  const { styles } = useMatchStyles();
  const { t, language } = useOrbitLocale();
  const draft = matchDraftFromProfile(fields);
  const sep = t("matchFields.separator");
  return (
    <View testID="match-fields-view">
      {visibleMatchFields(draft).map((field, index) => {
        const value = matchValueText(draft, field, t, language, sep);
        return (
          <View key={field} style={[styles.mv, index > 0 && styles.mvLine]}>
            <UiText style={styles.mvl}>{t(MATCH_FIELD_LABEL(field, draft.identity))}</UiText>
            <View style={styles.mvRow}>
              <View style={styles.grow}>
                <UiText style={[styles.mvValue, !value && styles.mvPh]}>{value ?? t("matchFields.pending")}</UiText>
                {draft.inferred[field] ? <Basis style={styles.mvBasis} text={draft.inferred[field]!} /> : null}
              </View>
              {draft.inferred[field] !== undefined ? <InferredChip /> : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}
