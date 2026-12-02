// Existing menu matches layout; board 10's delete glyph is trash, not x.
import { StyleSheet, View } from "react-native";
import { UiPressable } from "../../../components/ui/Pressable";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { NsSheet } from "../../controls";
import { NsText } from "../../NsText";
import { NsDetailIcon, NsDetailSheetObject } from "../../network-detail-components";
import { createNsStyles } from "../../theme";
import type { NsContactMenuKey } from "../contact/NsContactMenuSheet";
import type { NsDetailPerson } from "./ns-network-detail-model";
export function NsDetailMenuSheet({ visible, onClose, person, linked, onPick }: { visible: boolean; onClose: () => void; person: NsDetailPerson; linked: boolean; onPick: (key: NsContactMenuKey) => void }) {
  const { t } = useOrbitLocale(); const { s, c } = useStyles();
  const items = [{ key: "edit", icon: "pen", label: t("network.detail.edit") }, ...(linked ? [{ key: "share", icon: "share", label: t("network.detail.share") }, { key: "unlink", icon: "link", label: t("network.detail.unlink") }] : []), { key: "delete", icon: "trash", label: t("network.detail.delete") }] as const;
  return <NsSheet visible={visible} onClose={onClose} title={t("network.person.more")} closeLabel={t("common.close")} testID="ns-detail-menu"><NsDetailSheetObject person={person} sub={person.sub} /><View style={s.list}>{items.map(item => <UiPressable key={item.key} accessibilityRole="menuitem" accessibilityLabel={item.label} onPress={() => onPick(item.key as NsContactMenuKey)} style={s.row}><View style={s.icon}><NsDetailIcon name={item.icon as "pen"} size={18} color={c.ink2} /></View><NsText maxFontSizeMultiplier={1} style={s.text}>{item.label}</NsText></UiPressable>)}</View></NsSheet>;
}
const useStyles = createNsStyles(c => StyleSheet.create({ list: { marginTop: -4 }, row: { height: 48, paddingHorizontal: 12, flexDirection: "row", gap: 10, alignItems: "center" }, icon: { width: 36, alignItems: "flex-start" }, text: { flex: 1, color: c.ink, fontSize: 14, lineHeight: 20 } }));
