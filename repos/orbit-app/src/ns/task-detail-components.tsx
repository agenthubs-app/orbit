// task-detail-mobile.html boards 14/15. Values from ns-dump, not estimated.
import { BlurView } from "expo-blur";
import { useState, type ReactElement, type ReactNode } from "react";
import { Platform, ScrollView, StyleSheet, View, type RefreshControlProps } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon, type IconName, type IconSize } from "../components/ui/Icon";
import { UiPressable } from "../components/ui/Pressable";
import { NsHuman, nsAvatarPick } from "./human";
import { NsTag } from "./components";
import { NsContextNav } from "./iorbit-components";
import { NsText, useNsFontsReady } from "./NsText";
import { NS_STACK_HEADER_HEIGHT } from "./NsStackScreen";
import { createNsStyles } from "./theme";
import { nsSize } from "./tokens";
import type { NsTaskDetailData } from "./pages/task-detail/ns-task-detail-model";

export function NsTaskDetailFrame({ backLabel, backIcon, title, sub, onBack, children, bar, initialOffset = 0, refreshControl, titleOffsetX, button }: {
  backLabel: string; backIcon?: ReactNode; title: string; sub: string; titleOffsetX?: number; onBack: () => void; children: ReactNode; bar?: ReactNode; initialOffset?: number; refreshControl?: ReactElement<RefreshControlProps> | undefined;
  button?: Parameters<typeof NsContextNav>[0]["button"];
}) {
  const { s, c, dark } = useStyles();
  const insets = useSafeAreaInsets();
  const fontsReady = useNsFontsReady();
  const [scrolled, setScrolled] = useState(initialOffset > 0);
  const headerBottom = insets.top + NS_STACK_HEADER_HEIGHT;
  if (!fontsReady) return <View testID="ns-task-detail" style={s.root} />;
  return <View testID="ns-task-detail" style={s.root}>
    <ScrollView refreshControl={refreshControl} onScroll={event => setScrolled(event.nativeEvent.contentOffset.y > 0)} scrollEventThrottle={16}
      {...(initialOffset > 0 ? { contentOffset: { x: 0, y: initialOffset } } : {})}
      contentContainerStyle={[s.content, { paddingTop: headerBottom - 2 + nsSize.gap }]} keyboardDismissMode="interactive" keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
    <View pointerEvents="box-none" style={[s.header, { height: headerBottom, paddingTop: insets.top + nsSize.top }]}>
      {scrolled ? <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {Platform.OS === "web" ? null : <BlurView intensity={30} tint={dark ? "dark" : "light"} style={StyleSheet.absoluteFill} />}
        <View style={[StyleSheet.absoluteFill, { backgroundColor: c.topBarBg, boxShadow: `0 1px 0 0 ${c.line}` }]} />
      </View> : null}
      <NsContextNav title={title} sub={sub} titleOffsetX={titleOffsetX} back={{ label: backLabel, onPress: onBack, icon: backIcon }} button={button} />
    </View>
    {bar ? <View style={[s.bar, { paddingBottom: Math.max(26, insets.bottom + 8) }]}>{bar}</View> : null}
  </View>;
}

export function NsTaskObject({ initial, seed, title, sub, tag, onPress }: { initial: string; seed?: string | undefined; title: string; sub: string | null; tag?: string | null; onPress?: () => void }) {
  const { s } = useStyles();
  const [i, b] = nsAvatarPick(initial, seed, false);
  const body = <><View style={s.avatar}><View style={[StyleSheet.absoluteFill, s.avatarRing]} /><NsHuman i={i} b={b} size={36} /></View><View style={s.objMain}>
    <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.b14}>{title}</NsText>
    {sub ? <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.objSub}>{sub}</NsText> : null}
  </View>{tag ? <NsTag label={tag} tone="todo" /> : null}</>;
  return onPress ? <UiPressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={({ pressed }) => [s.obj, pressed && s.pressed]}>{body}</UiPressable> : <View style={s.obj}>{body}</View>;
}

export function NsTaskKeyValue({ label, children, action }: { label: string; children: ReactNode; action?: ReactNode }) {
  const { s } = useStyles();
  return <View style={s.kv}><NsText maxFontSizeMultiplier={1} style={s.kvLabel}>{label}</NsText><View style={s.kvValue}>{typeof children === "string" ? <NsText maxFontSizeMultiplier={1} style={s.p14}>{children}</NsText> : children}</View>{action}</View>;
}
export function NsTaskDue({ text, overdue }: { text: string; overdue: string | null }) {
  const { s } = useStyles();
  return <View style={[s.due, overdue ? s.dueWithStatus : null]}><NsText maxFontSizeMultiplier={1} style={s.p14}>{text}</NsText>{overdue ? <View style={s.status}><View style={s.dot} /><NsText maxFontSizeMultiplier={1} style={s.statusText}>{overdue}</NsText></View> : null}</View>;
}
export function NsTaskNotes({ label, text }: { label: string; text: string }) {
  const { s } = useStyles();
  return <View style={s.field}><NsText maxFontSizeMultiplier={1} style={s.fieldLabel}>{label}</NsText><View style={s.notes}><NsText maxFontSizeMultiplier={1} lineBreakStrategyIOS="none" style={s.notesText}>{text}</NsText></View></View>;
}
export function NsTaskSectionHead({ title, list = false }: { title: string; list?: boolean }) {
  const { s } = useStyles();
  return <View style={[s.ch, list && s.chList]}><NsText accessibilityRole="header" maxFontSizeMultiplier={1} style={[s.b14, s.sectionTitle]}>{title}</NsText></View>;
}
export function NsTaskSource({ source, onPress }: { source: NonNullable<NsTaskDetailData["source"]>; onPress?: () => void }) {
  const { s, c } = useStyles();
  return <UiPressable accessibilityRole="button" accessibilityLabel={source.title} onPress={onPress} style={({ pressed }) => [s.sourceRow, pressed && s.pressed]}>
    <View style={s.sourceIcon}><Icon name="note" size={15} color={c.ink2} /></View>
    <View style={s.sourceMain}><NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.b14}>{source.title}</NsText><NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.sourceSub}>{source.excerpt}</NsText></View>
    <NsText maxFontSizeMultiplier={1} style={s.sourceDate}>{source.date}</NsText>
  </UiPressable>;
}
export function NsTaskHistory({ entries }: { entries: NsTaskDetailData["history"] }) {
  const { s, c, dark } = useStyles();
  return <View style={s.timeline}><View style={s.timelineLine} />{entries.map((h, index) => <View key={h.id} style={s.historyRow}>
    <View style={[s.historyIcon, index === 0 && s.historyIconOn]}><Icon name={h.icon} size={14 as IconSize} color={index === 0 ? dark ? c.acc : c.accInk : c.ink2} /></View>
    <View style={s.historyMain}><NsText maxFontSizeMultiplier={1} style={s.b14}>{h.label}</NsText>{h.sub ? <NsText maxFontSizeMultiplier={1} style={s.historySub}>{h.sub}</NsText> : null}</View>
    <NsText maxFontSizeMultiplier={1} style={s.historyDate}>{h.date}</NsText>
  </View>)}</View>;
}
export function NsTaskDetailButton({ label, primary = false, onPress, disabled = false, width, icon, height = 40, testID }: {
  label: string; primary?: boolean; onPress: () => void; disabled?: boolean; width?: number; icon?: IconName; height?: number; testID?: string;
}) {
  const { s, c } = useStyles();
  return <UiPressable testID={testID} accessibilityRole="button" accessibilityLabel={label} disabled={disabled} accessibilityState={{ disabled }} hitSlop={4} onPress={onPress}
    style={({ pressed }) => [s.btn, primary ? s.btnP : s.btnS, { height }, width !== undefined && { width }, disabled && s.disabled, pressed && s.pressed]}>
    {icon ? <Icon name={icon} size={15} color={primary ? "#FFFFFF" : c.ink} /> : null}<NsText maxFontSizeMultiplier={1} style={[s.b14, primary && s.onPrimary]}>{label}</NsText>
  </UiPressable>;
}
const useStyles = createNsStyles((c, dark) => StyleSheet.create({
  root: { flex: 1, backgroundColor: c.pg },
  content: { paddingHorizontal: 14, paddingBottom: 150, gap: 10 },
  header: { position: "absolute", top: 0, left: 0, right: 0, paddingHorizontal: 14 },
  bar: { position: "absolute", bottom: 0, left: 0, right: 0, paddingTop: 10, paddingHorizontal: 14, backgroundColor: c.card, boxShadow: `0 -1px 0 0 ${c.line}` },
  b14: { color: c.ink, fontSize: 14, lineHeight: 20, fontWeight: "600" },
  p14: { color: c.ink, fontSize: 14, lineHeight: 20 },
  avatar: { width: 36, height: 36, borderRadius: 18, overflow: "hidden" },
  avatarRing: { borderRadius: 18, boxShadow: `inset 0 0 0 1px ${c.chipRing}` },
  obj: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12, backgroundColor: c.well },
  objMain: { flex: 1, minWidth: 0, gap: 1 },
  objSub: { color: c.ink2, fontSize: 12, lineHeight: 16 },
  kv: { minHeight: 36, paddingVertical: 4, gap: 10, flexDirection: "row", alignItems: "center" },
  kvLabel: { width: 84, color: c.ink2, fontSize: 12, lineHeight: 18 },
  kvValue: { flex: 1, minWidth: 0 },
  // Adding the inline-flex status makes the CSS line box 22pt; its box starts
  // 2pt below the line's top. A date without the badge keeps its 20pt line box.
  due: { flexDirection: "row", alignItems: "flex-start", gap: 4 },
  dueWithStatus: { height: 22 },
  status: { marginTop: 2, flexDirection: "row", alignItems: "center", gap: 5 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: c.ink },
  statusText: { color: c.ink, fontSize: 12, lineHeight: 20, fontWeight: "600" },
  field: { gap: 6 },
  fieldLabel: { color: c.ink2, fontSize: 12, lineHeight: 20 },
  notes: { minHeight: 96, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 12, backgroundColor: c.well },
  notesText: { color: c.ink, fontSize: 14, lineHeight: 22 },
  ch: { height: 31, flexDirection: "row", alignItems: "center", marginBottom: 10 },
  chList: { marginBottom: 2 },
  // CSS centers a 20pt line in a 31pt row; the native text baseline rounds up
  // differently. Measured on the 3x original: move the title down 2 device pixels.
  sectionTitle: { transform: [{ translateY: 2 / 3 }] },
  sourceRow: { flexDirection: "row", alignItems: "flex-start", gap: 10, paddingVertical: 9 },
  sourceIcon: { width: 32, height: 32, borderRadius: 10, backgroundColor: c.well, alignItems: "center", justifyContent: "center" },
  sourceMain: { flex: 1, minWidth: 0, gap: 2 },
  sourceSub: { color: c.ink2, fontSize: 12, lineHeight: 20 },
  sourceDate: { color: c.ink2, fontSize: 12, lineHeight: 20 },
  timeline: { position: "relative" },
  timelineLine: { position: "absolute", top: 14, bottom: 20, left: 13.5, width: 1, backgroundColor: c.line },
  historyRow: { flexDirection: "row", gap: 10, paddingVertical: 7 },
  historyIcon: { width: 28, height: 28, borderRadius: 14, backgroundColor: c.well, alignItems: "center", justifyContent: "center", boxShadow: `0 0 0 3px ${c.card}` },
  historyIconOn: { backgroundColor: c.accSoft },
  historyMain: { flex: 1, minWidth: 0, paddingTop: 4, gap: 2 },
  historySub: { color: c.ink2, fontSize: 12, lineHeight: 18 },
  historyDate: { color: c.ink2, fontSize: 12, lineHeight: 18, paddingTop: 5 },
  btn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, borderRadius: 10 },
  btnS: { paddingHorizontal: 12, backgroundColor: dark ? "transparent" : c.card, boxShadow: `inset 0 0 0 1px ${dark ? "rgba(255, 255, 255, 0.18)" : c.line}` },
  btnP: { paddingHorizontal: 14, backgroundColor: c.acc },
  onPrimary: { color: "#FFFFFF" },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.4 },
}));
