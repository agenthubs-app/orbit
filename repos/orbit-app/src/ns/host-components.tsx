import { BlurView } from "expo-blur";
import { useState, type ReactNode } from "react";
import { Image, Platform, ScrollView, StyleSheet, View, type DimensionValue, type NativeScrollEvent, type NativeSyntheticEvent, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon, type IconName, type IconSize } from "../components/ui/Icon";
import Svg, { Path } from "../components/ui/svg";
import { UiPressable } from "../components/ui/Pressable";
import { NsNavBar, NS_STACK_HEADER_HEIGHT } from "./NsStackScreen";
import { NsText, useNsFontsReady } from "./NsText";
import { NsCard } from "./components";
import { createNsStyles } from "./theme";

export type HostIconName = IconName | "building";

export function HostIcon({ name, size, color, strokeWidth = 1.7 }: {
  name: HostIconName; size: number; color: string; strokeWidth?: number;
}) {
  if (name !== "building") return <Icon name={name} size={size as IconSize} color={color} strokeWidth={strokeWidth} />;
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color}
    strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" accessibilityElementsHidden>
    <Path d="M5 20.5V5a1.5 1.5 0 0 1 1.5-1.5h7A1.5 1.5 0 0 1 15 5v15.5M15 9.5h3.5A1.5 1.5 0 0 1 20 11v9.5M3.5 20.5h17M8.5 7.5h3M8.5 11h3M8.5 14.5h3" />
  </Svg>;
}

type HostTextKind = "title" | "strong" | "body" | "meta" | "small" | "sub" | "compact";

export function HostText({ children, kind = "body", lines, style, lineBreakStrategyIOS }: {
  children: ReactNode; kind?: HostTextKind; lines?: number | undefined; style?: StyleProp<TextStyle>; lineBreakStrategyIOS?: TextProps["lineBreakStrategyIOS"];
}) {
  const { s } = useStyles();
  return <NsText maxFontSizeMultiplier={1} numberOfLines={lines} lineBreakStrategyIOS={lineBreakStrategyIOS} style={[s[kind], style]}>{children}</NsText>;
}

export function HostPage({ nav, children, footer, offset = 0, onEndReached, testID, scrollEnabled = true, bottomPadding = 112 }: {
  nav: { backLabel: string; onBack: () => void }; children: ReactNode;
  footer?: ReactNode; offset?: number; onEndReached?: () => void; testID?: string; scrollEnabled?: boolean; bottomPadding?: number;
}) {
  const { c, dark, s } = useStyles();
  const { top } = useSafeAreaInsets();
  const ready = useNsFontsReady();
  const [scrolled, setScrolled] = useState(offset > 0);
  const headerBottom = top + NS_STACK_HEADER_HEIGHT;
  const onScroll = ({ nativeEvent: { contentOffset, contentSize, layoutMeasurement } }: NativeSyntheticEvent<NativeScrollEvent>) => {
    setScrolled(contentOffset.y > 0);
    if (contentOffset.y + layoutMeasurement.height >= contentSize.height - 320) onEndReached?.();
  };
  return <View testID={testID} style={s.root}>
    {ready ? <>
      <ScrollView scrollEnabled={scrollEnabled} onScroll={onScroll} scrollEventThrottle={16}
        contentInsetAdjustmentBehavior="never" keyboardDismissMode="interactive" keyboardShouldPersistTaps="handled"
        contentContainerStyle={[s.content, { paddingTop: headerBottom + 8, paddingBottom: bottomPadding }]}
        {...(offset > 0 ? { contentOffset: { x: 0, y: offset } } : {})}>
        {children}
      </ScrollView>
      <View pointerEvents="box-none" style={[s.nav, { paddingTop: top + 8 }]}>
        {scrolled ? <View pointerEvents="none" style={[StyleSheet.absoluteFill, s.navShadow]}>
          {Platform.OS !== "web" ? <BlurView intensity={30} tint={dark ? "dark" : "light"} style={StyleSheet.absoluteFill} /> : null}
          <View style={[StyleSheet.absoluteFill, { backgroundColor: c.topBarBg }]} />
        </View> : null}
        <NsNavBar {...nav} />
      </View>
      {footer}
    </> : null}
  </View>;
}

export function HostTitle({ title, children }: { title: string; children?: ReactNode }) {
  const { s } = useStyles();
  return <View style={s.titleRow}><HostText kind="title">{title}</HostText>{children}</View>;
}

export function HostSection({ title, detail, attached = false, children }: {
  title: string; detail?: string; attached?: boolean; children?: ReactNode;
}) {
  const { s } = useStyles();
  return <View style={[s.section, detail ? s.sectionDetail : null, children ? s.sectionWithChild : null]}>
    <HostText kind="strong">{title}</HostText>
    {children}
    {detail ? <>{attached ? null : <View style={s.grow} />}<HostText kind="meta" style={s.sectionMeta} lines={1}>{detail}</HostText></> : null}
  </View>;
}

export function HostCard({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { s } = useStyles();
  return <NsCard style={[s.card, style]}>{children}</NsCard>;
}

export function HostButton({ label, onPress, icon, size = 24, primary = false, bordered = false, raised = false, style }: {
  label: string; onPress?: (() => void) | undefined; icon?: IconName; size?: 24 | 36 | 40 | 44;
  primary?: boolean; bordered?: boolean; raised?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const { c, s, dark } = useStyles();
  return <UiPressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
    style={[s.button, size > 24 && s.buttonLarge, size > 24 && primary && s.primaryLarge, size === 44 && s.button44, { height: size },
      primary ? s.primary : bordered ? s.outlined : s.secondary, primary && raised && s.primaryRaised, style]} hitSlop={size === 24 ? 6 : undefined}>
    {icon ? <Icon name={icon} size={12} color={primary ? "#ffffff" : c.ink} /> : null}
    <HostText kind={size === 24 ? "compact" : "strong"} lines={1}
      style={primary ? s.white : bordered && dark ? { color: c.ink } : undefined}>{label}</HostText>
  </UiPressable>;
}

export function HostThumb({ uri, small = false }: { uri: string | null; small?: boolean }) {
  const { c, s } = useStyles();
  return <View style={[s.thumb, small && s.thumbSmall]}>
    {uri ? <Image source={{ uri }} resizeMode="cover" style={StyleSheet.absoluteFill} /> : <Icon name="image" size={16} color={c.ink2} />}
  </View>;
}

export function HostActionRow({ icon, title, subtitle, label, onPress, accent = false }: {
  icon: IconName; title: string; subtitle?: string | undefined; label: string; onPress?: (() => void) | undefined; accent?: boolean;
}) {
  const { c, s, dark } = useStyles();
  return <View style={s.actionRow}>
    <View style={[s.actionIcon, accent && s.actionIconAccent]}>
      <Icon name={icon} size={15 as IconSize} color={accent ? (dark ? c.acc : c.accInk) : c.ink2} />
    </View>
    <View style={s.actionCopy}><HostText kind="strong">{title}</HostText>
      {subtitle ? <HostText kind="sub">{subtitle}</HostText> : null}</View>
    <HostButton label={label} onPress={onPress} />
  </View>;
}

export function HostBone({ width, height = 12 }: { width: DimensionValue; height?: number }) {
  const { s } = useStyles();
  return <View style={[s.bone, { width, height, borderRadius: height === 32 ? 16 : height === 40 ? 10 : 6 }]} />;
}

export function HostSkeletonRow({ first = "72%", second = "46%", trailing = false }: {
  first?: DimensionValue; second?: DimensionValue; trailing?: boolean;
}) {
  const { s } = useStyles();
  return <View style={s.bonesRow} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <HostBone width={32} height={32} />
    <View style={s.bonesText}><HostBone width={first} /><HostBone width={second} /></View>
    {trailing ? <HostBone width={48} /> : <View style={s.bonesEnd} />}
  </View>;
}

const useStyles = createNsStyles((c, dark) => StyleSheet.create({
  root: { flex: 1, backgroundColor: c.pg },
  content: { paddingHorizontal: 14, gap: 10 },
  nav: { position: "absolute", top: 0, left: 0, right: 0, paddingLeft: 10, paddingRight: 8 },
  navShadow: { boxShadow: `0 1px 0 0 ${c.line}` },
  titleRow: { minHeight: 44, paddingHorizontal: 14, flexDirection: "row", alignItems: "center", gap: 8 },
  title: { color: c.ink, fontSize: 22, lineHeight: 28, fontWeight: "600" },
  strong: { color: c.ink, fontSize: 14, lineHeight: 20, fontWeight: "600" },
  body: { color: c.ink, fontSize: 14, lineHeight: 20 },
  meta: { color: c.ink2, fontSize: 12, lineHeight: 20 },
  small: { color: c.ink2, fontSize: 12, lineHeight: 16 },
  sub: { color: c.ink2, fontSize: 12, lineHeight: 18 },
  compact: { color: c.ink, fontSize: 12, lineHeight: 16, fontWeight: "600" },
  white: { color: "#ffffff" },
  section: { marginHorizontal: 2, marginTop: 4, marginBottom: -4, paddingHorizontal: 12, flexDirection: "row", alignItems: "baseline", gap: 8 },
  sectionDetail: { minHeight: 21 },
  sectionWithChild: { minHeight: 21.5 + 1 / 3 },
  sectionMeta: { flexShrink: 1 },
  grow: { flex: 1 },
  card: { paddingVertical: 12, paddingHorizontal: 14 },
  button: { flexDirection: "row", alignItems: "center", justifyContent: "center", paddingHorizontal: 8, gap: 4, borderRadius: 6 },
  buttonLarge: { gap: 6, paddingHorizontal: 12, borderRadius: 10 },
  primaryLarge: { paddingHorizontal: 14 },
  button44: { paddingHorizontal: 16, borderRadius: 12 },
  primary: { backgroundColor: c.acc },
  primaryRaised: { boxShadow: c.primaryShadow },
  secondary: { backgroundColor: c.ctlBg, boxShadow: c.liftSm },
  outlined: { backgroundColor: dark ? "transparent" : c.card, boxShadow: `inset 0 0 0 1px ${dark ? "rgba(255,255,255,0.18)" : c.line}` },
  thumb: { width: 44, height: 44, flexShrink: 0, borderRadius: 10, backgroundColor: c.well, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  thumbSmall: { width: 36, height: 36, borderRadius: 8 },
  actionRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 8 },
  actionIcon: { width: 32, height: 32, borderRadius: 16, backgroundColor: c.well, alignItems: "center", justifyContent: "center" },
  actionIconAccent: { backgroundColor: c.accSoft },
  actionCopy: { flex: 1, gap: 1 },
  bone: { backgroundColor: c.well },
  bonesRow: { height: 52, flexDirection: "row", alignItems: "center", gap: 10 },
  bonesText: { flex: 1, gap: 6 },
  bonesEnd: { width: 48 },
}));
