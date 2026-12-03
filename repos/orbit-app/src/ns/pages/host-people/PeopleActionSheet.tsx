import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import type { IconName } from "../../../components/ui/Icon";
import { UiPressable } from "../../../components/ui/Pressable";
import { NsSheetFrame } from "../../controls";
import { HostIcon } from "../../host-components";
import { createNsStyles } from "../../theme";
import { OpsText } from "../host-console/OperationsParts";

export function PeopleActionSheet({ title, subtitle, children, close, closeLabel, testID }: {
  title: string; subtitle?: string | undefined; children: ReactNode; close: () => void; closeLabel: string; testID?: string;
}) {
  const { s, c } = useStyles();
  return <NsSheetFrame visible title={title} closeLabel={closeLabel} onClose={close} {...(testID ? { testID } : {})}>
    <View style={s.body}>
      <View style={s.heading}>
        <OpsText kind="strong" style={s.title}>{title}</OpsText>
        <UiPressable accessibilityRole="button" accessibilityLabel={closeLabel} onPress={close} style={s.close}>
          <HostIcon name="x" color={c.ink2} size={13} />
        </UiPressable>
      </View>
      {subtitle ? <OpsText kind="small" style={s.subtitle}>{subtitle}</OpsText> : null}
      {children}
    </View>
  </NsSheetFrame>;
}

export function PeopleSheetRow({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const { s, c } = useStyles();
  return <UiPressable style={s.menuRow} accessibilityRole="button" onPress={onPress}>
    <View style={s.menuIcon}><HostIcon name={icon} size={18} color={c.ink2} /></View>
    <OpsText>{label}</OpsText>
  </UiPressable>;
}

const useStyles = createNsStyles((c, dark) => StyleSheet.create({
  body: { gap: 12 },
  heading: { minHeight: 24, flexDirection: "row", alignItems: "center", gap: 8 },
  title: { flex: 1, fontSize: 18, lineHeight: 20 },
  close: { width: 24, height: 24, borderRadius: 6, alignItems: "center", justifyContent: "center",
    backgroundColor: dark ? c.well : c.card, boxShadow: dark ? undefined : `inset 0 0 0 1px ${c.line}` },
  subtitle: { paddingHorizontal: 12 },
  menuRow: { height: 48, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", gap: 10 },
  menuIcon: { width: 36, alignItems: "center" },
}));
