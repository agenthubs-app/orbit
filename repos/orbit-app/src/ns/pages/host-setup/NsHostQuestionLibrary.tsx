import { useMemo } from "react";
import { ScrollView, StyleSheet, TextInput, View } from "react-native";

import type { HostSetupQuestion } from "../../../api/contract/host-console";
import {
  HOST_QUESTION_CATEGORY_IDS, entryQuestion, hostQuestionCategoryLabel, remainingQuestionSlots, searchLibrary,
  type HostQuestionCategory,
} from "../../../api/domain/host-question-library";
import { UiPressable } from "../../../components/ui/Pressable";
import { NsButton, NsButtonRow } from "../../controls";
import { HostIcon, HostText } from "../../host-components";
import { createNsStyles } from "../../theme";
import { OpsCard, OpsText } from "../host-console/OperationsParts";
import type { HostLanguage } from "../host-center/host-copy";
import { NsHostSettingsFrame } from "./NsHostSettingsFrame";
import { questionDetail } from "./NsHostSetupView";
import type { E4Copy } from "./settings-copy";

type Category = HostQuestionCategory | "all";
const shortCategories = {
  role: "hostNs.setup.categoryRole", motivation: "hostNs.setup.categoryPurpose",
  industry: "hostNs.setup.categoryIndustry", logistics: "hostNs.setup.categoryDay",
} as const satisfies Partial<Record<Category, Parameters<E4Copy>[0]>>;

export function NsHostQuestionLibrary({ t, language, questions, query, setQuery, category, setCategory, selected, setSelected,
  onClose, onAdd, offset = 0, dock = true, sample }: {
  t: E4Copy; language: HostLanguage; questions: readonly HostSetupQuestion[]; query: string; setQuery: (query: string) => void;
  category: Category; setCategory: (category: Category) => void; selected: readonly string[]; setSelected: (ids: string[]) => void;
  onClose: () => void; onAdd: () => void; offset?: number; dock?: boolean;
  sample?: { rows: readonly HostSetupQuestion[]; categories: readonly Category[] };
}) {
  const { s, c, dark } = useStyles();
  const all = useMemo(() => searchLibrary(query, category).map((entry) => entryQuestion(entry, language)), [query, category, language]);
  const categories: readonly Category[] = sample?.categories ?? ["all", ...HOST_QUESTION_CATEGORY_IDS];
  const used = new Set(questions.map((question) => question.id));
  const slots = remainingQuestionSlots(questions);
  const remaining = sample ? 1 : Math.max(0, slots - selected.length);
  return <NsHostSettingsFrame nav={{ backLabel: t("hostNs.setup.title"), onBack: onClose }} title={t("hostNs.setup.library")}
    subtitle={t("hostNs.setup.libraryDetail")} testID="ns-host-question-library" offset={offset}
    dock={dock ? <>
      <View style={s.selection}><OpsText kind="small" style={{ color: c.ink, fontWeight: "600" }}>{t("hostNs.setup.selectedNumber", { n: selected.length })}</OpsText>
        <OpsText kind="small">{t("hostNs.setup.selected", { left: remaining })}</OpsText></View>
      <View style={{ marginTop: -16 }}><NsButtonRow><NsButton label={t("hostNs.setup.cancel")} onPress={onClose} />
        <NsButton label={t("hostNs.setup.addSelected", { n: selected.length })} primary disabled={!selected.length} onPress={onAdd} /></NsButtonRow></View>
    </> : null}>
    <View style={s.search}>
      <HostIcon name="search" size={14} color={c.ink2} />
      {!query ? <OpsText style={s.searchPlaceholder}>{t("hostNs.setup.search")}</OpsText> : null}
      <TextInput accessibilityLabel={t("hostNs.setup.search")} value={query} onChangeText={setQuery}
        autoCapitalize="none" autoCorrect={false} maxFontSizeMultiplier={1} style={s.searchInput} />
    </View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled">
      <View style={s.categories}>{categories.map((value) => {
        const key = shortCategories[value as keyof typeof shortCategories];
        const label = value === "all" ? t("hostNs.setup.all") : sample && key ? t(key) : hostQuestionCategoryLabel(value, language);
        return <UiPressable key={value} accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: value === category }}
          onPress={() => setCategory(value)} style={[s.category, value === category && s.active]}>
          <OpsText kind="meta" style={value === category ? s.selectedLabel : dark ? s.categoryDarkLabel : undefined}>{label}</OpsText>
        </UiPressable>;
      })}</View>
    </ScrollView>
    <OpsCard>
      {(sample?.rows ?? all).map((question) => {
        const added = used.has(question.id);
        const checked = added || selected.includes(question.id);
        const disabled = added || (!checked && selected.length >= slots);
        const select = () => setSelected(checked ? selected.filter((id) => id !== question.id) : [...selected, question.id]);
        return <UiPressable key={question.id} accessibilityRole="checkbox" accessibilityLabel={question.prompt}
          accessibilityState={{ checked, disabled }} disabled={disabled} onPress={select} style={s.option}>
          <View style={{ width: 20 }}><View style={[s.check, checked && s.checked]}>
            {checked ? <HostIcon name="check" size={11} strokeWidth={3} color="#ffffff" /> : null}
          </View></View>
          <View style={{ flex: 1, gap: 2 }}><HostText kind={added ? "body" : "strong"} lineBreakStrategyIOS="none" style={added ? { color: c.ink2 } : undefined}>
            {question.prompt}</HostText><HostText kind="small" lineBreakStrategyIOS="none" style={[s.optionDetail, added && s.optionDetailAdded]}>{questionDetail(question, t)}</HostText></View>
          {added ? <OpsText kind="meta" style={s.addedLabel}>{t("hostNs.setup.added")}</OpsText> : null}
        </UiPressable>;
      })}
      {!sample && !all.length ? <OpsText>{t("hostNs.setup.noResults")}</OpsText> : null}
    </OpsCard>
  </NsHostSettingsFrame>;
}

const useStyles = createNsStyles((c, dark) => StyleSheet.create({
  selection: { flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" },
  search: { flexDirection: "row", alignItems: "center", gap: 8, height: 36, paddingHorizontal: 12, borderRadius: 8, backgroundColor: dark ? c.well : c.card, boxShadow: `inset 0 0 0 1px ${c.line2}` },
  searchPlaceholder: { position: "absolute", left: 34, color: c.ink2 },
  searchInput: { flex: 1, height: 36, color: c.ink, padding: 0, fontSize: 14, fontFamily: "NotoSansJP-Regular", transform: [{ translateY: -4 / 3 }] },
  categories: { flexDirection: "row", alignItems: "center", gap: 2, borderRadius: 10, padding: 3, height: 36, backgroundColor: dark ? c.pg : "#EDEDEA",
    boxShadow: dark ? "inset 0 0 0 1px rgba(255,255,255,0.08)" : "inset 0 1px 2px rgba(24,24,28,0.10)" },
  category: { justifyContent: "center", paddingHorizontal: 12, height: 28, borderRadius: 8 },
  selectedLabel: { color: c.ink, fontWeight: "600" },
  categoryDarkLabel: { color: "#9a9aa2" },
  active: { backgroundColor: dark ? c.bar : c.ctlBg, boxShadow: dark ? "0 0 0 1px rgba(255,255,255,0.12)" : c.liftSm },
  option: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 52, paddingVertical: 6 },
  optionDetail: { lineHeight: 18 },
  optionDetailAdded: { marginRight: -3 },
  addedLabel: { transform: [{ translateY: 2 }] },
  check: { width: 16, height: 16, borderRadius: 4, boxShadow: `inset 0 0 0 1.5px ${c.line2}`, alignItems: "center", justifyContent: "center" },
  checked: { backgroundColor: c.acc, boxShadow: "none" },
}));
