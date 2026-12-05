// task-detail-mobile b45–48. Dimensions come from the board's computed styles.
import { Platform, StyleSheet, Text as NativeText, View, type StyleProp, type TextStyle } from "react-native";
import type { ReactNode } from "react";

import { Icon, type IconName, type IconSize } from "../components/ui/Icon";
import { UiPressable } from "../components/ui/Pressable";
import { NsTag } from "./components";
import { PlanAvatar } from "./task-plan-components";
import { NsText } from "./NsText";
import { createNsStyles } from "./theme";
import { nsFont } from "./tokens";
import type { MemoLink, MemoPart, MemoRow } from "./pages/task-memo/ns-task-memo-model";

export function MemoText({ children, style, lines }: {
  children: ReactNode; style?: StyleProp<TextStyle>; lines?: number;
}) {
  return <NsText maxFontSizeMultiplier={1} lineBreakStrategyIOS="none" numberOfLines={lines} style={style}>{children}</NsText>;
}

export function MemoMark({ label, tone }: NonNullable<MemoRow["tag"]>) {
  const { s } = useMemoStyles();
  if (tone !== "sample") return <NsTag label={label} tone={tone} />;
  return <View style={s.sampleTag}><View style={s.sampleDot} /><MemoText style={s.sampleText}>{label}</MemoText></View>;
}

export function MemoListRow({ item, onPress, onDelete, deleteLabel }: {
  item: MemoRow; onPress?: (() => void) | undefined; onDelete?: (() => void) | undefined; deleteLabel?: string | undefined;
}) {
  const { s, c } = useMemoStyles();
  const end = Boolean(item.date || item.association);
  const content = <>
    <View style={s.iconSlot}>
      <View style={s.iconAlignment}><Icon name={item.icon} size={15 as IconSize} color={c.ink2} /></View>
    </View>
    <View style={s.rowBody}>
      <MemoText style={s.bold} lines={1}>{item.title}</MemoText>
      <View style={s.rowSub}>
        {item.tag ? <MemoMark {...item.tag} /> : null}
        <MemoText style={[s.meta, s.rowExcerpt]} lines={1}>{item.excerpt}</MemoText>
      </View>
      {item.status ? <MemoText style={s.meta}>{item.status}</MemoText> : null}
    </View>
    {end ? <View style={s.rowEnd}>
      {item.date ? <MemoText style={s.bold} lines={1}>{item.date}</MemoText> : null}
      {item.association ? <MemoText style={s.meta} lines={1}>{item.association}</MemoText> : null}
    </View> : <View />}
  </>;
  return onPress ? <UiPressable accessibilityRole="button" accessibilityLabel={item.title}
    accessibilityActions={onDelete && deleteLabel ? [{ name: "delete", label: deleteLabel }] : undefined}
    onAccessibilityAction={event => { if (event.nativeEvent.actionName === "delete") onDelete?.(); }}
    onPress={onPress} onLongPress={onDelete} style={s.row}>{content}</UiPressable> : <View style={s.row}>{content}</View>;
}

export function MemoQuickAdd({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean | undefined }) {
  const { s, c } = useMemoStyles();
  return <UiPressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: Boolean(disabled) }}
    disabled={disabled} onPress={onPress} style={s.quick}>
    <View style={s.dash}><Icon name="plus" size={11 as IconSize} strokeWidth={2.6} color={c.ink2} /></View>
    <MemoText style={s.secondary}>{label}</MemoText>
  </UiPressable>;
}

export function MemoBody({ parts, onOpen, field = false }: {
  parts: readonly MemoPart[]; onOpen?: ((link: MemoLink) => void) | undefined; field?: boolean;
}) {
  const { s } = useMemoStyles();
  return <MemoText style={[s.paragraph, field && s.fieldParagraph]}>
    {parts.map((part, index) => part.link ? <NsText key={index}
      accessibilityRole={onOpen ? "link" : undefined}
      accessibilityLabel={onOpen ? part.text : undefined}
      onPress={onOpen ? () => onOpen(part.link!) : undefined}
      style={[s.paragraph, field && s.fieldParagraph, s.mention]}>{Platform.OS === "ios"
        // Keep the browser's @ glyph and advance when Inter contextual alternates are active.
        && /^@[A-Z]/u.test(part.text)
        ? [<NativeText key="at" style={s.atGlyph}>{"@\u034F"}</NativeText>, part.text.slice(1)] : part.text}</NsText> : part.text)}
  </MemoText>;
}

export function MemoLinkChip({ link, label, onPress, remove = false }: {
  link: MemoLink; label?: string; onPress?: (() => void) | undefined; remove?: boolean;
}) {
  const { s, c } = useMemoStyles();
  const children = <>
    {link.kind === "contact"
      ? <PlanAvatar initial={Array.from(link.label)[0] ?? "·"} seed={link.seed} size={24} />
      : <View style={s.chipEventIcon}><Icon name="ticket" color={c.ink2} size={14 as IconSize} /></View>}
    <MemoText style={[s.meta, s.chipLabel]} lines={1}>{link.label}</MemoText>
    {remove ? <Icon name="x" color={c.ink2} size={14 as IconSize} /> : null}
  </>;
  return onPress ? <UiPressable accessibilityRole="button" accessibilityLabel={label ?? link.label}
    onPress={onPress} style={s.chip}>{children}</UiPressable> : <View style={s.chip}>{children}</View>;
}

export function MemoPlanSwitch({ title, sub, checked, onChange, disabled }: {
  title: string; sub?: string | undefined; checked: boolean; onChange?: ((value: boolean) => void) | undefined; disabled?: boolean | undefined;
}) {
  const { s } = useMemoStyles();
  const body = <>
    <View style={s.switchMain}>
      <MemoText style={s.bold}>{title}</MemoText>
      {sub ? <MemoText style={s.hint}>{sub}</MemoText> : null}
    </View>
    <View style={[s.track, checked && s.trackOn]}><View style={s.thumb} /></View>
  </>;
  return onChange ? <UiPressable accessibilityRole="switch" accessibilityLabel={title} accessibilityState={{ checked, disabled: Boolean(disabled) }}
    onPress={() => onChange(!checked)} disabled={disabled} style={s.switchRow}>{body}</UiPressable>
    : <View accessibilityRole="switch" accessibilityLabel={title} accessibilityState={{ checked, disabled: true }} style={s.switchRow}>{body}</View>;
}

export const useMemoStyles = createNsStyles((c, dark) => StyleSheet.create({
  pageTitle: { height: 44, paddingHorizontal: 14, justifyContent: "center" },
  h2: { fontSize: 22, lineHeight: 28, fontWeight: "600", color: c.ink },
  pad: { paddingVertical: 12, paddingHorizontal: 14 },
  stack: { gap: 10 },
  form: { gap: 14 },
  bold: { fontSize: 14, lineHeight: 20, fontWeight: "600", color: c.ink },
  normal: { fontSize: 14, lineHeight: 20, color: c.ink },
  secondary: { fontSize: 14, lineHeight: 20, color: c.ink2 },
  meta: { fontSize: 12, lineHeight: 20, color: c.ink2 },
  hint: { fontSize: 12, lineHeight: 18, color: c.ink2 },
  slim: { fontSize: 12, lineHeight: 16, color: c.ink2 },
  smallBold: { fontSize: 12, lineHeight: 16, fontWeight: "600", color: c.ink },
  row: { flexDirection: "row", alignItems: "center", paddingVertical: 9, gap: 10 },
  quick: { flexDirection: "row", alignItems: "center", height: 38, gap: 10 },
  dash: { width: 18, height: 18, borderRadius: 9, borderWidth: 1, borderStyle: "dashed", borderColor: c.ink4, alignItems: "center", justifyContent: "center" },
  rowBody: { gap: 2, flex: 1, minWidth: 0 },
  rowSub: { flexDirection: "row", height: 20, alignItems: "center", gap: 6 },
  rowExcerpt: { flex: 1, minWidth: 0, marginRight: -1 / 3 },
  rowEnd: { gap: 1, maxWidth: 121, flexShrink: 0, alignItems: "flex-end", transform: [{ translateX: 1 / 3 }, { translateY: 1 / 3 }] },
  iconSlot: { height: 32, width: 32, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: dark ? c.ctlBg : c.well },
  iconAlignment: { transform: [{ translateX: 1 / 3 }, { translateY: 1 / 3 }] },
  sampleHead: { flexDirection: "row", height: 20, marginVertical: 2 },
  sample: { opacity: 0.45 },
  sampleTag: {
    height: 20, borderRadius: 6, backgroundColor: c.card, paddingHorizontal: 7, flexDirection: "row", alignItems: "center", gap: 5,
    boxShadow: dark ? "inset 0 0 0 1px rgba(255,255,255,0.12)" : `inset 0 0 0 1px ${c.line2}`,
  },
  sampleDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: c.ink4 },
  sampleText: { color: c.ink, fontSize: 12, lineHeight: 20 },
  info: { flexDirection: "row", gap: 8, alignItems: "flex-start" },
  infoIcon: { width: 16, marginTop: 2 },
  grow: { flex: 1, minWidth: 0 },
  head: { height: 31, justifyContent: "center" },
  sectionTitle: { transform: [{ translateY: 2 / 3 }], color: dark ? "#FFFFFF" : c.ink },
  grid: { gap: 8 },
  gridRow: { flexDirection: "row", gap: 8 },
  tile: { flex: 1, minWidth: 0, padding: 10, borderRadius: 12, gap: 4, backgroundColor: c.well },
  tileIcon: { width: 28, height: 28, borderRadius: 14, backgroundColor: dark ? c.bar : c.card, alignItems: "center", justifyContent: "center", marginBottom: 2 },
  paragraph: { fontSize: 14, lineHeight: 22, color: c.ink },
  fieldParagraph: { letterSpacing: -0.14, fontVariant: ["tabular-nums"] },
  atGlyph: { fontFamily: nsFont.semibold, fontWeight: "normal" },
  mention: { fontWeight: "600", color: dark ? c.acc : c.accInk },
  chipRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 6 },
  chip: { maxWidth: "100%", height: 32, borderRadius: 8, alignItems: "center", flexDirection: "row", gap: 4, paddingHorizontal: 10,
    backgroundColor: dark ? c.well : c.card,
    boxShadow: `inset 0 0 0 1px ${dark ? "rgba(255,255,255,0.12)" : c.line2}` },
  chipLabel: { color: c.ink, flexShrink: 1 },
  chipEventIcon: { transform: [{ translateX: -2 / 3 }] },
  switchRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 6 },
  switchMain: { flex: 1, minWidth: 0, gap: 2 },
  track: { width: 44, height: 26, borderRadius: 13, padding: 2, backgroundColor: c.ink4, flexDirection: "row", alignItems: "center" },
  trackOn: { backgroundColor: c.acc, justifyContent: "flex-end" },
  thumb: { width: 22, height: 22, borderRadius: 11, backgroundColor: "#FFFFFF", boxShadow: "0px 1px 2px rgba(0,0,0,0.2)" },
  field: { gap: 6 },
  segmented: { height: 36, alignSelf: "flex-start", alignItems: "center", flexDirection: "row", gap: 2, padding: 3, borderRadius: 10,
    backgroundColor: dark ? "#000000" : "#EDEDEA", boxShadow: dark ? "0 0 0 1px rgba(255,255,255,0.08)" : "inset 0 1px 2px rgba(24,24,28,0.10)" },
  segment: { height: 28, paddingHorizontal: 12, justifyContent: "center", borderRadius: 8 },
  segmentOn: { backgroundColor: c.ctlBg, boxShadow: c.liftSm },
  segmentText: { fontSize: 12, lineHeight: 20, color: c.ink2 },
  segmentTextOn: { color: c.ink, fontWeight: "600" },
  bodyWell: { minHeight: 90, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 12, backgroundColor: c.well },
  bodyFocused: { backgroundColor: c.card, boxShadow: `inset 0 0 0 1.5px ${c.acc}` },
  input: { width: "100%", padding: 0, minHeight: 66, fontSize: 14, lineHeight: 22, letterSpacing: -0.14, fontVariant: ["tabular-nums"], color: c.ink, transform: [{ translateY: -4 / 3 }] },
  matchList: { paddingVertical: 2, paddingHorizontal: 12, borderRadius: 12,
    backgroundColor: dark ? c.ctlBg : c.card, boxShadow: `inset 0 0 0 1px ${dark ? "rgba(255,255,255,0.12)" : c.line2}` },
  matchHead: { fontSize: 12, lineHeight: 18, color: c.ink2, fontWeight: "600", paddingBottom: 2 },
  matchGroup: { paddingTop: 10 },
  matchRow: { height: 44, flexDirection: "row", alignItems: "center", gap: 12 },
  matchDetail: { fontSize: 12, lineHeight: 18, color: c.ink2 },
  separator: { height: 1, backgroundColor: c.line, marginVertical: 4 },
  bottomRow: { marginTop: -16 },
  metaCenter: { textAlign: "center" },
}));
