// Reusable list states. The existing network/contact controllers own their integration.
import { StyleSheet, View } from "react-native";
import { Icon, type IconSize } from "../../../components/ui/Icon";
import { UiPressable } from "../../../components/ui/Pressable";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { NsAddTiles, NsCard, NsSearchToolbar, NsSkeletonRow, type NsIllKind } from "../../components";
import { NsTabScreen, type NsShellProps } from "../../NsTabScreen";
import { NsText, useNsFontsReady } from "../../NsText";
import { NsDetailButton } from "../../network-detail-components";
import { createNsStyles } from "../../theme";
export function NsNetworkSkeletonView({ shell, onAdd, query, onQuery, onFilter, ownTabBar = false, initialOffset = 0 }: { shell: NsShellProps; onAdd: (kind: NsIllKind) => void; query: string; onQuery: (value: string) => void; onFilter: () => void; ownTabBar?: boolean; initialOffset?: number }) {
  const { t } = useOrbitLocale(); const { s } = useStyles();
  return <NsTabScreen testID="ns-network-loading" tab="contacts" title={t("network.title")} shell={shell} ownTabBar={ownTabBar} initialOffset={initialOffset}>
    <NsCard style={s.bones}><View style={[s.bone, s.boneTitle, { width: "52%" }]} /><View style={[s.bone, s.boneBig, { width: "40%" }]} /><View style={[s.bone, s.boneBig]} /></NsCard>
    <NsAddTiles items={([['meishi','network.ns.addScan'],['memo','network.ns.addLog'],['qr','network.ns.addQr'],['stack','network.ns.addInvite']] as const).map(([kind,key]) => ({ kind, label: t(key), onPress: () => onAdd(kind) }))} />
    <NsSearchToolbar placeholder={t("network.ns.search")} value={query} onChangeText={onQuery} filterLabel={t("network.filter")} onFilter={onFilter} />
    <NsCard style={s.list}>{Array.from({ length: 7 }, (_, index) => <NsSkeletonRow key={index} />)}</NsCard>
  </NsTabScreen>;
}
export function NsNetworkEmptyState({ conditions, onClear }: { conditions: { id: string; label: string; onRemove: () => void }[]; onClear: () => void }) {
  const { t } = useOrbitLocale(); const { s, c } = useStyles();
  return <View style={s.empty} testID="ns-network-empty"><View style={s.searchIcon}><Icon name="search" size={20} color={c.ink2} /></View><NsText maxFontSizeMultiplier={1} style={s.emptyTitle}>{t("network.noMatchTitle")}</NsText><NsText maxFontSizeMultiplier={1} style={s.emptyBody}>{t("network.noMatchBody")}</NsText><View style={s.conditions}>{conditions.map(item => <UiPressable key={item.id} accessibilityRole="button" accessibilityLabel={item.label} onPress={item.onRemove} style={s.condition}><NsText maxFontSizeMultiplier={1} style={s.conditionText}>{item.label}</NsText><Icon name="x" size={14 as IconSize} color={c.ink2} /></UiPressable>)}</View><View style={s.clear}><NsDetailButton label={t("network.filterClear")} height={36} onPress={onClear} /></View></View>;
}
export function NsNetworkDeleteToast({ name, onUndo, queued = false }: { name: string; onUndo: () => void; queued?: boolean }) {
  const { t } = useOrbitLocale(); const { s } = useStyles(); const ready = useNsFontsReady();
  if (!ready) return null;
  return <View testID="ns-network-delete-toast" style={s.toast} accessibilityRole="alert"><Icon name="check" size={15} color="#FFFFFF" /><NsText maxFontSizeMultiplier={1} style={s.toastText}>{t(queued ? "network.delete.queued" : "network.delete.done", { name })}</NsText><UiPressable accessibilityRole="button" accessibilityLabel={t("network.delete.undo")} onPress={onUndo} style={s.undo}><NsText maxFontSizeMultiplier={1} style={s.undoText}>{t("network.delete.undo")}</NsText></UiPressable></View>;
}
const useStyles = createNsStyles((c, dark) => StyleSheet.create({
  bones: { paddingVertical: 12, paddingHorizontal: 14, gap: 8 }, bone: { backgroundColor: c.well, borderRadius: 6, height: 12 }, boneTitle: { height: 18 }, boneBig: { height: 40 }, list: { paddingTop: 6, paddingBottom: 10, paddingHorizontal: 14 },
  empty: { alignItems: "center", gap: 4, paddingTop: 16, paddingBottom: 12, paddingHorizontal: 8 }, searchIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: c.well, alignItems: "center", justifyContent: "center", marginBottom: 6 }, emptyTitle: { color: c.ink, fontSize: 14, lineHeight: 20, fontWeight: "600" }, emptyBody: { color: c.ink2, fontSize: 12, lineHeight: 18 }, conditions: { flexDirection: "row", justifyContent: "center", flexWrap: "wrap", gap: 6 }, condition: { height: 32, borderRadius: 8, backgroundColor: dark ? "transparent" : c.card, boxShadow: `inset 0 0 0 1px ${dark ? "rgba(255,255,255,0.14)" : c.line2}`, paddingHorizontal: 10, flexDirection: "row", alignItems: "center", gap: 4 }, conditionText: { color: c.ink, fontSize: 12, lineHeight: 20 }, clear: { marginTop: 10 },
  toast: { position: "absolute", left: 14, right: 14, bottom: 90, minHeight: 44, borderRadius: 10, backgroundColor: "#1F1F22", boxShadow: "0 12px 30px -10px rgba(0,0,0,.4)", flexDirection: "row", alignItems: "center", gap: 12, paddingTop: 10, paddingBottom: 10, paddingLeft: 14, paddingRight: 8 }, toastText: { flex: 1, color: "#FFFFFF", fontSize: 14, lineHeight: 20 }, undo: { paddingHorizontal: 8 }, undoText: { color: "#ACBCF3", fontSize: 14, lineHeight: 20, fontWeight: "600" },
}));
