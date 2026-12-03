import type { ReactNode } from "react";
import { Pressable, ScrollView, View, type StyleProp, type TextProps, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon, type IconName, type IconSize } from "../components/ui/Icon";
import { NsText, useNsFontsReady } from "./NsText";
import { NsCard } from "./components";
import { NsButtonRow } from "./controls";
import { createNsStyles } from "./theme";

export function PageText({ size = 14, line = 20, strong, tone = "ink", style, ...props }: TextProps & {
  size?: number; line?: number; strong?: boolean; tone?: "ink" | "ink2" | "accInk" | "acc" | "white";
}) {
  const { c } = useStyles();
  return <NsText lineBreakStrategyIOS="none" maxFontSizeMultiplier={1.35} {...props} style={[{ fontSize: size, lineHeight: line, color: tone === "white" ? "#fff" : c[tone], fontWeight: strong ? "600" : "400" }, style]} />;
}

export function PageCard({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { s } = useStyles();
  return <NsCard style={[s.pageCard, style]}>{children}</NsCard>;
}

export function PageFrame({ children, footer, floating, y = 0, scrollEnabled = true, bottom = 112, testID }: {
  children: ReactNode; footer?: ReactNode; floating?: ReactNode; y?: number; scrollEnabled?: boolean; bottom?: number; testID?: string;
}) {
  const { s } = useStyles();
  const { top } = useSafeAreaInsets();
  const ready = useNsFontsReady();
  return <View testID={testID} style={s.root}>
    {ready ? <>
      <ScrollView contentInsetAdjustmentBehavior="never" scrollEnabled={scrollEnabled}
        {...(y ? { contentOffset: { x: 0, y } } : {})}
        contentContainerStyle={{ paddingTop: top + 8, paddingHorizontal: 14, paddingBottom: bottom, gap: 10 }}
        keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">
        {children}
      </ScrollView>
      {footer}
      {floating}
    </> : null}
  </View>;
}

export function PageButton({ label, onPress, primary, icon, height = 40, width, disabled, lifted }: {
  label: string; onPress: () => void; primary?: boolean; icon?: IconName; height?: number; width?: number; disabled?: boolean; lifted?: boolean;
}) {
  const { s, c } = useStyles();
  const tiny = height === 24;
  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [
      s.button, primary ? s.primary : s.secondary, lifted && (primary ? s.liftedPrimary : s.lifted),
      { height, paddingHorizontal: tiny ? 8 : primary ? 14 : 12, gap: tiny ? 4 : 6 },
      tiny && s.tiny, width !== undefined && { width }, (pressed || disabled) && { opacity: 0.55 },
    ]}>
    {icon ? <Icon name={icon} size={(tiny ? 12 : 15) as IconSize} color={primary ? "#fff" : c.ink} /> : null}
    <PageText strong size={tiny ? 12 : 14} tone={primary ? "white" : "ink"} numberOfLines={1} style={s.label}>{label}</PageText>
  </Pressable>;
}

export function StatusCard({ icon, title, detail, muted = true, children, actions }: {
  icon: IconName; title: string; detail: string; muted?: boolean; children?: ReactNode; actions?: ReactNode;
}) {
  const { s, c, dark } = useStyles();
  return <PageCard>
    <View style={s.status}>
      <View style={[s.statusIcon, !muted && { backgroundColor: c.acc }]}>
        <Icon name={icon} size={24} strokeWidth={2.6} color={muted ? c.ink2 : dark ? c.pg : "#fff"} />
      </View>
      <PageText accessibilityRole="header" size={18} line={26} strong style={s.center}>{title}</PageText>
      <PageText tone="ink2" size={12} line={18} style={s.detail}>{detail}</PageText>
      {children}
      <View style={s.actions}>{actions}</View>
    </View>
  </PageCard>;
}

export function SectionLabel({ title, end, spread, style }: { title: string; end?: string; spread?: boolean; style?: StyleProp<ViewStyle> }) {
  const { s } = useStyles();
  return <View style={[s.section, style]}>
    <PageText accessibilityRole="header" strong>{title}</PageText>
    {spread ? <View style={s.grow} /> : null}
    {end ? <PageText size={12} tone="ink2" style={{ marginTop: 1 }}>{end}</PageText> : null}
  </View>;
}

const useStyles = createNsStyles((c, dark) => ({
  pageCard: { paddingHorizontal: 14, paddingVertical: 12 },
  root: { flex: 1, backgroundColor: c.pg },
  button: { flexDirection: "row" as const, alignItems: "center" as const, justifyContent: "center" as const, borderRadius: 10 },
  label: { flexShrink: 1 },
  tiny: { borderRadius: 6 },
  primary: { backgroundColor: c.acc },
  secondary: { backgroundColor: dark ? "transparent" : c.card, boxShadow: `inset 0 0 0 1px ${dark ? "#ffffff2e" : c.line}` },
  lifted: { backgroundColor: c.ctlBg, boxShadow: c.liftSm },
  liftedPrimary: { boxShadow: c.primaryShadow },
  status: { alignItems: "center" as const, paddingHorizontal: 8, paddingTop: 18, paddingBottom: 8 },
  statusIcon: { width: 52, height: 52, borderRadius: 26, backgroundColor: c.well, alignItems: "center" as const, justifyContent: "center" as const, marginBottom: 10 },
  center: { textAlign: "center" as const },
  detail: { textAlign: "center" as const, maxWidth: 300, marginTop: 6 },
  actions: { alignSelf: "stretch" as const, marginTop: 18 },
  section: { flexDirection: "row" as const, alignItems: "flex-start" as const, gap: 8, paddingHorizontal: 14, marginTop: 4, marginBottom: -4 },
  grow: { flex: 1 },
}));

export function PageEmpty({ icon, title, detail }: { icon: IconName; title: string; detail: string }) {
  const { c } = useStyles();
  return <View style={{ alignItems: "center", gap: 4, paddingTop: 16, paddingHorizontal: 8, paddingBottom: 12 }}>
    <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.well, alignItems: "center", justifyContent: "center", marginBottom: 6 }}>
      <Icon name={icon} size={20} color={c.ink2} />
    </View>
    <PageText strong style={{ textAlign: "center" }}>{title}</PageText>
    <PageText size={12} line={18} tone="ink2" style={{ textAlign: "center", maxWidth: 300 }}>{detail}</PageText>
  </View>;
}

export function PageButtonRow({ children, top = 0 }: { children: ReactNode; top?: number }) {
  return <View style={{ marginTop: top - 16 }}><NsButtonRow>{children}</NsButtonRow></View>;
}
