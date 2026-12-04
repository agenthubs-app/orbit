import { useState, type ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { referenceDetailLine, referenceKindLabel } from "../../../api/compute/agent-references";
import type { AgentReferenceCandidateContract, AgentReferenceSearchKind, AgentReferenceSearchResultContract } from "../../../api/contract/agent-v1";
import { Icon, type IconName, type IconSize } from "../../../components/ui/Icon";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { NsAvatar } from "../../components";
import { NsButton, NsSheet } from "../../controls";
import { NsText } from "../../NsText";
import { createNsStyles } from "../../theme";
import { iorbitStatesCopy } from "./iorbit-states-copy";

const kinds = [null, "contact", "event", "memo", "schedule", "todo", "attendance"] as const;
const icons: Record<Exclude<AgentReferenceSearchKind, "contact">, IconName> = {
  event: "ticket", memo: "note", schedule: "calendar", todo: "task", attendance: "flag",
};

export function NsIOrbitReferencePanel({ query, kind, onKind, groups, missing, loading, offline, failure,
  selectedCount = 0, initialSelected = [], searchField, onDone, onClose }: {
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
  return <NsSheet visible title={cp["iorbitStatesNs.picker"]} closeLabel={t("aiMention.close")} onClose={onClose} testID="reference-picker"
    footer={<NsButton label={t("aiMention.done", { n: total })} primary disabled={total === 0} onPress={() => onDone(chosen)} />}>
    {searchField}
    {offline ? <NsText style={s.detail}>{t("aiMention.offlineTitle")}</NsText> : <ScrollView horizontal
      showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={s.tabs}>
      {kinds.map(item => <Pressable key={item ?? "all"} accessibilityRole="button"
        accessibilityState={{ selected: item === kind }} onPress={() => onKind(item)} style={[s.tab, item === kind && s.activeTab]}>
        <NsText style={[s.tabText, item === kind && s.tabTextActive]}>{item ? referenceKindLabel(item, language) : t("aiMention.all")}</NsText>
      </Pressable>)}
    </ScrollView>}
    {visible.map(group => <View key={group.type} testID={`reference-group-${group.type}`}>
      <View style={s.groupTitle}><NsText style={s.detail}>{referenceKindLabel(group.type, language)}{" · "}{group.items.length}</NsText></View>
      {group.items.map(item => {
        const selected = chosen.some(entry => same(entry, item));
        const detail = referenceDetailLine(item, language);
        return <Pressable key={item.id} accessibilityLabel={item.name} accessibilityRole="checkbox" accessibilityState={{ checked: selected }}
          testID={`reference-option-${item.type}:${item.id}`} onPress={() => setChosen(previous => selected ? previous.filter(entry => !same(entry, item)) : [...previous, item])}
          style={[s.row, selected && s.rowActive]}>
          <View style={[s.checkbox, selected && s.checked]}>{selected ? <Icon name="check" color="#FFFFFF" size={13 as IconSize} /> : null}</View>
          {item.type === "contact" ? <NsAvatar text={Array.from(item.name)[0] ?? ""} seed={item.id} size={32} />
            : <View style={s.icon}><Icon name={icons[item.type]} color={c.ink2} size={15 as IconSize} /></View>}
          <View style={s.rowText}>
            <NsText numberOfLines={1} style={s.name}>{item.name}</NsText>
            {detail ? <NsText numberOfLines={1} style={s.detail}>{detail}</NsText> : null}
          </View>
        </Pressable>;
      })}
    </View>)}
    {!visible.length && loading ? <NsText style={s.detail}>{t("aiMention.loading")}</NsText> : null}
    {!visible.length && !loading && !failure && (!missing.length || emptyKinds.length > 0) ? <View style={s.empty}>
      <View style={s.emptyIcon}><Icon name="search" size={20} color={c.ink2} /></View>
      <NsText style={s.name}>{cp["iorbitStatesNs.noRecords"]}</NsText>
      {query && emptyKinds.length ? <NsText style={s.emptyCopy}>{cp["iorbitStatesNs.noKinds"].replace("{kinds}", () => kindNames(emptyKinds.map(group => group.type))).replace("{q}", () => query)}</NsText> : null}
    </View> : null}
    {failure || missing.length > 0 ? <View style={s.note} accessibilityRole="alert">
      <Icon name="alert" color={c.ink2} size={13 as IconSize} />
      <NsText style={s.noteCopy}>{failure ? t("aiMention.unavailable") : cp["iorbitStatesNs.unavailableKinds"].replace("{kinds}", () => kindNames(missing))}</NsText>
    </View> : null}
    {offline ? <NsText style={s.detail}>{t("aiMention.offlineOthers")}</NsText> : null}
  </NsSheet>;
}

const useStyles = createNsStyles((c, dark) => StyleSheet.create({
  tabs: { backgroundColor: c.well, paddingHorizontal: 3, paddingVertical: 4, borderRadius: 18, gap: 2 },
  tab: { paddingHorizontal: 12, height: 28, justifyContent: "center", borderRadius: 14 },
  activeTab: { backgroundColor: c.card, boxShadow: c.liftSm },
  tabText: { fontSize: 12, lineHeight: 18, color: c.ink2 },
  tabTextActive: { fontWeight: "600", color: c.ink },
  groupTitle: { height: 28, justifyContent: "center" },
  row: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 58, paddingVertical: 8 },
  rowActive: { marginHorizontal: -8, paddingHorizontal: 8, borderRadius: 10, backgroundColor: dark ? "rgba(105, 122, 222, 0.18)" : c.accSoft },
  rowText: { flex: 1, minWidth: 0, gap: 2 },
  checkbox: { width: 18, height: 18, borderRadius: 5, borderWidth: 1, borderColor: c.line2, alignItems: "center", justifyContent: "center" },
  checked: { backgroundColor: c.acc, borderColor: c.acc },
  icon: { width: 32, height: 32, borderRadius: 16, backgroundColor: c.well, alignItems: "center", justifyContent: "center" },
  name: { color: c.ink, fontSize: 14, lineHeight: 20, fontWeight: "600" },
  detail: { color: c.ink2, fontSize: 12, lineHeight: 20 },
  empty: { minHeight: 142, paddingTop: 16, paddingHorizontal: 20, alignItems: "center", gap: 10 },
  emptyIcon: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: c.well },
  emptyCopy: { color: c.ink2, fontSize: 12, lineHeight: 18, textAlign: "center" },
  note: { flexDirection: "row", paddingHorizontal: 12, alignItems: "center", gap: 6 },
  noteCopy: { flex: 1, color: c.ink2, fontSize: 12, lineHeight: 18 },
}));
