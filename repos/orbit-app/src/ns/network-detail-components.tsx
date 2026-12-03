// network-detail-mobile.html 9–22. Computed values: /tmp/orbit-AA/b*-{light,dark}.json.
import { BlurView } from "expo-blur";
import { useState, type ReactNode } from "react";
import { Platform, ScrollView, StyleSheet, Text as NativeText, TextInput, View, type KeyboardTypeOptions, type StyleProp, type TextStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path, Rect } from "../components/ui/svg";
import { Icon, type IconName, type IconSize } from "../components/ui/Icon";
import { UiPressable } from "../components/ui/Pressable";
import { NsCard, NsTag, type NsTagTone } from "./components";
import { NsButtonRow } from "./controls";
import { NsText, useNsFontsReady } from "./NsText";
import { NsHuman, nsAvatarPick } from "./human";
import { createNsStyles } from "./theme";
import { interHas } from "./inter-coverage";
import { useOrbitLocale } from "../i18n/OrbitLocaleContext";
import { detailCopy, type NsDetailPerson, type NsFieldSource } from "./pages/network-detail/ns-network-detail-model";

export function NsDetailFrame({ title, sub = "", onBack, children, bar, note, barFit = false, initialOffset = 0, testID }: {
  title: string; sub?: string; onBack: () => void; children: ReactNode; bar?: ReactNode; note?: ReactNode; barFit?: boolean; initialOffset?: number; testID?: string;
}) {
  const { s, c, dark } = useStyles();
  const { language } = useOrbitLocale();
  const insets = useSafeAreaInsets();
  const fontsReady = useNsFontsReady();
  const [scrolled, setScrolled] = useState(initialOffset > 0);
  if (!fontsReady) return <View style={s.root} testID={testID} />;
  return <View style={s.root} testID={testID}>
    <ScrollView onScroll={e => setScrolled(e.nativeEvent.contentOffset.y > 0)} scrollEventThrottle={16}
      {...(initialOffset ? { contentOffset: { x: 0, y: initialOffset } } : {})} keyboardDismissMode="interactive" keyboardShouldPersistTaps="handled"
      contentContainerStyle={[s.content, { paddingTop: insets.top + 60 }]}>{children}</ScrollView>
    <View style={[s.header, { height: insets.top + 52, paddingTop: insets.top + 8 }]}>
      {scrolled ? <View pointerEvents="none" style={StyleSheet.absoluteFill}>{Platform.OS !== "web" ? <BlurView intensity={30} tint={dark ? "dark" : "light"} style={StyleSheet.absoluteFill} /> : null}<View style={[StyleSheet.absoluteFill, { backgroundColor: c.topBarBg, boxShadow: `0 1px 0 0 ${c.line}` }]} /></View> : null}
      <View style={s.nav}><UiPressable testID="ns-nav-back" accessibilityRole="button" accessibilityLabel={detailCopy(language, "back")} onPress={onBack} hitSlop={8} style={s.back}><Icon name="left" size={18 as IconSize} color={c.ink2} /></UiPressable><View style={s.main}><NsText maxFontSizeMultiplier={1} style={s.navTitle}>{title}</NsText>{sub ? <NsText maxFontSizeMultiplier={1} style={s.navSub}>{sub}</NsText> : null}</View></View>
    </View>
    {bar ? <View style={[s.bar, { paddingBottom: Math.max(26, insets.bottom + 8) }]}>{note ? <View style={s.barNote}>{note}</View> : null}{barFit ? <View style={{ flexDirection: "row", gap: 8 }}>{bar}</View> : <View style={{ marginTop: -16 }}><NsButtonRow>{bar}</NsButtonRow></View>}</View> : null}
  </View>;
}
export function NsDetailObject({ person, right }: { person: NsDetailPerson; right?: ReactNode }) {
  const { s } = useStyles();
  const [i, b] = nsAvatarPick(person.initial, person.seed, false, person.avatar);
  return <NsCard style={s.objectCard}><View style={s.objectRow}><NsHuman i={i} b={b} size={32} /><View style={s.main}>
    <NsText style={s.b14} maxFontSizeMultiplier={1} numberOfLines={1}>{person.name}</NsText>
    <NsText style={s.objSub} maxFontSizeMultiplier={1} numberOfLines={1}>{person.sub}</NsText>
  </View>{right ?? <View />}</View></NsCard>;
}
export function NsDetailSection({ title, sub, children, footer }: { title?: string; sub?: string; children: ReactNode; footer?: ReactNode }) {
  const { s } = useStyles();
  // Chrome trims the final closing corner quote by half an em (12px caption:
  // Range 328.8125px, untrimmed canvas 334.8px; available width 334px).
  // Noto's halfwidth closing glyph preserves that ink and advance in CoreText,
  // matching the existing NsText halfwidth-opening mapping without shrinking copy.
  const caption = sub?.replace(/\u300d$/u, "\uff63");
  return <NsCard style={s.card}><View style={s.form}>{title ? <View style={s.sectionHead}><NsText maxFontSizeMultiplier={1} style={s.b14}>{title}</NsText>{caption ? <NsText maxFontSizeMultiplier={1} lineBreakStrategyIOS="none" style={s.p12}>{caption}</NsText> : null}</View> : null}{children}</View>{footer}</NsCard>;
}
export function NsDetailField({ label, prefix, source, children, after }: { label: string; prefix?: string; source?: NsFieldSource | null | undefined; children: ReactNode; after?: ReactNode }) {
  const { s, c, dark } = useStyles();
  const { language } = useOrbitLocale();
  const src = source ? ({ self: ["user", "srcSelf"], me: ["pen", "srcMe"], est: ["target", "srcEst"], ev: ["ticket", "srcEvent"] } as const)[source] : null;
  return <View style={s.field}><View style={s.labelRow}>{prefix ? <NsText maxFontSizeMultiplier={1} style={[s.label, { fontWeight: "600" }]}>{prefix.trim()}</NsText> : null}<NsText maxFontSizeMultiplier={1} style={s.label}>{label}</NsText>{src ? <View style={s.source}><Icon name={src[0]} size={12 as IconSize} color={source === "me" ? c.ink : c.ink2} /><NsText maxFontSizeMultiplier={1} style={[s.label, source === "me" && { color: c.ink }]}>{detailCopy(language, src[1])}</NsText></View> : null}</View>{children}{after}</View>;
}
export function NsDetailInput({ value, onChangeText, label, multiline = false, disabled = false, keyboardType, focus = false, testID, restingOffsetY = 0 }: {
  value: string; onChangeText?: ((value: string) => void) | undefined; label: string; multiline?: boolean; disabled?: boolean; keyboardType?: KeyboardTypeOptions; focus?: boolean; testID?: string; restingOffsetY?: number;
}) {
  const { s, c } = useStyles();
  const { language } = useOrbitLocale();
  const [focused, setFocused] = useState(false);
  const [height, setHeight] = useState(0);
  const cjk = /[^\u0000-\u024f]/u.test(value);
  // A native TextInput cannot select a font per glyph. The resting value uses
  // the same NsText fallback/baseline as all other NS copy; the real input owns
  // editing, selection and accessibility. Fixtures and live fields share this tree.
  return <View style={[s.input, multiline && s.area, (focus || focused) && s.focus, multiline && focused && { minHeight: Math.max(96, height + 24) }]}>
    <NsText accessible={false} aria-hidden maxFontSizeMultiplier={1} lineBreakStrategyIOS="none" {...(!multiline ? { numberOfLines: 1, ellipsizeMode: "clip" as const } : {})} style={[s.inputText, { flex: 1 }, multiline && s.areaText, { transform: [{ translateY: restingOffsetY }] }, focused && { opacity: 0 }]}>{value || " "}</NsText>
    <TextInput testID={testID} accessibilityLabel={label} value={value} onChangeText={onChangeText} editable={!disabled && Boolean(onChangeText)}
      multiline={multiline} scrollEnabled={false} textAlignVertical={multiline ? "top" : "center"} keyboardType={keyboardType}
      autoCapitalize={keyboardType === "email-address" ? "none" : "sentences"} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
      onContentSizeChange={event => { if (multiline) setHeight(event.nativeEvent.contentSize.height); }} selectionColor={c.acc}
      style={[s.nativeInput, { position: "absolute", left: 14, right: 14, top: multiline ? 12 : 0, bottom: multiline ? 12 : 0,
        fontFamily: cjk ? language === "zh" ? "NotoSansSC-Regular" : "NotoSansJP-Regular" : "Inter-Regular", color: focused ? c.ink : "transparent" }]}
      placeholderTextColor={c.ink2} />
  </View>;
}
export function NsDetailSelect({ label, value, onPress, disabled }: { label: string; value: string; onPress?: () => void; disabled?: boolean }) {
  const { s, c } = useStyles();
  const body = <><NsText maxFontSizeMultiplier={1} style={[s.inputText, s.main]}>{value}</NsText>{onPress ? <Icon name="down" size={14 as IconSize} color={c.ink2} /> : null}</>;
  return onPress ? <UiPressable testID={`ns-detail-select-${label}`} accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} style={s.input}>{body}</UiPressable> : <View style={s.input}>{body}</View>;
}
export function NsDetailNote({ icon, children, flush = false }: { icon?: IconName; children: ReactNode; flush?: boolean }) {
  const { s, c } = useStyles();
  return <View style={[s.note, flush && { paddingHorizontal: 0, alignItems: "center" }]}>{icon ? <View style={[s.noteIcon, flush && { marginTop: 0 }]}><Icon name={icon} size={13 as IconSize} color={c.ink2} /></View> : null}<NsText maxFontSizeMultiplier={1} style={[s.p12, s.main, { transform: [{ translateY: -1 / 3 }] }]}>{children}</NsText></View>;
}
export function NsDetailSegments({ items, value, onChange, label }: { items: readonly { key: string; label: string }[]; value: string; onChange: (value: string) => void; label: string }) {
  const { s } = useStyles();
  return <View style={s.segmentWrap}><View accessibilityRole="radiogroup" accessibilityLabel={label} style={s.segments}>{items.map(item => <UiPressable key={item.key} accessibilityRole="radio" accessibilityLabel={item.label} aria-checked={value === item.key} accessibilityState={{ checked: value === item.key }} onPress={() => onChange(item.key)} style={[s.segment, value === item.key && s.segmentOn]}><NsText maxFontSizeMultiplier={1} style={[s.segmentText, value === item.key && s.segmentTextOn]}>{item.label}</NsText></UiPressable>)}</View></View>;
}
/** Only for design elements whose computed stack is Inter,sans-serif. */
export function NsDetailSystemText({ children, style }: { children: string; style: StyleProp<TextStyle> }) {
  const { language } = useOrbitLocale();
  const runs: { text: string; inter: boolean }[] = [];
  for (const char of children) {
    const inter = interHas(char.codePointAt(0)!);
    const previous = runs[runs.length - 1];
    if (previous?.inter === inter) previous.text += char;
    else runs.push({ text: char, inter });
  }
  return <NsText maxFontSizeMultiplier={1} style={style}>{runs.map((run, index) => <NativeText key={index} style={run.inter ? undefined : { fontFamily: language === "zh" ? "PingFangSC-Semibold" : "HiraginoSans-W6", fontWeight: "normal" }}>{run.text}</NativeText>)}</NsText>;
}
export function NsDetailNumberList({ items, tabular = false }: { items: string[]; tabular?: boolean }) {
  const { s } = useStyles();
  return <View style={s.numberList}>{items.map((text, i) => <View key={`${i}:${text}`} style={[s.numberRow, tabular && { paddingHorizontal: 0 }]}><View style={s.number}><NsText maxFontSizeMultiplier={1} style={s.numberText}>{i + 1}</NsText></View>{tabular ? <NsDetailSystemText style={[s.numberBody, s.tabular]}>{text}</NsDetailSystemText> : <NsText maxFontSizeMultiplier={1} style={s.numberBody}>{text}</NsText>}</View>)}</View>;
}
export function NsDetailCheck({ label, value, checked, onToggle, disabled = false, testID }: { label: string; value?: string; checked: boolean; onToggle?: () => void; disabled?: boolean; testID?: string }) {
  const { s } = useStyles();
  const body = <><View style={s.checkGutter}><View style={[s.checkbox, checked && s.checkboxOn]}>{checked ? <Icon name="check" size={11 as IconSize} color="#FFFFFF" /> : null}</View></View><NsText maxFontSizeMultiplier={1} style={[s.inputText, s.main]}>{label}</NsText>{value ? <NsText maxFontSizeMultiplier={1} style={s.p12}>{value}</NsText> : null}</>;
  return <UiPressable testID={testID} accessibilityRole="checkbox" accessibilityLabel={label} aria-checked={checked} accessibilityState={{ checked, disabled: disabled || !onToggle }} disabled={disabled || !onToggle} onPress={onToggle} style={s.checkRow}>{body}</UiPressable>;
}
export function NsDetailTag({ label, tone = "plain" }: { label: string; tone?: NsTagTone }) { return <NsTag label={label} tone={tone} />; }
export const useDetailStyles = createNsStyles((c, dark) => StyleSheet.create({
  text: { color: c.ink, fontSize: 14, lineHeight: 20 }, small: { color: c.ink2, fontSize: 12, lineHeight: 20 }, hint: { color: c.ink2, fontSize: 12, lineHeight: 20 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6 }, form: { gap: 14 }, row: { flexDirection: "row", alignItems: "center", gap: 8 }, grow: { flex: 1, minWidth: 0 },
  right: { flexDirection: "row", justifyContent: "flex-end", gap: 8, marginTop: 12 }, danger: { color: c.ink, fontSize: 14, lineHeight: 22, paddingHorizontal: 12 },
  error: { color: c.accInk, fontSize: 12, lineHeight: 18 }, dim: { opacity: 0.55 },
  banner: { borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: c.card, boxShadow: c.lift },
  bannerTitle: { color: c.ink, fontSize: 14, lineHeight: 20, fontWeight: "600" }, bannerSub: { color: c.ink2, fontSize: 12, lineHeight: 18 },
}));
const useStyles = createNsStyles((c, dark) => StyleSheet.create({
  nav: { height: 44, marginLeft: -4, marginRight: -6, paddingLeft: 18, paddingRight: 14, gap: 4, flexDirection: "row", alignItems: "center" }, back: { height: 36, paddingLeft: 2, paddingRight: 8, justifyContent: "center" }, navTitle: { color: c.ink, fontSize: 18, lineHeight: 24, fontWeight: "600" }, navSub: { color: c.ink2, fontSize: 12, lineHeight: 16 },
  root: { flex: 1, backgroundColor: c.pg }, content: { paddingHorizontal: 14, paddingBottom: 150, gap: 10 },
  header: { position: "absolute", top: 0, left: 0, right: 0, paddingHorizontal: 14 },
  bar: { position: "absolute", bottom: 0, left: 0, right: 0, paddingTop: 10, paddingHorizontal: 14, backgroundColor: c.card, boxShadow: `0 -1px 0 0 ${c.line}` }, barNote: { marginBottom: 8 },
  card: { paddingVertical: 12, paddingHorizontal: 14 }, form: { gap: 14 }, sectionHead: { gap: 2 },
  objectCard: { paddingVertical: 12, paddingHorizontal: 14 }, objectRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 9, paddingHorizontal: 0 },
  main: { flex: 1, minWidth: 0 }, b14: { color: c.ink, fontSize: 14, lineHeight: 20, fontWeight: "600" },
  objSub: { marginTop: 2, color: c.ink2, fontSize: 12, lineHeight: 20 }, p12: { color: c.ink2, fontSize: 12, lineHeight: 18 },
  field: { gap: 6 }, labelRow: { flexDirection: "row", alignItems: "center", height: 20, gap: 6 }, label: { color: c.ink2, fontSize: 12, lineHeight: 20 }, source: { marginLeft: "auto", flexDirection: "row", alignItems: "center", gap: 4 },
  input: { height: 44, borderRadius: 12, backgroundColor: c.well, flexDirection: "row", alignItems: "center", paddingHorizontal: 14, gap: 8 },
  focus: { backgroundColor: c.card, boxShadow: `inset 0 0 0 1.5px ${c.acc}` },
  inputText: { color: c.ink, fontSize: 14, lineHeight: 20 }, area: { height: "auto", minHeight: 96, paddingVertical: 12, alignItems: "flex-start" }, areaText: { lineHeight: 22, flex: 1 },
  nativeInput: { flex: 1, minWidth: 0, color: c.ink, fontSize: 14, lineHeight: 22, padding: 0, transform: [{ translateY: -4 / 3 }] },
  note: { paddingHorizontal: 14, flexDirection: "row", alignItems: "flex-start", gap: 6 }, noteIcon: { marginTop: 2, width: 13 },
  segmentWrap: { flexDirection: "row" }, segments: { height: 36, alignItems: "center", borderRadius: 10, backgroundColor: dark ? "#000000" : "#E9E5DD", flexDirection: "row", padding: 3, gap: 2, boxShadow: dark ? "0 0 0 1px rgba(255,255,255,.08)" : "inset 0 1px 2px 0 rgba(60, 40, 20, 0.1)" },
  segment: { height: 28, paddingHorizontal: 12, borderRadius: 8, alignItems: "center", justifyContent: "center" }, segmentOn: { backgroundColor: dark ? "#2A2A2F" : c.ctlBg, boxShadow: c.liftSm }, segmentText: { color: c.ink2, fontSize: 12, lineHeight: 20 }, segmentTextOn: { color: dark ? "#F2F2F4" : c.ink, fontWeight: "600" },
  numberList: { gap: 8 }, numberRow: { paddingHorizontal: 12, gap: 10, flexDirection: "row", alignItems: "flex-start" }, number: { width: 24, height: 24, borderRadius: 12, boxShadow: `inset 0 0 0 1.5px ${c.acc}`, justifyContent: "center", alignItems: "center" }, numberText: { color: dark ? c.acc : c.accInk, fontSize: 12, lineHeight: 20, fontWeight: "600" }, numberBody: { flex: 1, color: c.ink, fontSize: 14, lineHeight: 20 }, tabular: { fontWeight: "600", letterSpacing: -0.28, fontVariant: ["tabular-nums"] },
  checkRow: { minHeight: 52, paddingVertical: 6, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", gap: 10 }, checkGutter: { width: 36, alignItems: "center" }, checkbox: { width: 16, height: 16, borderRadius: 4, boxShadow: `inset 0 0 0 1.5px ${c.ink4}`, justifyContent: "center", alignItems: "center" }, checkboxOn: { backgroundColor: c.acc, boxShadow: "none" },
  tag: { height: 20, borderRadius: 6, paddingHorizontal: 7, backgroundColor: c.card, boxShadow: `inset 0 0 0 1px ${c.line2}`, justifyContent: "center" }, tagText: { color: c.ink2, fontSize: 12, lineHeight: 20 },
}));

export function NsDetailRemovableChip({ label, onPress, add = false, disabled = false }: { label: string; onPress: () => void; add?: boolean; disabled?: boolean }) {
  const { s, c } = useChipStyles();
  return <UiPressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} accessibilityState={{ disabled }} onPress={onPress} style={s.chip}>{add ? <Icon name="plus" size={14 as IconSize} color={c.ink2} /> : null}<NsText maxFontSizeMultiplier={1} style={[s.text, add && { color: c.ink2 }]}>{label}</NsText>{!add ? <Icon name="x" size={14 as IconSize} color={c.ink2} /> : null}</UiPressable>;
}
const useChipStyles = createNsStyles((c, dark) => StyleSheet.create({ chip: { height: 32, borderRadius: 8, flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, backgroundColor: dark ? "transparent" : c.card, boxShadow: `inset 0 0 0 1px ${dark ? "rgba(255,255,255,0.14)" : c.line2}` }, text: { color: c.ink, fontSize: 12, lineHeight: 20 } }));

export function NsDetailIcon({ name, size = 15, color }: { name: IconName | "open"; size?: number; color: string }) {
  const paths = { open: ["M13.5 4.5h6v6M19.5 4.5 11 13", "M17.5 13.5V18a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 18V8A1.5 1.5 0 0 1 6 6.5h4.5"], trash: ["M4.5 7h15M9.5 7V5h5v2M6.5 7l1 12.5h9l1-12.5"], undo: ["M8.5 6.5 4.5 10.5l4 4", "M4.5 10.5h10a5 5 0 0 1 0 10h-3"], copy: ["M15.5 8.5V6A1.5 1.5 0 0 0 14 4.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5"] };
  if (!(name in paths)) return <Icon name={name as IconName} size={size as IconSize} color={color} />;
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">{name === "copy" ? <Rect x={8.5} y={8.5} width={11} height={11} rx={2} /> : null}{paths[name as keyof typeof paths].map((d,i) => <Path key={i} d={d} />)}</Svg>;
}
export function NsDetailButton({ label, primary = false, onPress, disabled = false, width, icon, height = 40, testID, small = false, grow = false, raised = false, soft = false }: { label: string; primary?: boolean; onPress: () => void; disabled?: boolean; width?: number; icon?: IconName | "open"; height?: number; testID?: string; small?: boolean; grow?: boolean; raised?: boolean; soft?: boolean }) {
  const { s, c, dark } = useDetailButtonStyles();
  return <UiPressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} hitSlop={4} style={[s.button, grow && { flex: 1 }, primary ? s.primary : small ? s.small : s.secondary, raised && { backgroundColor: c.ctlBg, boxShadow: c.liftSm }, soft && { backgroundColor: dark ? c.ctlBg : c.accSoft, boxShadow: dark ? c.liftSm : "none" }, { height }, width !== undefined && { width }, disabled && { opacity: 0.4 }]}>{icon ? <NsDetailIcon name={icon} size={small ? 12 : 15} color={primary ? "#FFFFFF" : c.ink} /> : null}<NsText maxFontSizeMultiplier={1} style={[s.text, small && { fontSize: 12 }, soft && { color: dark ? c.acc : c.accInk }, primary && { color: "#FFFFFF" }]}>{label}</NsText></UiPressable>;
}
const useDetailButtonStyles = createNsStyles((c, dark) => StyleSheet.create({ button: { flexDirection: "row", gap: 6, alignItems: "center", justifyContent: "center", borderRadius: 10 }, secondary: { paddingHorizontal: 12, backgroundColor: dark ? "transparent" : c.card, boxShadow: `inset 0 0 0 1px ${dark ? "rgba(255,255,255,.18)" : c.line}` }, primary: { paddingHorizontal: 14, backgroundColor: c.acc }, small: { paddingHorizontal: 8, gap: 4, backgroundColor: dark ? "transparent" : c.card, borderRadius: 6, boxShadow: `inset 0 0 0 1px ${dark ? "rgba(255,255,255,.18)" : c.line}` }, text: { color: c.ink, fontSize: 14, lineHeight: 20, fontWeight: "600" } }));

export function NsDetailSheetObject({ person, sub, right }: { person: NsDetailPerson; sub: string; right?: string }) {
  const { s } = useSheetObjectStyles(); const [i,b] = nsAvatarPick(person.initial, person.seed, false, person.avatar);
  return <View style={s.object}><View style={s.avatar}><View style={[StyleSheet.absoluteFill, s.ring]} /><NsHuman i={i} b={b} size={36} /></View><View style={s.main}><NsText maxFontSizeMultiplier={1} style={s.name} numberOfLines={1}>{person.name}</NsText><NsText maxFontSizeMultiplier={1} style={s.sub} numberOfLines={1}>{sub}</NsText></View>{right ? <NsText maxFontSizeMultiplier={1} style={s.right}>{right}</NsText> : null}</View>;
}
const useSheetObjectStyles = createNsStyles(c => StyleSheet.create({ object: { minHeight: 56, paddingVertical: 10, paddingHorizontal: 12, gap: 10, flexDirection: "row", alignItems: "center", borderRadius: 12, backgroundColor: c.well }, avatar: { width: 36, height: 36, borderRadius: 18, overflow: "hidden" }, ring: { borderRadius: 18, boxShadow: `inset 0 0 0 1px ${c.chipRing}` }, main: { flex: 1, minWidth: 0, gap: 1 }, name: { color: c.ink, fontSize: 14, lineHeight: 20, fontWeight: "600" }, sub: { color: c.ink2, fontSize: 12, lineHeight: 16 }, right: { color: c.ink2, fontSize: 12, lineHeight: 20 } }));
