import { useState, type ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { referenceDetailLine, referenceKindLabel } from "../../../api/compute/agent-references";
import type { AgentReferenceCandidateContract, AgentReferenceSearchKind, AgentReferenceSearchResultContract } from "../../../api/contract/agent-v1";
import { Icon, type IconName, type IconSize } from "../../../components/ui/Icon";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { NsAvatar } from "../../components";
import { NsButton } from "../../controls";
import { NsText } from "../../NsText";
import { createNsStyles } from "../../theme";
import { NsIOrbitWideSheet } from "./NsIOrbitWideSheet";
import { iorbitStatesCopy } from "./iorbit-states-copy";

const kinds = [null, "contact", "event", "memo", "schedule", "todo", "attendance"] as const;
const icons: Record<Exclude<AgentReferenceSearchKind, "contact">, IconName> = {
  event: "ticket", memo: "note", schedule: "calendar", todo: "task", attendance: "flag",
};

export function NsIOrbitReferencePanel({ query, kind, onKind, groups, missing, loading, offline, failure,
  selectedCount = 0, initialSelected = [], searchField, describeOption, showAtHint, onDone, onClose }: {
  query: string;
  kind: AgentReferenceSearchKind | null;
  onKind: (kind: AgentReferenceSearchKind | null) => void;
  groups: AgentReferenceSearchResultContract["groups"];
  missing: readonly AgentReferenceSearchKind[];
  loading?: boolean;
  offline?: boolean;
  failure?: boolean;
  selectedCount?: number;
  initialSelected?: readonly AgentReferenceCandidateContract[];
  searchField?: ReactNode;
  showAtHint?: boolean | undefined;
  describeOption?: (item: AgentReferenceCandidateContract, detail: string) => string;
  onDone: (items: AgentReferenceCandidateContract[]) => void;
  onClose: () => void;
}) {
  const { t, language } = useOrbitLocale();
  const cp = iorbitStatesCopy[language];
  const { s, c } = useStyles();
  const [chosen, setChosen] = useState([...initialSelected]);
  const same = (a: AgentReferenceCandidateContract, b: AgentReferenceCandidateContract) => a.type === b.type && a.id === b.id;
  const visible = groups.filter(group => !group.unavailable && group.items.length);
  const emptyKinds = groups.filter(group => !group.items.length && !group.unavailable && !missing.includes(group.type));
  const kindNames = (items: readonly AgentReferenceSearchKind[]) => items.map(item => referenceKindLabel(item, language)).join(language === "en" ? ", " : "、");
  const total = selectedCount + chosen.length;
  const emptyLabel = cp["iorbitStatesNs.noKinds"].replace("{kinds}", () => kindNames(emptyKinds.map(group => group.type))).replace("{q}", () => query);
  const quote = language === "ja" ? emptyLabel.indexOf("：「") + 1 : 0;
  const emptyText = quote > 0 ? [emptyLabel.slice(0, quote), emptyLabel.slice(quote)] : emptyLabel;
  return <NsIOrbitWideSheet title={cp["iorbitStatesNs.picker"]} subtitle={showAtHint && visible.length ? cp["iorbitStatesNs.atHint"] : undefined} closeLabel={t("aiMention.close")} onClose={onClose} testID="reference-picker"
    footer={<NsButton label={t("aiMention.done", { n: total })} primary disabled={total === 0} onPress={() => onDone(chosen)} />}>
    {searchField}
    {offline ? <NsText style={s.detail}>{t("aiMention.offlineTitle")}</NsText> : <ScrollView horizontal
      showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={s.tabsScroll} contentContainerStyle={s.tabsInset}><View style={s.tabs}>
      {kinds.map(item => <Pressable key={item ?? "all"} accessibilityRole="button"
        accessibilityState={{ selected: item === kind }} onPress={() => onKind(item)} style={[s.tab, item === kind && s.activeTab]}>
        <NsText style={[s.tabText, item === kind && s.tabTextActive]}>{item ? referenceKindLabel(item, language) : t("aiMention.all")}</NsText>
      </Pressable>)}
    </View></ScrollView>}
    {visible.length ? <View style={s.groups}>{visible.map(group => <View key={group.type} testID={`reference-group-${group.type}`}>
      <View style={s.groupTitle}><NsText style={s.detail}>{referenceKindLabel(group.type, language)}{" · "}{group.items.length}</NsText></View>
      {group.items.map(item => {
        const selected = chosen.some(entry => same(entry, item));
        const detail = referenceDetailLine(item, language);
        return <Pressable key={item.id} accessibilityLabel={describeOption?.(item, detail) ?? item.name} accessibilityRole="checkbox" accessibilityState={{ checked: selected }}
          testID={`reference-option-${item.type}:${item.id}`} onPress={() => setChosen(previous => selected ? previous.filter(entry => !same(entry, item)) : [...previous, item])}
          style={[s.row, selected && s.rowActive]}>
          <View style={[s.checkbox, selected && s.checked]}>{selected ? <Icon name="check" color="#FFFFFF" size={11 as IconSize} /> : null}</View>
          {item.type === "contact" ? <NsAvatar text={Array.from(item.name)[0] ?? ""} size={32} />
            : <View style={s.icon}><Icon name={icons[item.type]} color={c.ink2} size={15 as IconSize} /></View>}
          <View style={s.rowText}>
            <NsText numberOfLines={1} style={s.name}>{item.name}</NsText>
            {detail ? <NsText numberOfLines={1} style={s.detail}>{detail}</NsText> : null}
          </View>
        </Pressable>;
      })}
    </View>)}</View> : null}
    {!visible.length && loading ? <NsText style={s.detail}>{t("aiMention.loading")}</NsText> : null}
    {!visible.length && !loading && !failure && (!missing.length || emptyKinds.length > 0) ? <View style={s.empty}>
      <View style={s.emptyIcon}><Icon name="search" size={20} color={c.ink2} /></View>
      <NsText style={s.name}>{cp["iorbitStatesNs.noRecords"]}</NsText>
      {query && emptyKinds.length ? <NsText lineBreakStrategyIOS="none" style={[s.emptyCopy, quote > 0 && s.japaneseEmptyCopy]}>{emptyText}</NsText> : null}
    </View> : null}
    {failure || missing.length > 0 ? <View style={s.note} accessibilityRole="alert">
      <Icon name="alert" color={c.ink2} size={13 as IconSize} />
      <NsText style={s.noteCopy}>{failure ? t("aiMention.unavailable") : cp["iorbitStatesNs.unavailableKinds"].replace("{kinds}", () => kindNames(missing))}</NsText>
    </View> : null}
    {offline ? <NsText style={s.detail}>{t("aiMention.offlineOthers")}</NsText> : null}
  </NsIOrbitWideSheet>;
}

const useStyles = createNsStyles((c, dark) => StyleSheet.create({
  tabsScroll: { marginHorizontal: -16 },
  tabsInset: { paddingHorizontal: 16 },
  tabs: { flexDirection: "row", backgroundColor: dark ? c.pg : "#e9e5dd", boxShadow: dark ? "0 0 0 1px rgba(255,255,255,0.08)" : "inset 0 1px 2px rgba(59,39,20,0.10)", paddingHorizontal: 3, height: 36, alignItems: "center", borderRadius: 10, gap: 2 },
  groups: { paddingBottom: 8 },
  tab: { paddingHorizontal: 12, height: 28, justifyContent: "center", borderRadius: 8 },
  activeTab: { backgroundColor: dark ? "#2a2a2f" : c.card, boxShadow: c.liftSm },
  tabText: { fontSize: 12, lineHeight: 18, color: c.ink2 },
  tabTextActive: { fontWeight: "600", color: c.ink },
  groupTitle: { height: 28, justifyContent: "center" },
  row: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 58, paddingVertical: 8 },
  rowActive: { marginHorizontal: -8, paddingHorizontal: 8, borderRadius: 10, backgroundColor: dark ? "rgba(105, 122, 222, 0.18)" : c.accSoft },
  rowText: { flex: 1, minWidth: 0, gap: 2 },
  checkbox: { width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, borderColor: c.ink4, alignItems: "center", justifyContent: "center" },
  checked: { backgroundColor: c.acc, borderColor: c.acc },
  icon: { width: 32, height: 32, borderRadius: 16, backgroundColor: c.well, alignItems: "center", justifyContent: "center" },
  name: { color: c.ink, fontSize: 14, lineHeight: 20, fontWeight: "600" },
  detail: { color: c.ink2, fontSize: 12, lineHeight: 20 },
  empty: { minHeight: 142, paddingTop: 16, paddingHorizontal: 8, alignItems: "center", gap: 4 },
  emptyIcon: { marginBottom: 6, width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: c.well },
  emptyCopy: { color: c.ink2, fontSize: 12, lineHeight: 18, textAlign: "center", maxWidth: 300, flexShrink: 1 },
  japaneseEmptyCopy: { maxWidth: 294 },
  note: { flexDirection: "row", paddingHorizontal: 12, paddingBottom: 8, alignItems: "center", gap: 6 },
  noteCopy: { flex: 1, color: c.ink2, fontSize: 12, lineHeight: 18 },
}));
