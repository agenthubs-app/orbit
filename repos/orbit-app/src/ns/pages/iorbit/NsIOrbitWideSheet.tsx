import type { ReactNode } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Icon, type IconSize } from "../../../components/ui/Icon";
import { UiPressable } from "../../../components/ui/Pressable";
import { NsButtonRow, NsSheetFrame } from "../../controls";
import { NsText } from "../../NsText";
import { createNsStyles } from "../../theme";

export function NsIOrbitWideSheet({ title, subtitle, closeLabel, onClose, children, footer, testID }: {
  title: string;
  subtitle?: string | undefined;
  closeLabel: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  testID?: string | undefined;
}) {
  const { s, c } = useStyles();
  return <NsSheetFrame visible title={title} onClose={onClose} closeLabel={closeLabel} {...(testID ? { testID } : {})}>
    <View style={[s.head, !subtitle && s.headSolo]}>
      <View style={s.headText}>
        <NsText accessibilityRole="header" maxFontSizeMultiplier={1} style={[s.title, !subtitle && s.titleSolo]}>{title}</NsText>
        {subtitle ? <NsText maxFontSizeMultiplier={1} style={s.subtitle}>{subtitle}</NsText> : null}
      </View>
      <UiPressable accessibilityRole="button" accessibilityLabel={closeLabel} onPress={onClose} hitSlop={8} style={s.close}>
        <Icon name="x" size={13 as IconSize} color={c.ink2} />
      </UiPressable>
    </View>
    <ScrollView style={s.scroll} contentContainerStyle={s.body} bounces={false} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
    {footer ? <NsButtonRow>{footer}</NsButtonRow> : null}
  </NsSheetFrame>;
}

const useStyles = createNsStyles((c, dark) => StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", gap: 8, height: 44 },
  headSolo: { height: 24 },
  headText: { flex: 1, gap: 2 },
  title: { color: c.ink, fontSize: 18, lineHeight: 24, fontWeight: "600" },
  titleSolo: { lineHeight: 20 },
  subtitle: { color: c.ink2, fontSize: 12, lineHeight: 18 },
  close: { width: 24, height: 24, borderRadius: 6, alignItems: "center", justifyContent: "center", backgroundColor: dark ? c.well : c.card, ...(dark ? {} : { boxShadow: `inset 0 0 0 1px ${c.line}` }) },
  scroll: { marginHorizontal: -16 },
  body: { paddingHorizontal: 16, paddingTop: 12, gap: 12 },
}));
