import { useMemo, useState, type ReactNode } from "react";
import { Image, PanResponder, ScrollView, StyleSheet, View } from "react-native";

import { Icon, type IconSize } from "../../../components/ui/Icon";
import { UiPressable } from "../../../components/ui/Pressable";
import type { OrbitLanguage } from "../../../api/contract/language";
import { NsText } from "../../NsText";
import { NsButton, NsSheetFrame } from "../../controls";
import { createNsStyles } from "../../theme";
import { adCopy } from "./ns-app-diff-model";

interface RowAction { label: string; onPress: () => void }

export interface NsOfflineScanDetail {
  id: string;
  title: string;
  sub: string;
  status?: string | undefined;
  uri?: string | undefined;
  action?: RowAction | undefined;
  remove?: RowAction | undefined;
}

function SwipeDelete({ remove, children }: { remove: RowAction; children: ReactNode }) {
  const { s } = useStyles();
  const [revealed, setRevealed] = useState(false);
  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 12 && Math.abs(g.dx) > 2 * Math.abs(g.dy),
    onPanResponderRelease: (_, g) => {
      if (g.dx < -24) setRevealed(true);
      else if (g.dx > 24) setRevealed(false);
    },
  }), []);
  return (
    <View {...pan.panHandlers}>
      {children}
      {revealed ? <UiPressable accessibilityRole="button" accessibilityLabel={remove.label} onPress={remove.onPress} style={s.delete}>
        <NsText style={s.deleteText}>{remove.label}</NsText>
      </UiPressable> : null}
    </View>
  );
}

function OfflineScanDetailRow({ row, inSheet = false }: { row: NsOfflineScanDetail; inSheet?: boolean }) {
  const { s } = useStyles();
  const contents = (
    <View style={[s.row, inSheet && s.sheetRow]} testID={`ns-offline-card-${row.id}`}
      {...(row.remove ? {
        accessible: true,
        accessibilityLabel: [row.title, row.sub, row.status].filter(Boolean).join(" · "),
        accessibilityActions: [{ name: "delete", label: row.remove.label }, ...(row.action ? [{ name: "activate", label: row.action.label }] : [])],
        onAccessibilityAction: (event: { nativeEvent: { actionName: string } }) => {
          if (event.nativeEvent.actionName === "delete") row.remove?.onPress();
          if (event.nativeEvent.actionName === "activate") row.action?.onPress();
        },
      } : {})}>
      <View style={s.thumb}>
        {row.uri ? <Image source={{ uri: row.uri }} style={StyleSheet.absoluteFill} /> : null}
      </View>
      <View style={s.message}>
        <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.title}>{row.title}</NsText>
        <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.sub}>{row.sub}</NsText>
      </View>
      {row.action ? <UiPressable accessibilityRole="button" accessibilityLabel={row.action.label} onPress={row.action.onPress} style={s.action}>
        <NsText maxFontSizeMultiplier={1} style={s.actionText}>{row.action.label}</NsText>
      </UiPressable> : row.status ? <NsText maxFontSizeMultiplier={1} style={s.sub}>{row.status}</NsText> : null}
    </View>
  );
  return row.remove ? <SwipeDelete remove={row.remove}>{contents}</SwipeDelete> : contents;
}

export function NsOfflineScanFailureRow({ row }: { row: NsOfflineScanDetail }) {
  return <OfflineScanDetailRow row={row} />;
}

export function NsOfflineScanSheet({ visible, rows, language, onClose }: {
  visible: boolean;
  rows: readonly NsOfflineScanDetail[];
  language: OrbitLanguage;
  onClose: () => void;
}) {
  const { s, c } = useStyles();
  const title = adCopy(language, "offlineQueueTitle");
  const close = adCopy(language, "close");
  return (
    <NsSheetFrame visible={visible} title={title} closeLabel={close} onClose={onClose}
      overlayColor="rgba(21, 16, 29, 0.38)" testID="ns-offline-scan-sheet">
      <View style={s.head}>
        <View style={s.message}>
          <NsText accessibilityRole="header" maxFontSizeMultiplier={1} style={s.heading}>{title}</NsText>
          <NsText maxFontSizeMultiplier={1} style={s.subtitle}>{adCopy(language, "offlineQueueCount", { n: rows.length })}</NsText>
        </View>
        <UiPressable accessibilityRole="button" accessibilityLabel={close} onPress={onClose} hitSlop={8} style={s.close}>
          <Icon name="x" size={13 as IconSize} color={c.ink2} />
        </UiPressable>
      </View>
      <ScrollView bounces={false} style={s.body} keyboardShouldPersistTaps="handled">
        {rows.map((row) => <OfflineScanDetailRow inSheet key={row.id} row={row} />)}
      </ScrollView>
      <View style={s.footer}><NsButton label={close} onPress={onClose} /></View>
    </NsSheetFrame>
  );
}

const useStyles = createNsStyles((c, dark) => StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", gap: 8, height: 44 },
  heading: { color: c.ink, fontSize: 18, lineHeight: 24, fontWeight: "600" },
  subtitle: { color: c.ink2, fontSize: 12, lineHeight: 18 },
  close: { width: 24, height: 24, borderRadius: 6, alignItems: "center", justifyContent: "center", backgroundColor: dark ? c.well : c.card, ...(dark ? {} : { boxShadow: `inset 0 0 0 1px ${c.line}` }) },
  body: { marginTop: 12, flexGrow: 0 },
  footer: { marginTop: 24 },
  row: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 60, paddingVertical: 9 },
  sheetRow: { minHeight: 58, paddingVertical: 8 },
  thumb: { width: 44, height: 44, marginVertical: -2, borderRadius: 10, overflow: "hidden", experimental_backgroundImage: "linear-gradient(135deg, #f4f1ec, #ddd6cb)" },
  message: { flex: 1, minWidth: 0, gap: 2 },
  title: { color: c.ink, fontSize: 14, lineHeight: 20, fontWeight: "600" },
  sub: { color: c.ink2, fontSize: 12, lineHeight: 20 },
  action: { minHeight: 24, borderRadius: 6, paddingHorizontal: 8, alignItems: "center", justifyContent: "center", backgroundColor: dark ? "#202024" : "#e4e9fb", ...(dark ? { boxShadow: "0 0 0 1px rgba(255, 255, 255, 0.12)" } : {}) },
  actionText: { color: dark ? "#6a7bdf" : c.accInk, fontSize: 12, lineHeight: 20, fontWeight: "600" },
  delete: { position: "absolute", top: 0, bottom: 0, right: 0, paddingHorizontal: 16, justifyContent: "center", backgroundColor: "#d1303b", borderRadius: 6 },
  deleteText: { color: "#ffffff", fontSize: 12, lineHeight: 20, fontWeight: "600" },
}));
