import type { ReactNode } from "react";
import { ScrollView, StyleSheet, View } from "react-native";

import { UiPressable } from "../../../components/ui/Pressable";
import { NsButtonRow, NsSheetFrame } from "../../controls";
import { NsText } from "../../NsText";
import { HostIcon } from "../../host-components";
import { useNsTheme } from "../../theme";
import { OpsText } from "./OperationsParts";

export function OperationsSheet({ title, subtitle, closeLabel, onClose, children, footer, testID, closeWidth }: {
  title: string; subtitle?: string | undefined; closeLabel: string; onClose: () => void;
  children: ReactNode; footer?: ReactNode; testID?: string; closeWidth?: number;
}) {
  const { c, dark } = useNsTheme();
  return <NsSheetFrame visible title={title} closeLabel={closeLabel} onClose={onClose} {...(testID ? { testID } : {})}>
    <View style={styles.heading}>
      <NsText lineBreakStrategyIOS="none" maxFontSizeMultiplier={1} style={[styles.title, { color: c.ink }]}>{title}</NsText>
      <UiPressable accessibilityRole="button" accessibilityLabel={closeLabel} onPress={onClose} hitSlop={4} style={[styles.close,
        { width: closeWidth ?? 24, backgroundColor: dark ? c.well : c.card, boxShadow: dark ? undefined : `inset 0 0 0 1px ${c.line}` }]}>
        <HostIcon name="x" color={c.ink2} size={13} />
      </UiPressable>
    </View>
    <ScrollView bounces={false} style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {subtitle ? <OpsText kind="small" style={styles.subtitle}>{subtitle}</OpsText> : null}
      {children}
    </ScrollView>
    {footer ? <View style={{ marginTop: -4 }}><NsButtonRow>{footer}</NsButtonRow></View> : null}
  </NsSheetFrame>;
}

export function OperationsSheetButton({ label, primary, disabled, onPress, width, testID }: {
  label: string; primary?: boolean; disabled?: boolean; onPress: () => void; width?: number; testID?: string;
}) {
  const { c, dark } = useNsTheme();
  return <UiPressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: Boolean(disabled) }}
    onPress={onPress} disabled={disabled} testID={testID} style={[styles.button, {
      width, backgroundColor: primary ? c.acc : dark ? "transparent" : c.card,
      paddingHorizontal: primary ? 14 : 12,
      boxShadow: primary ? undefined : `inset 0 0 0 1px ${dark ? "rgba(255,255,255,0.18)" : c.line}`,
    }, disabled && { opacity: 0.45 }]}>
    <OpsText kind="strong" style={primary ? { color: "#ffffff" } : undefined}>{label}</OpsText>
  </UiPressable>;
}

const styles = StyleSheet.create({
  heading: { flexDirection: "row", alignItems: "center", minHeight: 24, gap: 16 },
  title: { flex: 1, fontSize: 18, lineHeight: 20, fontWeight: "600" },
  close: { width: 24, height: 24, borderRadius: 6, alignItems: "center", justifyContent: "center" },
  scroll: { flexGrow: 0, flexShrink: 1 },
  content: { gap: 12, paddingTop: 12 },
  subtitle: { paddingHorizontal: 12 },
  button: { height: 36, marginTop: 4, borderRadius: 10, alignItems: "center", justifyContent: "center" },
});
